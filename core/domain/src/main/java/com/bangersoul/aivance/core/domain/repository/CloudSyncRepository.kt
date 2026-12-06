// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.repository

import com.bangersoul.aivance.core.common.result.CoreResult

/** What the privacy screen needs to know about the configured sync target. */
data class CloudSyncConfig(
    val endpoint: String = "",
    val hasToken: Boolean = false,
    val lastUploadedAt: Long? = null
)

sealed interface CloudSyncOutcome {
    data class Uploaded(val at: Long) : CloudSyncOutcome
    data class Restored(val remoteTimestamp: Long) : CloudSyncOutcome
}

/**
 * One-way-at-a-time sync of the AES-GCM backup envelope to a user-supplied
 * endpoint. The app ships no sync server: the target is whatever the user
 * runs (WebDAV folder, object store, small endpoint) and sees ciphertext only.
 */
interface CloudSyncRepository {

    suspend fun config(): CloudSyncConfig

    /**
     * Stores [endpoint] after validating it, and the bearer [token] when one is
     * given (blank clears it, null leaves it unchanged).
     */
    suspend fun saveConfig(endpoint: String, token: String? = null)

    /**
     * Uploads when the remote copy is not newer than this device's last upload,
     * otherwise restores the remote copy and returns [CloudSyncOutcome.Restored].
     */
    suspend fun syncNow(): CoreResult<CloudSyncOutcome>
}
