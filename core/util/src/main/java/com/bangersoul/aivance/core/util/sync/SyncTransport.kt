// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.util.sync

/** Moves opaque encrypted backup envelopes between this device and a sync server. */
interface SyncTransport {

    /** Remote envelope, or null when the server holds nothing yet. */
    suspend fun download(): ByteArray?

    /** Replaces the remote envelope with [bytes]. Throws [SyncException] on a non-2xx answer. */
    suspend fun upload(bytes: ByteArray)
}

class SyncException(message: String, cause: Throwable? = null) : Exception(message, cause)
