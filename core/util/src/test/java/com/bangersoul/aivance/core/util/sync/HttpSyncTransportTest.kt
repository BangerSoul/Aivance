// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.util.sync

import com.sun.net.httpserver.HttpServer
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Before
import org.junit.Test
import java.net.InetSocketAddress
import java.net.URL
import java.util.concurrent.atomic.AtomicReference

class HttpSyncTransportTest {

    private lateinit var server: HttpServer
    private val stored = AtomicReference<ByteArray?>(null)
    private val lastAuthorization = AtomicReference<String?>(null)
    private var failWith = 0

    @Before
    fun setUp() {
        server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/sync") { exchange ->
            if (failWith != 0) {
                exchange.sendResponseHeaders(failWith, -1)
                exchange.close()
                return@createContext
            }
            lastAuthorization.set(exchange.requestHeaders.getFirst("Authorization"))
            when (exchange.requestMethod) {
                "GET" -> {
                    val body = stored.get()
                    if (body == null) {
                        exchange.sendResponseHeaders(404, -1)
                    } else {
                        exchange.sendResponseHeaders(200, body.size.toLong())
                        exchange.responseBody.use { it.write(body) }
                    }
                }
                "PUT" -> {
                    stored.set(exchange.requestBody.readBytes())
                    exchange.sendResponseHeaders(201, -1)
                }
                else -> exchange.sendResponseHeaders(405, -1)
            }
            exchange.close()
        }
        server.start()
    }

    @After
    fun tearDown() {
        server.stop(0)
    }

    private fun transport(token: String? = null): HttpSyncTransport =
        HttpSyncTransport(URL("http://127.0.0.1:${server.address.port}/sync"), token)

    @Test
    fun `empty server reports no remote envelope`() {
        assertNull(runBlocking { transport().download() })
    }

    @Test
    fun `upload is readable back unchanged`() {
        val payload = ByteArray(64) { it.toByte() }
        runBlocking {
            transport().upload(payload)
            assertArrayEquals(payload, transport().download())
        }
    }

    @Test
    fun `bearer token is sent`() {
        runBlocking { transport("s3cret").upload(byteArrayOf(1, 2, 3)) }
        assertEquals("Bearer s3cret", lastAuthorization.get())
    }

    @Test
    fun `server error surfaces as SyncException`() {
        failWith = 500
        val failure = assertThrows(SyncException::class.java) {
            runBlocking { transport().upload(byteArrayOf(1)) }
        }
        assertEquals(true, failure.message!!.contains("500"))
    }
}
