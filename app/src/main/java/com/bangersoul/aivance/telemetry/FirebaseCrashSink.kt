// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.telemetry

import android.content.Context
import com.bangersoul.aivance.core.domain.telemetry.CrashSink
import com.google.firebase.FirebaseApp
import com.google.firebase.crashlytics.FirebaseCrashlytics
import com.google.firebase.crashlytics.CustomKeysAndValues
import dagger.hilt.android.qualifiers.ApplicationContext
import timber.log.Timber
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Sends scrubbed crash reports to Firebase Crashlytics.
 *
 * The SDK is inert unless the build carries a real Firebase config, so a
 * public checkout without `google-services.json` builds and runs without a
 * Firebase project. Collection is off until [setEnabled] is called with
 * `true`, which only happens when the user has granted crash-reporting
 * consent — Crashlytics otherwise captures fatals from process start on its
 * own, before the app can ask.
 */
@Singleton
class FirebaseCrashSink @Inject constructor(
    @ApplicationContext private val context: Context
) : CrashSink {

    private val crashlytics: FirebaseCrashlytics? by lazy {
        runCatching {
            if (FirebaseApp.getApps(context).isEmpty()) {
                null
            } else {
                FirebaseCrashlytics.getInstance().apply {
                    setCrashlyticsCollectionEnabled(false)
                }
            }
        }.onFailure { Timber.w(it, "Crashlytics unavailable") }.getOrNull()
    }

    /** True when a Firebase project is configured and the SDK answered. */
    fun isAvailable(): Boolean = crashlytics != null

    override fun recordException(throwable: Throwable, message: String, context: Map<String, String>) {
        val crashlytics = crashlytics ?: return
        val keys = CustomKeysAndValues.Builder().apply {
            context.forEach { (key, value) -> putString(key, value) }
        }.build()
        crashlytics.setCustomKeys(keys)
        crashlytics.recordException(scrubbed(throwable, message))
    }

    override fun logBreadcrumb(name: String, attributes: Map<String, String>) {
        val crashlytics = crashlytics ?: return
        crashlytics.log("$name ${attributes.entries.joinToString { "${it.key}=${it.value}" }}")
    }

    override fun setUserId(userId: String?) {
        crashlytics?.setUserId(userId ?: "")
    }

    override fun setEnabled(enabled: Boolean) {
        crashlytics?.setCrashlyticsCollectionEnabled(enabled)
    }

    /**
     * Rebuilds the throwable around the scrubbed message while keeping the
     * original frames. The original instance cannot be sent: its message and
     * its causes still carry whatever personal data they were raised with, and
     * Crashlytics prints the whole chain.
     */
    private fun scrubbed(throwable: Throwable, message: String): Throwable =
        RuntimeException("${throwable.javaClass.name}: $message").apply {
            stackTrace = throwable.stackTrace
        }
}
