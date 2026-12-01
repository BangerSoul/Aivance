// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.common.telemetry

/**
 * Removes personal data from text that leaves the device in a crash report.
 *
 * Crash reports travel to a third-party backend, so a recruiter's email, a
 * phone number or a bearer token copied into an exception message must never
 * be uploaded. Scrubbing is deliberately conservative: it rewrites only
 * shapes that are unambiguously personal or secret, and leaves job ids,
 * durations and stack-trace text intact so the report stays diagnostic.
 */
object PiiScrubber {

    const val REDACTED = "[redacted]"

    /** Context keys whose whole value is personal or secret. */
    private val sensitiveKeyParts = listOf(
        "email", "phone", "mobile", "contact", "password", "passwd", "token",
        "secret", "authorization", "cookie", "session", "apikey", "api_key",
        "access_key", "credential"
    )

    private val email = Regex("[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}")
    private val jwt = Regex("eyJ[A-Za-z0-9_\\-]{6,}\\.[A-Za-z0-9_\\-]{6,}\\.[A-Za-z0-9_\\-]{6,}")
    private val labelledSecret = Regex(
        "(?i)\\b(authorization|bearer|token|api[_-]?key|secret|password|passwd)\\b" +
            "(\\s*[:=]?\\s*)([A-Za-z0-9._~+/\\-]{8,}={0,2})"
    )
    private val queryValue = Regex(
        "([?&](?:[A-Za-z0-9_%\\-]+)=)[^&\\s#]+"
    )
    private val phoneInternational = Regex(
        "\\+\\d{1,3}[\\s.\\-]?\\(?\\d{2,5}\\)?[\\s.\\-]?\\d{3,5}[\\s.\\-]?\\d{3,5}"
    )
    private val phoneGrouped = Regex(
        "\\b\\(?\\d{3,5}\\)?[\\s.\\-]\\d{3,5}[\\s.\\-]\\d{2,5}\\b"
    )

    /** Scrubs a free-text message (an exception message, a breadcrumb). */
    fun scrub(text: String): String {
        if (text.isEmpty()) return text
        var out = text
        out = email.replace(out, REDACTED)
        out = jwt.replace(out, REDACTED)
        out = labelledSecret.replace(out) { m ->
            m.groupValues[1] + m.groupValues[2] + REDACTED
        }
        out = queryValue.replace(out) { m -> m.groupValues[1] + REDACTED }
        // International numbers are unambiguous; grouped ones only when they
        // carry a separator, so a bare id such as "1234567" survives.
        out = phoneInternational.replace(out, REDACTED)
        out = phoneGrouped.replace(out, REDACTED)
        return out
    }

    /**
     * Scrubs a context map: sensitive values are dropped, every remaining
     * value is scrubbed, and the payload is bounded so a runaway caller
     * cannot ship an unbounded blob.
     */
    fun scrub(context: Map<String, String>): Map<String, String> =
        context.entries
            .take(MAX_ENTRIES)
            .associate { (key, value) ->
                val safeKey = key.take(MAX_KEY_LENGTH)
                safeKey to if (isSensitiveKey(key)) {
                    REDACTED
                } else {
                    scrub(value).take(MAX_VALUE_LENGTH)
                }
            }

    fun isSensitiveKey(key: String): Boolean {
        val lower = key.lowercase()
        return sensitiveKeyParts.any { lower.contains(it) }
    }

    private const val MAX_ENTRIES = 20
    private const val MAX_KEY_LENGTH = 64
    private const val MAX_VALUE_LENGTH = 256
}
