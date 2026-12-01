// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.util.sync

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CloudSyncPolicyTest {

    @Test
    fun `https endpoint is accepted as written`() {
        assertEquals("https://sync.example.com/aivance", CloudSyncPolicy.endpoint("https://sync.example.com/aivance"))
    }

    @Test
    fun `surrounding whitespace is trimmed`() {
        assertEquals("https://sync.example.com/v1", CloudSyncPolicy.endpoint("  https://sync.example.com/v1 \n"))
    }

    @Test
    fun `cleartext is refused everywhere except loopback`() {
        assertNull(CloudSyncPolicy.endpoint("http://sync.example.com/aivance"))
        assertEquals("http://127.0.0.1:8080/aivance", CloudSyncPolicy.endpoint("http://127.0.0.1:8080/aivance"))
        assertEquals("http://localhost:8080/aivance", CloudSyncPolicy.endpoint("http://localhost:8080/aivance"))
    }

    @Test
    fun `credentials query and fragment are refused`() {
        assertNull(CloudSyncPolicy.endpoint("https://user:pass@sync.example.com/v1"))
        assertNull(CloudSyncPolicy.endpoint("https://sync.example.com/v1?token=abc"))
        assertNull(CloudSyncPolicy.endpoint("https://sync.example.com/v1#frag"))
    }

    @Test
    fun `non network schemes are refused`() {
        assertNull(CloudSyncPolicy.endpoint("file:///sdcard/aivance"))
        assertNull(CloudSyncPolicy.endpoint("javascript:alert(1)"))
        assertNull(CloudSyncPolicy.endpoint("content://media/external"))
        assertNull(CloudSyncPolicy.endpoint(""))
    }

    @Test
    fun `remote wins only when it is newer than our last upload`() {
        assertEquals(CloudSyncPolicy.Direction.DOWNLOAD, CloudSyncPolicy.direction(2_000L, 1_000L))
        assertEquals(CloudSyncPolicy.Direction.UPLOAD, CloudSyncPolicy.direction(1_000L, 1_000L))
        assertEquals(CloudSyncPolicy.Direction.UPLOAD, CloudSyncPolicy.direction(500L, 1_000L))
        assertEquals(CloudSyncPolicy.Direction.UPLOAD, CloudSyncPolicy.direction(2_000L, null))
    }
}
