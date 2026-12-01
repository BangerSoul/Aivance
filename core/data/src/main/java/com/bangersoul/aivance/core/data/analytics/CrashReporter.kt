// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.data.analytics

import com.bangersoul.aivance.core.common.telemetry.PiiScrubber
import com.bangersoul.aivance.core.domain.analytics.AnalyticsEngine
import com.bangersoul.aivance.core.domain.telemetry.CrashSink
import com.bangersoul.aivance.core.domain.telemetry.LogEntry
import com.bangersoul.aivance.core.domain.telemetry.LogLevel
import com.bangersoul.aivance.core.domain.telemetry.TelemetryEngine
import timber.log.Timber
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Owns the crash-reporting contract: consent, PII scrubbing and fan-out.
 *
 * A report leaves the device only when the user has enabled crash reporting,
 * and only after [PiiScrubber] has rewritten personal data out of the message
 * and the context. Backends are [CrashSink]s contributed as a Hilt set, so the
 * report is still logged locally when no backend is installed. The consent
 * check and the local log line are unchanged from the previous implementation.
 */
@Singleton
class CrashReporter @Inject constructor(
    private val analyticsEngine: AnalyticsEngine,
    private val telemetryEngine: TelemetryEngine,
    private val crashSinks: Set<@JvmSuppressWildcards CrashSink>
) {

    fun recordException(throwable: Throwable, context: Map<String, String> = emptyMap()) {
        if (!analyticsEngine.getConsent().crashReportingEnabled) {
            Timber.w("Crash reporting disabled — suppressed: %s", throwable.message)
            return
        }
        syncConsentState()

        val message = PiiScrubber.scrub(throwable.message.orEmpty())
        val safeContext = PiiScrubber.scrub(context)

        telemetryEngine.log(
            LogEntry(
                level = LogLevel.ERROR,
                message = "Non-fatal: $message",
                tag = "CrashReporter",
                throwable = throwable,
                properties = safeContext
            )
        )
        crashSinks.forEach { sink ->
            runCatching { sink.recordException(throwable, message, safeContext) }
                .onFailure { Timber.w(it, "Crash sink failed") }
        }
        Timber.e(throwable, "Non-fatal exception recorded")
    }

    fun logBreadcrumb(name: String, attributes: Map<String, String> = emptyMap()) {
        if (!analyticsEngine.getConsent().crashReportingEnabled) return
        val safeAttributes = PiiScrubber.scrub(attributes)
        crashSinks.forEach { sink ->
            runCatching { sink.logBreadcrumb(name, safeAttributes) }
        }
        Timber.tag("Breadcrumb").d("%s %s", name, safeAttributes)
    }

    fun setUserId(userId: String) {
        if (!analyticsEngine.getConsent().crashReportingEnabled) return
        crashSinks.forEach { sink -> runCatching { sink.setUserId(userId) } }
    }

    fun recordNetworkRequest(url: String, method: String, statusCode: Int, durationMs: Long) {
        logBreadcrumb("network_request", mapOf(
            "url" to url,
            "method" to method,
            "status" to statusCode.toString(),
            "duration" to "$durationMs ms"
        ))
    }

    /**
     * Pushes the current consent decision to every backend.
     *
     * Called at app start and whenever the setting changes: Crashlytics keeps
     * its own collection flag, and a flag left on from a previous session would
     * keep uploading after the user turned reporting off.
     */
    fun syncConsentState() {
        val enabled = analyticsEngine.getConsent().crashReportingEnabled
        crashSinks.forEach { sink ->
            runCatching { sink.setEnabled(enabled) }
                .onFailure { Timber.w(it, "Crash sink consent sync failed") }
        }
    }
}
