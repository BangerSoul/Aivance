// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.util.sync

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class CloudSyncEngineTest {

    private class FakeTransport(var remote: ByteArray? = null) : SyncTransport {
        val uploads = mutableListOf<ByteArray>()
        override suspend fun download(): ByteArray? = remote
        override suspend fun upload(bytes: ByteArray) {
            uploads += bytes
            remote = bytes
        }
    }

    private val local = "local-envelope".toByteArray()

    @Test
    fun `empty server receives the local envelope`() = runTest {
        val transport = FakeTransport(remote = null)
        val outcome = CloudSyncEngine(transport).sync(local, lastUploadedAt = null) { null }

        assertEquals(1, transport.uploads.size)
        assertArrayEquals(local, transport.remote)
        assertEquals(true, outcome is CloudSyncEngine.Outcome.Uploaded)
    }

    @Test
    fun `unchanged remote is replaced by this device`() = runTest {
        val transport = FakeTransport(remote = "remote".toByteArray())
        val outcome = CloudSyncEngine(transport).sync(local, lastUploadedAt = 5_000L) { 1_000L }

        assertArrayEquals(local, transport.remote)
        assertEquals(true, outcome is CloudSyncEngine.Outcome.Uploaded)
    }

    @Test
    fun `remote written after our upload is handed back for restore`() = runTest {
        val remote = "newer-remote".toByteArray()
        val transport = FakeTransport(remote = remote)
        val outcome = CloudSyncEngine(transport).sync(local, lastUploadedAt = 1_000L) { 9_000L }

        assertEquals(0, transport.uploads.size)
        val downloaded = outcome as CloudSyncEngine.Outcome.Downloaded
        assertArrayEquals(remote, downloaded.envelope)
        assertEquals(9_000L, downloaded.remoteTimestamp)
    }

    @Test
    fun `unreadable remote timestamp leads to upload`() = runTest {
        val transport = FakeTransport(remote = "from another key".toByteArray())
        val outcome = CloudSyncEngine(transport).sync(local, lastUploadedAt = 1_000L) { null }

        assertArrayEquals(local, transport.remote)
        assertEquals(true, outcome is CloudSyncEngine.Outcome.Uploaded)
    }
}
