// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.util.sync

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/**
 * Plain PUT/GET transport for one user-supplied endpoint. Works with any
 * WebDAV folder, object-store presigned URL or small self-hosted endpoint;
 * no sync server ships with the app.
 */
class HttpSyncTransport(
    private val endpoint: URL,
    private val token: String? = null,
    private val openConnection: (URL) -> HttpURLConnection = { it.openConnection() as HttpURLConnection }
) : SyncTransport {

    override suspend fun download(): ByteArray? = withContext(Dispatchers.IO) {
        val connection = open("GET")
        try {
            when (val code = connection.responseCode) {
                HttpURLConnection.HTTP_OK -> connection.inputStream.use { it.readBytes() }.takeIf { it.isNotEmpty() }
                HttpURLConnection.HTTP_NO_CONTENT, HttpURLConnection.HTTP_NOT_FOUND -> null
                in 200..299 -> connection.inputStream?.use { it.readBytes() }?.takeIf { it.isNotEmpty() }
                else -> throw SyncException("Sync server answered HTTP $code on download")
            }
        } catch (e: IOException) {
            throw SyncException("Could not reach the sync server", e)
        } finally {
            connection.disconnect()
        }
    }

    override suspend fun upload(bytes: ByteArray) {
        withContext(Dispatchers.IO) {
            val connection = open("PUT")
            try {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/octet-stream")
                connection.setFixedLengthStreamingMode(bytes.size)
                connection.outputStream.use { it.write(bytes) }
                val code = connection.responseCode
                if (code !in 200..299) throw SyncException("Sync server answered HTTP $code on upload")
            } catch (e: IOException) {
                throw SyncException("Could not reach the sync server", e)
            } finally {
                connection.disconnect()
            }
        }
    }

    private fun open(method: String): HttpURLConnection =
        openConnection(endpoint).apply {
            requestMethod = method
            connectTimeout = CONNECT_TIMEOUT_MS
            readTimeout = READ_TIMEOUT_MS
            useCaches = false
            setRequestProperty("Accept", "application/octet-stream")
            if (!token.isNullOrBlank()) setRequestProperty("Authorization", "Bearer $token")
        }

    private companion object {
        const val CONNECT_TIMEOUT_MS = 15_000
        const val READ_TIMEOUT_MS = 30_000
    }
}
