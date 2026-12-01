// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.common.validation

import java.net.URI
import java.net.URISyntaxException
import java.util.regex.Pattern

/**
 * Verdict for an untrusted URL before it reaches a WebView or an outbound Intent.
 */
sealed interface UrlSafety {
    data class Allowed(val url: String) : UrlSafety
    data class Blocked(val reason: String) : UrlSafety
}

/** How the in-app apply browser should treat one navigation request. */
enum class WebNavigationAction { KEEP_IN_APP, OPEN_EXTERNALLY, BLOCK }

/**
 * Allow-list policy for URLs that come from remote job data.
 *
 * A job listing is third-party content: whoever can publish the listing chooses
 * its URL. That URL must never be able to pick the scheme a
 * [android.webkit.WebView] executes or the Intent the app launches, so only
 * absolute http(s) URLs on public domain names pass. Schemes a user may still
 * want to act on (mailto:, tel:) are allow-listed for an explicit hand-off to
 * the system, never for in-app loading.
 */
object SafeUrlPolicy {

    private const val MAX_URL_LENGTH = 2048

    private val navigableSchemes = setOf("http", "https")
    private val handoffSchemes = setOf("http", "https", "mailto", "tel")

    /** Any host made only of digits and dots: an address literal, never a name. */
    private val NUMERIC_OR_DOTTED: Pattern = Pattern.compile("^[0-9.]+$")

    /** A full dotted-quad IPv4 literal. */
    private val HOST_NUMERIC_LITERAL: Pattern = Pattern.compile("^\\d{1,3}(\\.\\d{1,3}){3}$")

    /** Assesses a URL the in-app WebView is about to load. */
    fun assessNavigation(raw: String): UrlSafety = assess(raw, navigableSchemes)

    /** Assesses a URL about to be handed to the system as an ACTION_VIEW Intent. */
    fun assessExternalHandoff(raw: String): UrlSafety = assess(raw, handoffSchemes)

    fun navigationAction(url: String, isMainFrame: Boolean): WebNavigationAction = when {
        assessNavigation(url) is UrlSafety.Allowed -> WebNavigationAction.KEEP_IN_APP
        // A sub-frame must never open apps: a hostile ad or embed inside an
        // otherwise real apply page is the cheapest way to fire arbitrary
        // Intents, so sub-frame navigations get no hand-off at all.
        !isMainFrame -> WebNavigationAction.BLOCK
        assessExternalHandoff(url) is UrlSafety.Allowed -> WebNavigationAction.OPEN_EXTERNALLY
        else -> WebNavigationAction.BLOCK
    }

    private fun assess(raw: String, allowedSchemes: Set<String>): UrlSafety {
        val url = raw.trim()
        if (url.isEmpty()) return UrlSafety.Blocked("empty URL")
        if (url.length > MAX_URL_LENGTH) return UrlSafety.Blocked("URL is too long")
        if (url.any { it <= ' ' || it == '\u007f' }) {
            return UrlSafety.Blocked("URL contains whitespace or control characters")
        }
        if (url.any { it == '\\' || it == '`' || it == '"' || it == '\'' || it == '<' || it == '>' }) {
            return UrlSafety.Blocked("URL contains characters a parser could reinterpret")
        }

        val scheme = url.substringBefore(':', missingDelimiterValue = "").lowercase()
        if (scheme.isEmpty()) return UrlSafety.Blocked("URL has no scheme")
        if (scheme !in allowedSchemes) return UrlSafety.Blocked("scheme '$scheme' is not allowed")

        if (scheme == "mailto" || scheme == "tel") {
            if (url.substringAfter(':').trim().isEmpty()) {
                return UrlSafety.Blocked("$scheme URL has no recipient")
            }
            return UrlSafety.Allowed(url)
        }

        val uri = try {
            URI(url)
        } catch (e: URISyntaxException) {
            return UrlSafety.Blocked("URL cannot be parsed")
        }
        if (!uri.isAbsolute) return UrlSafety.Blocked("URL is not absolute")
        if (uri.rawUserInfo != null) return UrlSafety.Blocked("URL embeds credentials")
        if (uri.port == 0) return UrlSafety.Blocked("URL uses an invalid port")
        val host = uri.host ?: return UrlSafety.Blocked("URL has no host")
        blockedHostReason(host)?.let { return UrlSafety.Blocked(it) }
        return UrlSafety.Allowed(url)
    }

    private fun blockedHostReason(host: String): String? {
        val name = host.trimEnd('.').lowercase()
        if (name.isEmpty()) return "URL has no host"
        if (name.startsWith("[")) {
            // No job board lives on an IPv6 literal; refuse rather than vet ranges.
            return "IPv6 literal hosts are not allowed"
        }
        if (name == "localhost" || name.endsWith(".localhost") || name.endsWith(".local") ||
            name.endsWith(".internal") || name.endsWith(".home.arpa")
        ) {
            return "URL host is not a public site"
        }
        if (!name.all { it in 'a'..'z' || it in '0'..'9' || it == '.' || it == '-' || it == '_' }) {
            // Non-ASCII (homograph) and percent-encoded hosts are refused.
            return "URL host must be a plain ASCII domain"
        }
        if (!name.contains('.')) return "URL host is not a public domain"
        if (NUMERIC_OR_DOTTED.matcher(name).matches() && isReservedAddress(name)) {
            return "URL host is a private or reserved address"
        }
        return null
    }

    /**
     * Addresses are recognised by shape, not by a fixed octet count: any host
     * built only from digits and dots is a numeric literal, and one that is not
     * a clean dotted-quad inside public space is refused rather than guessed at
     * (shorthand like `192.168.1` or `1.2.3.4.5` would otherwise pass as a
     * "domain" and reach the device's resolver).
     */
    private fun isReservedAddress(host: String): Boolean {
        if (!HOST_NUMERIC_LITERAL.matcher(host).matches()) return true
        val octets = host.split('.').map { it.toIntOrNull() ?: return true }
        if (octets.any { it !in 0..255 }) return true
        return when {
            octets[0] == 0 || octets[0] == 10 || octets[0] == 127 -> true
            octets[0] == 169 && octets[1] == 254 -> true
            octets[0] == 172 && octets[1] in 16..31 -> true
            octets[0] == 192 && octets[1] == 168 -> true
            octets[0] == 100 && octets[1] in 64..127 -> true
            octets[0] >= 224 -> true
            else -> false
        }
    }
}
