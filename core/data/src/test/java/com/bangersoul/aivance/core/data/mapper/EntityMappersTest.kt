// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.data.mapper

import com.bangersoul.aivance.core.common.model.CommunicationHistory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class EntityMappersTest {

    private fun history(nextFollowUpDate: Long?) = CommunicationHistory(
        id = 3,
        recruiterId = "rec-1",
        messageType = "COLD_EMAIL",
        content = "Hello",
        sentDate = 1_700_000_000_000,
        status = "SENT",
        notes = "sent via work email",
        nextFollowUpDate = nextFollowUpDate
    )

    @Test
    fun `communication history round-trip keeps the scheduled follow-up date`() {
        val scheduled = history(nextFollowUpDate = 1_700_259_200_000)

        val roundTripped = scheduled.toEntity().toDomain()

        assertEquals(scheduled, roundTripped)
        assertEquals(1_700_259_200_000, roundTripped.nextFollowUpDate)
    }

    @Test
    fun `communication history round-trip keeps an unscheduled follow-up null`() {
        val unscheduled = history(nextFollowUpDate = null)

        val roundTripped = unscheduled.toEntity().toDomain()

        assertEquals(unscheduled, roundTripped)
        assertNull(roundTripped.nextFollowUpDate)
    }
}
