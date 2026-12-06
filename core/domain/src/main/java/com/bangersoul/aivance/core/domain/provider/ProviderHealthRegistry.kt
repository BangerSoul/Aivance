// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.provider

import java.time.Clock
import java.time.Duration
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Remembers which job sources are answering, so one dead board stops costing
 * the user a timeout on every search.
 *
 * Two consecutive failures open the circuit for [cooldown]; while it is open
 * the provider is skipped and the remaining sources still answer, which is the
 * difference between "one board is down" and "search is broken". A single
 * success closes the circuit immediately, and a skipped provider is retried on
 * its own once the cooldown expires.
 */
@Singleton
class ProviderHealthRegistry @Inject constructor() {

    enum class Health { HEALTHY, DEGRADED, DOWN }

    data class Status(
        val providerId: String,
        val health: Health,
        val consecutiveFailures: Int,
        val retryAfter: Instant? = null
    )

    private data class Entry(
        var consecutiveFailures: Int = 0,
        var openUntil: Instant? = null
    )

    private val entries = mutableMapOf<String, Entry>()

    /** True when the provider may be queried now. A DOWN provider is skipped until its cooldown ends. */
    fun isAvailable(providerId: String, now: Instant = Clock.systemUTC().instant()): Boolean {
        val entry = entries[providerId] ?: return true
        val openUntil = entry.openUntil ?: return true
        return !now.isBefore(openUntil)
    }

    fun recordSuccess(providerId: String) {
        entries[providerId] = Entry()
    }

    fun recordFailure(providerId: String, now: Instant = Clock.systemUTC().instant()) {
        val entry = entries.getOrPut(providerId) { Entry() }
        entry.consecutiveFailures += 1
        if (entry.consecutiveFailures >= FAILURE_THRESHOLD) {
            entry.openUntil = now.plus(cooldown)
        }
    }

    fun status(providerId: String, now: Instant = Clock.systemUTC().instant()): Status {
        val entry = entries[providerId]
            ?: return Status(providerId, Health.HEALTHY, 0)
        val openUntil = entry.openUntil
        val health = when {
            openUntil != null && now.isBefore(openUntil) -> Health.DOWN
            entry.consecutiveFailures > 0 -> Health.DEGRADED
            else -> Health.HEALTHY
        }
        return Status(providerId, health, entry.consecutiveFailures, openUntil)
    }

    /** Health of every provider the caller asked about, for the discovery status line. */
    fun statuses(providerIds: Collection<String>, now: Instant = Clock.systemUTC().instant()): List<Status> =
        providerIds.map { status(it, now) }

    /** Providers currently skipped, so a degraded search can say so instead of looking empty. */
    fun unavailable(providerIds: Collection<String>, now: Instant = Clock.systemUTC().instant()): List<Status> =
        statuses(providerIds, now).filter { it.health == Health.DOWN }

    private val cooldown: Duration = DEFAULT_COOLDOWN

    companion object {
        const val FAILURE_THRESHOLD = 2
        val DEFAULT_COOLDOWN: Duration = Duration.ofMinutes(5)
    }
}
