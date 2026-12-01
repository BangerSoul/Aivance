// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance

import org.junit.Test
import org.w3c.dom.Element
import org.w3c.dom.NodeList

import org.junit.Assert.*

import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/**
 * Example local unit test, which will execute on the development machine (host).
 *
 * See [testing documentation](http://d.android.com/tools/testing).
 */
class ExampleUnitTest {
    @Test
    fun addition_isCorrect() {
        assertEquals(4, 2 + 2)
    }

    /**
     * The emulator host 10.0.2.2 is debug-only. If it leaks back into the
     * production config, release builds start permitting cleartext to a host
     * that only exists on a developer machine.
     */
    @Test
    fun releaseNetworkSecurityConfigAllowsCleartextOnlyForDeviceLoopback() {
        val config = parseNetworkSecurityConfig("src/main/res/xml/network_security_config.xml")

        val baseConfig = elements(config, "base-config").firstOrNull()
            ?: throw AssertionError("release config must declare a base-config")
        assertFalse(
            "release base-config must keep cleartext disabled",
            cleartextPermitted(baseConfig)
        )

        val cleartextDomains = cleartextDomains(config)

        assertEquals(setOf("localhost", "127.0.0.1"), cleartextDomains)
        assertFalse(
            "10.0.2.2 is an emulator-only host and must not be allowed in release",
            cleartextDomains.contains("10.0.2.2")
        )
    }

    @Test
    fun debugNetworkSecurityConfigKeepsEmulatorHost() {
        val config = parseNetworkSecurityConfig("src/debug/res/xml/network_security_config.xml")

        val cleartextDomains = cleartextDomains(config)

        assertTrue(
            "debug config must keep 10.0.2.2 so a dev build can reach the host's Ollama",
            cleartextDomains.contains("10.0.2.2")
        )
    }

    private fun parseNetworkSecurityConfig(relativePath: String): Element {
        val candidates = listOf(File(relativePath), File("app/$relativePath"))
        val file = candidates.firstOrNull { it.isFile }
            ?: throw AssertionError("network security config not found: $relativePath")

        val document = DocumentBuilderFactory.newInstance()
            .newDocumentBuilder()
            .parse(file)
        return document.documentElement
    }

    private fun cleartextDomains(config: Element): Set<String> =
        elements(config, "domain-config")
            .filter { cleartextPermitted(it) }
            .flatMap { elements(it, "domain").map { child -> child.textContent.trim() } }
            .toSet()

    private fun cleartextPermitted(element: Element): Boolean =
        element.getAttribute("cleartextTrafficPermitted").toBoolean()

    private fun elements(root: Element, tag: String): List<Element> {
        val nodes: NodeList = root.getElementsByTagName(tag)
        return (0 until nodes.length).map { nodes.item(it) as Element }
    }
}
