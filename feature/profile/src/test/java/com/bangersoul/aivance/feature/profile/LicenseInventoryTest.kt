// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.feature.profile

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LicenseInventoryTest {

    private val markdown = """
        # Third-party notices

        | Artifact | License | License URL |
        |---|---|---|
        | `androidx.core:core:1.15.0` | The Apache Software License, Version 2.0 | https://www.apache.org/licenses/LICENSE-2.0.txt |
        | `org.slf4j:slf4j-api:2.0.17` | MIT License | https://opensource.org/license/mit |
        | `org.jetbrains.kotlinx:kotlinx-coroutines-core:1.10.2` | Apache-2.0 | — |

        ## Policy
    """.trimIndent()

    @Test
    fun `parses the generated table rows`() {
        val entries = LicenseInventory.parse(markdown)

        assertEquals(3, entries.size)
        assertEquals("androidx.core:core:1.15.0", entries[0].coordinate)
        assertEquals("The Apache Software License, Version 2.0", entries[0].license)
        assertEquals("https://www.apache.org/licenses/LICENSE-2.0.txt", entries[0].url)
        assertEquals("", entries[2].url)
    }

    @Test
    fun `ignores header, separator and prose lines`() {
        val entries = LicenseInventory.parse(markdown)

        assertTrue(entries.none { it.coordinate.contains("Artifact") })
        assertTrue(entries.none { it.coordinate.contains("---") })
    }

    @Test
    fun `display name drops the group`() {
        val entry = LicenseEntry("androidx.core:core:1.15.0", "Apache-2.0", "")

        assertEquals("core 1.15.0", entry.displayName)
    }

    @Test
    fun `summary counts entries and license families`() {
        val entries = LicenseInventory.parse(markdown)

        assertEquals("3 libraries · 3 license types", LicenseInventory.summary(entries))
    }

    @Test
    fun `preview is capped at eight rows`() {
        val entries = (1..20).map { LicenseEntry("g:a$it:1.0", "Apache-2.0", "") }

        assertEquals(8, LicenseInventory.preview(entries).size)
    }

    @Test
    fun `empty asset yields no rows`() {
        assertTrue(LicenseInventory.parse("").isEmpty())
    }
}
