// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.telemetry

/**
 * Destination for crash and non-fatal reports.
 *
 * [com.bangersoul.aivance.core.data.analytics.CrashReporter] owns the consent
 * check and the PII scrub; a sink only decides *where* an already-scrubbed
 * report goes, so a backend can be swapped or removed without touching the
 * consent contract. Sinks are contributed as a Hilt set, which keeps the
 * domain free of any backend SDK.
 */
interface CrashSink {

    /** Records a fatal or non-fatal throwable. [message] is already scrubbed. */
    fun recordException(throwable: Throwable, message: String, context: Map<String, String>)

    /** Records a breadcrumb that led to a later crash. */
    fun logBreadcrumb(name: String, attributes: Map<String, String>) = Unit

    /** Associates subsequent reports with a user, or clears it with null. */
    fun setUserId(userId: String?) = Unit

    /**
     * Tells the backend whether reports may be collected at all. Crashlytics
     * captures fatal crashes in a process-start hook, so consent has to reach
     * the SDK before a crash, not only when a non-fatal is recorded.
     */
    fun setEnabled(enabled: Boolean) = Unit
}
