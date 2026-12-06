// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.data.repository

import com.bangersoul.aivance.core.common.result.CoreResult
import com.bangersoul.aivance.core.common.result.DomainError
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.database.AivanceDatabase
import com.bangersoul.aivance.core.datastore.PreferencesManager
import com.bangersoul.aivance.core.datastore.SecretsManager
import com.bangersoul.aivance.core.domain.repository.DataWipeRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import timber.log.Timber
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class DataWipeRepositoryImpl @Inject constructor(
    private val database: AivanceDatabase,
    private val preferences: PreferencesManager,
    private val secrets: SecretsManager
) : DataWipeRepository {

    override suspend fun wipeAll(): CoreResult<Unit> = withContext(Dispatchers.IO) {
        try {
            database.clearAllTables()
            preferences.clearAll()
            secrets.clearAllSecrets()
            Result.Success(Unit)
        } catch (e: Exception) {
            Timber.e(e, "Data wipe failed")
            Result.Failure(DomainError(e.message ?: "Data wipe failed", e))
        }
    }
}
