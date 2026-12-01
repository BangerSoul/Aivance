// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.data.repository

import com.bangersoul.aivance.core.common.result.CoreResult
import com.bangersoul.aivance.core.common.result.DomainError
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.datastore.PreferencesManager
import com.bangersoul.aivance.core.datastore.SecretsManager
import com.bangersoul.aivance.core.domain.repository.CloudSyncConfig
import com.bangersoul.aivance.core.domain.repository.CloudSyncOutcome
import com.bangersoul.aivance.core.domain.repository.CloudSyncRepository
import com.bangersoul.aivance.core.util.AivanceBackupPayload
import com.bangersoul.aivance.core.util.BackupExporter
import com.bangersoul.aivance.core.util.BackupImporter
import com.bangersoul.aivance.core.util.BackupSecurity
import com.bangersoul.aivance.core.util.sync.CloudSyncEngine
import com.bangersoul.aivance.core.util.sync.CloudSyncPolicy
import com.bangersoul.aivance.core.util.sync.HttpSyncTransport
import com.bangersoul.aivance.core.util.sync.SyncException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import timber.log.Timber
import java.net.URL
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class CloudSyncRepositoryImpl @Inject constructor(
    private val preferences: PreferencesManager,
    private val secrets: SecretsManager,
    private val exporter: BackupExporter,
    private val importer: BackupImporter,
    private val backupSecurity: BackupSecurity,
    private val json: Json
) : CloudSyncRepository {

    override suspend fun config(): CloudSyncConfig {
        val lastUpload = preferences.getLong(KEY_LAST_UPLOAD, 0L)
        return CloudSyncConfig(
            endpoint = preferences.getString(KEY_ENDPOINT, ""),
            hasToken = !secrets.getSecret(KEY_TOKEN).isNullOrBlank(),
            lastUploadedAt = lastUpload.takeIf { it > 0 }
        )
    }

    override suspend fun saveConfig(endpoint: String, token: String?) {
        val trimmed = endpoint.trim()
        if (trimmed.isEmpty()) {
            preferences.putString(KEY_ENDPOINT, "")
        } else {
            val checked = CloudSyncPolicy.endpoint(trimmed)
                ?: throw IllegalArgumentException("Sync endpoint must be an https URL without credentials")
            preferences.putString(KEY_ENDPOINT, checked)
        }
        when {
            token == null -> Unit
            token.isBlank() -> secrets.deleteSecret(KEY_TOKEN)
            else -> secrets.saveSecret(KEY_TOKEN, token.trim())
        }
    }

    override suspend fun syncNow(): CoreResult<CloudSyncOutcome> = withContext(Dispatchers.IO) {
        try {
            val endpoint = preferences.getString(KEY_ENDPOINT, "")
            if (endpoint.isBlank()) {
                return@withContext Result.Failure(DomainError("No sync endpoint configured"))
            }
            val local = when (val bytes = exporter.exportBackupBytes()) {
                is Result.Success -> bytes.data
                is Result.Failure -> return@withContext bytes
            }
            val transport = HttpSyncTransport(URL(endpoint), secrets.getSecret(KEY_TOKEN))
            val lastUpload = preferences.getLong(KEY_LAST_UPLOAD, 0L).takeIf { it > 0 }
            when (val outcome = CloudSyncEngine(transport).sync(local, lastUpload) { remote -> remoteTimestamp(remote) }) {
                is CloudSyncEngine.Outcome.Uploaded -> {
                    preferences.putLong(KEY_LAST_UPLOAD, outcome.at)
                    Result.Success(CloudSyncOutcome.Uploaded(outcome.at))
                }
                is CloudSyncEngine.Outcome.Downloaded -> when (val restored = importer.importBackupBytes(outcome.envelope)) {
                    is Result.Success -> Result.Success(CloudSyncOutcome.Restored(outcome.remoteTimestamp))
                    is Result.Failure -> restored
                }
            }
        } catch (e: SyncException) {
            Result.Failure(DomainError(e.message ?: "Cloud sync failed", e))
        } catch (e: Exception) {
            Timber.e(e, "Cloud sync failed")
            Result.Failure(DomainError(e.message ?: "Cloud sync failed", e))
        }
    }

    /** The remote envelope decrypts only with this device's key; unreadable means replaceable. */
    private fun remoteTimestamp(envelope: ByteArray): Long? = runCatching {
        val plain = BackupSecurity.decryptBytes(envelope, backupSecurity.devicePassphrase())
        json.decodeFromString<AivanceBackupPayload>(plain).timestamp
    }.getOrNull()

    private companion object {
        const val KEY_ENDPOINT = "cloud_sync_endpoint"
        const val KEY_TOKEN = "cloud_sync_token"
        const val KEY_LAST_UPLOAD = "cloud_sync_last_upload"
    }
}
