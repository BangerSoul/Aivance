// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.util.sync

import java.net.URI

/**
 * Rules for syncing career data to a user-supplied endpoint.
 *
 * The payload is the same AES-GCM backup envelope produced by `BackupExporter`,
 * so the server only ever sees ciphertext. The endpoint is still validated
 * here: career data is too sensitive to travel over cleartext, and a URL with
 * embedded credentials would leak the token into logs and crash reports.
 */
object CloudSyncPolicy {

    /** Result of comparing the remote snapshot with the last snapshot this device uploaded. */
    enum class Direction { UPLOAD, DOWNLOAD }

    private val LOOPBACK_HOSTS = setOf("127.0.0.1", "localhost", "::1")

    /**
     * Normalised endpoint, or null when [raw] is not an acceptable target.
     *
     * Only `https` is accepted, except for loopback hosts where `http` is
     * allowed for a sync server running on the same device or an emulator host.
     */
    fun endpoint(raw: String): String? {
        val trimmed = raw.trim()
        if (trimmed.isEmpty() || trimmed.any { it.isWhitespace() || it.isISOControl() }) return null
        val uri = runCatching { URI(trimmed) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase() ?: return null
        val host = uri.host?.lowercase() ?: return null
        if (uri.userInfo != null) return null
        if (uri.fragment != null) return null
        if (uri.query != null) return null
        val loopback = host.removePrefix("[").removeSuffix("]") in LOOPBACK_HOSTS
        val allowed = when (scheme) {
            "https" -> true
            "http" -> loopback
            else -> false
        }
        return if (allowed) uri.toString() else null
    }

    /**
     * Decides which side wins when the remote snapshot is newer than the last
     * one this device uploaded — that means another device wrote after us, so
     * the remote copy is the one to restore. Otherwise the device uploads.
     */
    fun direction(remoteTimestamp: Long, lastUploadedAt: Long?): Direction =
        if (lastUploadedAt != null && remoteTimestamp > lastUploadedAt) Direction.DOWNLOAD else Direction.UPLOAD
}
