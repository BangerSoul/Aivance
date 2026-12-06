// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.crm

import com.bangersoul.aivance.core.common.model.CommunicationHistory
import com.bangersoul.aivance.core.common.result.CoreResult
import com.bangersoul.aivance.core.common.result.DomainError
import com.bangersoul.aivance.core.common.result.RateLimitError
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.common.result.ValidationError
import com.bangersoul.aivance.core.common.result.getOrNull
import com.bangersoul.aivance.core.common.validation.EmailValidator
import com.bangersoul.aivance.core.domain.crm.ContactProvenance
import com.bangersoul.aivance.core.domain.crm.RecruiterContactPolicy
import com.bangersoul.aivance.core.domain.repository.crm.OutreachRepository
import com.bangersoul.aivance.core.domain.usecase.UseCase
import javax.inject.Inject

/** Days until a follow-up is due when the caller expresses no preference. */
private const val OUTREACH_FOLLOW_UP_DAYS = 5

data class RecordOutreachRequest(
    val recruiterId: String,
    val contactEmail: String,
    val type: String,
    val content: String,
    /** False until the user confirms the message really went out. */
    val approved: Boolean,
    val followUpInDays: Int = OUTREACH_FOLLOW_UP_DAYS,
    /** Where the contact came from; bulk-harvested contacts are refused. */
    val contactProvenance: ContactProvenance = ContactProvenance.USER_ENTERED
)

/**
 * Records an outreach message as sent, after the human has approved it.
 *
 * The app never sends mail itself — it holds no mailbox credentials, so the user
 * sends from their own client and confirms. What this use case owns is the
 * bookkeeping that makes the loop trustworthy: nothing is logged as sent without
 * explicit approval, no recruiter is flooded (hard daily cap), and every message
 * carries a follow-up date so the conversation does not go cold.
 */
class RecordOutreachSentUseCase @Inject constructor(
    private val outreachRepository: OutreachRepository
) : UseCase<RecordOutreachRequest, CoreResult<CommunicationHistory>>() {

    override suspend operator fun invoke(input: RecordOutreachRequest): CoreResult<CommunicationHistory> =
        record(input, System.currentTimeMillis())

    /** Same behaviour with an explicit clock, so the window is testable. */
    suspend fun record(input: RecordOutreachRequest, now: Long): CoreResult<CommunicationHistory> {
        if (!input.approved) {
            return Result.Failure(DomainError("Outreach is recorded only after you approve the message."))
        }
        if (input.recruiterId.isBlank()) {
            return Result.Failure(ValidationError("recruiterId", "No recruiter selected."))
        }
        if (input.content.isBlank()) {
            return Result.Failure(ValidationError("content", "The message is empty, so nothing was sent."))
        }
        if (input.content.length > MAX_MESSAGE_LENGTH) {
            return Result.Failure(
                ValidationError("content", "The message is longer than $MAX_MESSAGE_LENGTH characters.")
            )
        }
        if (!EmailValidator.validate(input.contactEmail).isValid) {
            return Result.Failure(ValidationError("email", "The contact e-mail address is not valid."))
        }
        if (!RecruiterContactPolicy.isOutreachAllowed(input.contactProvenance)) {
            return Result.Failure(
                DomainError(
                    RecruiterContactPolicy.refusalReason(input.contactProvenance)
                        ?: "This contact may not be used for outreach."
                )
            )
        }

        val sentInWindow = outreachRepository.countSentSince(now - DAY_MS).getOrNull() ?: 0
        if (sentInWindow >= MAX_MESSAGES_PER_DAY) {
            return Result.Failure(
                RateLimitError(
                    retryAfterSeconds = DAY_MS / 1000,
                    message = "Outreach limit reached: $MAX_MESSAGES_PER_DAY messages in 24 hours."
                )
            )
        }

        val followUpDays = input.followUpInDays.coerceIn(1, MAX_FOLLOW_UP_DAYS)
        val entry = CommunicationHistory(
            recruiterId = input.recruiterId,
            messageType = input.type,
            content = input.content,
            sentDate = now,
            status = STATUS_SENT,
            notes = null,
            nextFollowUpDate = now + followUpDays * DAY_MS
        )

        return when (val saved = outreachRepository.recordCommunication(entry)) {
            is Result.Success -> Result.Success(entry.copy(id = saved.data))
            is Result.Failure -> saved
        }
    }

    companion object {
        const val MAX_MESSAGES_PER_DAY = 10
        const val MAX_MESSAGE_LENGTH = 10_000
        val DEFAULT_FOLLOW_UP_DAYS: Int = OUTREACH_FOLLOW_UP_DAYS
        const val MAX_FOLLOW_UP_DAYS = 30
        const val STATUS_SENT = "SENT"
        private const val DAY_MS = 24L * 60 * 60 * 1000
    }
}
