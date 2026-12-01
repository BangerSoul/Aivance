// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.repository.crm

import com.bangersoul.aivance.core.common.model.CommunicationHistory
import com.bangersoul.aivance.core.common.model.OutreachDraft
import com.bangersoul.aivance.core.common.result.CoreResult
import kotlinx.coroutines.flow.Flow

interface OutreachRepository {
    fun getDraftsForRecruiter(recruiterId: String): Flow<CoreResult<List<OutreachDraft>>>
    suspend fun generateDraft(
        resumeId: Long,
        versionId: Long,
        recruiterId: String,
        jobId: String,
        type: String
    ): CoreResult<OutreachDraft>
    suspend fun saveDraft(draft: OutreachDraft): CoreResult<Long>

    /** Sent (and later replied) messages for one recruiter, newest first. */
    fun getHistoryForRecruiter(recruiterId: String): Flow<CoreResult<List<CommunicationHistory>>>

    /** Persists one sent message and returns its row id. */
    suspend fun recordCommunication(entry: CommunicationHistory): CoreResult<Long>

    /** Number of messages recorded as sent since [since] (epoch millis). */
    suspend fun countSentSince(since: Long): CoreResult<Int>

    /** Sent messages still waiting for a reply from one recruiter, newest first. */
    suspend fun getPendingOutreach(recruiterId: String): CoreResult<List<CommunicationHistory>>

    /**
     * Marks every sent message to [recruiterId] as replied and clears its
     * follow-up date. Returns the number of messages closed.
     */
    suspend fun closePendingOutreach(recruiterId: String): CoreResult<Int>
}
