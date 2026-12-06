// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.feature.profile

import android.content.Context

/**
 * One resolved runtime dependency and the license its POM declares.
 */
data class LicenseEntry(
    val coordinate: String,
    val license: String,
    val url: String
) {
    /** `group:artifact:version` → `artifact version` for a readable row title. */
    val displayName: String
        get() = coordinate.split(':').let { parts ->
            if (parts.size >= 2) "${parts[1]} ${parts.getOrElse(2) { "" }}".trim() else coordinate
        }
}

/**
 * Reads `THIRD_PARTY_NOTICES.md` — generated at the repository root by
 * `./gradlew generateLicenseReport` and shipped as an asset — so the About
 * screen lists the real inventory instead of a hand-kept list that goes stale.
 */
object LicenseInventory {

    const val ASSET_NAME = "third_party_notices.md"

    private const val PREVIEW_SIZE = 8

    fun load(context: Context): List<LicenseEntry> = runCatching {
        context.assets.open(ASSET_NAME).bufferedReader().use { parse(it.readText()) }
    }.getOrDefault(emptyList())

    /** Parses the markdown table rows: `| \`g:a:v\` | license | url |`. */
    fun parse(markdown: String): List<LicenseEntry> = markdown.lineSequence()
        .filter { it.startsWith("| `") }
        .mapNotNull { line ->
            val cells = line.trim().trim('|').split('|').map { it.trim() }
            if (cells.size < 2) return@mapNotNull null
            val coordinate = cells[0].removeSurrounding("`")
            if (coordinate.count { it == ':' } < 2) return@mapNotNull null
            val license = cells[1]
            val url = cells.getOrElse(2) { "" }.takeIf { it.isNotEmpty() && it != "—" }.orEmpty()
            LicenseEntry(coordinate, license, url)
        }
        .distinctBy { it.coordinate }
        .toList()

    /** How many rows the collapsed section shows. */
    fun preview(entries: List<LicenseEntry>): List<LicenseEntry> = entries.take(PREVIEW_SIZE)

    /** "457 libraries · 3 license types". */
    fun summary(entries: List<LicenseEntry>): String {
        val families = entries.map { it.license }.distinct().size
        return "${entries.size} libraries · $families license types"
    }
}
