// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.util.sync

/**
 * One round of cloud sync, independent of Android and of any HTTP client:
 * the transport is injected, so the conflict rules can be tested without a
 * server.
 */
class CloudSyncEngine(private val transport: SyncTransport) {

    sealed interface Outcome {
        data class Uploaded(val at: Long) : Outcome
        /** The remote envelope is newer than this device's last upload; the caller restores it. */
        data class Downloaded(val envelope: ByteArray, val remoteTimestamp: Long) : Outcome
    }

    /**
     * Uploads [localEnvelope] when the server holds nothing newer; returns the
     * remote envelope when another device wrote after [lastUploadedAt].
     *
     * @param remoteTimestampOf reads the snapshot time out of a remote
     *   envelope, or null when it cannot be read (treated as ours to replace).
     */
    suspend fun sync(
        localEnvelope: ByteArray,
        lastUploadedAt: Long?,
        remoteTimestampOf: (ByteArray) -> Long?
    ): Outcome {
        val remote = transport.download()
            ?: return upload(localEnvelope)
        val remoteTimestamp = remoteTimestampOf(remote)
            ?: return upload(localEnvelope)
        return when (CloudSyncPolicy.direction(remoteTimestamp, lastUploadedAt)) {
            CloudSyncPolicy.Direction.DOWNLOAD -> Outcome.Downloaded(remote, remoteTimestamp)
            CloudSyncPolicy.Direction.UPLOAD -> upload(localEnvelope)
        }
    }

    private suspend fun upload(envelope: ByteArray): Outcome {
        transport.upload(envelope)
        return Outcome.Uploaded(System.currentTimeMillis())
    }
}
