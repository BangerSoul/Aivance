// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.crm

import com.bangersoul.aivance.core.common.model.CommunicationHistory
import com.bangersoul.aivance.core.common.result.CoreResult
import com.bangersoul.aivance.core.common.result.DomainError
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.common.result.ValidationError
import com.bangersoul.aivance.core.domain.repository.crm.OutreachRepository
import com.bangersoul.aivance.core.domain.usecase.UseCase
import javax.inject.Inject

data class RecordOutreachReplyRequest(
    val recruiterId: String,
    /** What the recruiter wrote back; blank is allowed for a bare "they replied". */
    val content: String = ""
)

/**
 * Records that a recruiter answered an outreach.
 *
 * A reply is the one event that must close the loop: every message still marked
 * sent to that recruiter becomes [STATUS_RESPONDED] and loses its follow-up date,
 * so nothing nags the user to chase someone who already answered. The reply
 * itself is stored as an inbound history entry, which also keeps it out of the
 * outbound daily cap.
 */
class RecordOutreachReplyUseCase @Inject constructor(
    private val outreachRepository: OutreachRepository
) : UseCase<RecordOutreachReplyRequest, CoreResult<CommunicationHistory>>() {

    override suspend operator fun invoke(
        input: RecordOutreachReplyRequest
    ): CoreResult<CommunicationHistory> = record(input, System.currentTimeMillis())

    /** Same behaviour with an explicit clock, so the entry time is testable. */
    suspend fun record(
        input: RecordOutreachReplyRequest,
        now: Long
    ): CoreResult<CommunicationHistory> {
        if (input.recruiterId.isBlank()) {
            return Result.Failure(ValidationError("recruiterId", "No recruiter selected."))
        }
        if (input.content.length > MAX_REPLY_LENGTH) {
            return Result.Failure(
                ValidationError("content", "The reply is longer than $MAX_REPLY_LENGTH characters.")
            )
        }

        val pending = when (val found = outreachRepository.getPendingOutreach(input.recruiterId)) {
            is Result.Success -> found.data
            is Result.Failure -> return found
        }
        if (pending.isEmpty()) {
            return Result.Failure(
                DomainError("There is no sent outreach waiting for a reply from this recruiter.")
            )
        }

        when (val closed = outreachRepository.closePendingOutreach(input.recruiterId)) {
            is Result.Success -> Unit
            is Result.Failure -> return closed
        }

        val entry = CommunicationHistory(
            recruiterId = input.recruiterId,
            messageType = MESSAGE_TYPE_REPLY,
            content = input.content.trim().ifBlank { DEFAULT_REPLY_NOTE },
            sentDate = now,
            status = STATUS_RESPONDED,
            notes = null,
            nextFollowUpDate = null
        )

        return when (val saved = outreachRepository.recordCommunication(entry)) {
            is Result.Success -> Result.Success(entry.copy(id = saved.data))
            is Result.Failure -> saved
        }
    }

    companion object {
        const val MAX_REPLY_LENGTH = 10_000
        const val STATUS_RESPONDED = "RESPONDED"
        const val MESSAGE_TYPE_REPLY = "REPLY"
        const val DEFAULT_REPLY_NOTE = "Recruiter replied."
    }
}
