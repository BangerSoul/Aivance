// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.crm

import com.bangersoul.aivance.core.common.model.CommunicationHistory
import com.bangersoul.aivance.core.common.model.OutreachDraft
import com.bangersoul.aivance.core.common.result.CoreResult
import com.bangersoul.aivance.core.common.result.DomainError
import com.bangersoul.aivance.core.common.result.RateLimitError
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.domain.crm.ContactProvenance
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RecordOutreachSentUseCaseTest {

    private class FakeOutreachRepository(
        val stored: MutableList<CommunicationHistory> = mutableListOf()
    ) : com.bangersoul.aivance.core.domain.repository.crm.OutreachRepository {
        override fun getDraftsForRecruiter(recruiterId: String): Flow<CoreResult<List<OutreachDraft>>> =
            flowOf(Result.Success(emptyList()))

        override suspend fun generateDraft(
            resumeId: Long,
            versionId: Long,
            recruiterId: String,
            jobId: String,
            type: String
        ): CoreResult<OutreachDraft> = Result.Success(
            OutreachDraft(recruiterId = recruiterId, jobId = jobId, type = type, content = "")
        )

        override suspend fun saveDraft(draft: OutreachDraft): CoreResult<Long> = Result.Success(1L)

        override fun getHistoryForRecruiter(
            recruiterId: String
        ): Flow<CoreResult<List<CommunicationHistory>>> = flowOf(Result.Success(stored.toList()))

        override suspend fun recordCommunication(entry: CommunicationHistory): CoreResult<Long> {
            stored += entry
            return Result.Success(stored.size.toLong())
        }

        override suspend fun countSentSince(since: Long): CoreResult<Int> =
            Result.Success(stored.count { it.sentDate >= since && it.status == "SENT" })

        override suspend fun getPendingOutreach(
            recruiterId: String
        ): CoreResult<List<CommunicationHistory>> = Result.Success(
            stored.filter { it.recruiterId == recruiterId && it.status == "SENT" }
        )

        override suspend fun closePendingOutreach(recruiterId: String): CoreResult<Int> {
            val pending = stored.filter { it.recruiterId == recruiterId && it.status == "SENT" }
            pending.forEach { entry ->
                stored[stored.indexOf(entry)] = entry.copy(
                    status = RecordOutreachReplyUseCase.STATUS_RESPONDED,
                    nextFollowUpDate = null
                )
            }
            return Result.Success(pending.size)
        }
    }

    private val now = 1_700_000_000_000L
    private val day = 24L * 60 * 60 * 1000

    private fun request(
        approved: Boolean = true,
        email: String = "hr@acme.com",
        content: String = "Hi, I applied for the Android role — happy to share details.",
        followUpInDays: Int = RecordOutreachSentUseCase.DEFAULT_FOLLOW_UP_DAYS,
        contactProvenance: ContactProvenance = ContactProvenance.USER_ENTERED
    ) = RecordOutreachRequest(
        recruiterId = "rec_1",
        contactEmail = email,
        type = "EMAIL",
        content = content,
        approved = approved,
        followUpInDays = followUpInDays,
        contactProvenance = contactProvenance
    )

    @Test
    fun `refuses to record outreach the user has not approved`() = runTest {
        val repo = FakeOutreachRepository()
        val result = RecordOutreachSentUseCase(repo).record(request(approved = false), now)

        assertTrue(result is Result.Failure)
        assertEquals(0, repo.stored.size)
    }

    @Test
    fun `records an approved message as sent with a follow-up date`() = runTest {
        val repo = FakeOutreachRepository()
        val result = RecordOutreachSentUseCase(repo).record(request(), now)

        val saved = (result as Result.Success).data
        assertEquals(1, repo.stored.size)
        assertEquals("SENT", saved.status)
        assertEquals(now, saved.sentDate)
        assertEquals(now + 5 * day, saved.nextFollowUpDate)
        assertNull(saved.notes)
        assertEquals("rec_1", saved.recruiterId)
    }

    @Test
    fun `rejects an invalid contact address`() = runTest {
        val repo = FakeOutreachRepository()
        val result = RecordOutreachSentUseCase(repo).record(request(email = "not-an-email"), now)

        assertTrue(result is Result.Failure)
        assertEquals(0, repo.stored.size)
    }

    @Test
    fun `rejects an empty message instead of logging a phantom send`() = runTest {
        val repo = FakeOutreachRepository()
        val result = RecordOutreachSentUseCase(repo).record(request(content = "   "), now)

        assertTrue(result is Result.Failure)
        assertEquals(0, repo.stored.size)
    }

    @Test
    fun `stops at the daily cap so no recruiter gets flooded`() = runTest {
        val repo = FakeOutreachRepository()
        repeat(RecordOutreachSentUseCase.MAX_MESSAGES_PER_DAY) { index ->
            repo.stored += CommunicationHistory(
                recruiterId = "rec_$index",
                messageType = "EMAIL",
                content = "hello",
                sentDate = now - index * 1000L,
                status = "SENT",
                notes = null,
                nextFollowUpDate = null
            )
        }

        val result = RecordOutreachSentUseCase(repo).record(request(), now)

        assertTrue(result is Result.Failure)
        assertTrue((result as Result.Failure).error is RateLimitError)
        assertEquals(RecordOutreachSentUseCase.MAX_MESSAGES_PER_DAY, repo.stored.size)
    }

    @Test
    fun `clamps a nonsense follow-up window into the allowed range`() = runTest {
        val immediate = FakeOutreachRepository()
        val immediateSaved = (RecordOutreachSentUseCase(immediate)
            .record(request(followUpInDays = 0), now) as Result.Success).data
        assertEquals(now + day, immediateSaved.nextFollowUpDate)

        val distant = FakeOutreachRepository()
        val distantSaved = (RecordOutreachSentUseCase(distant)
            .record(request(followUpInDays = 999), now) as Result.Success).data
        assertEquals(now + RecordOutreachSentUseCase.MAX_FOLLOW_UP_DAYS * day, distantSaved.nextFollowUpDate)
    }

    @Test
    fun `refuses outreach to a bulk-scraped contact and stores nothing`() = runTest {
        val repo = FakeOutreachRepository()
        val result = RecordOutreachSentUseCase(repo)
            .record(request(contactProvenance = ContactProvenance.BULK_SCRAPED), now)

        assertTrue(result is Result.Failure)
        assertTrue((result as Result.Failure).error is DomainError)
        assertTrue(repo.stored.isEmpty())
    }

    @Test
    fun `allows outreach to a contact from the company careers page`() = runTest {
        val repo = FakeOutreachRepository()
        val result = RecordOutreachSentUseCase(repo)
            .record(request(contactProvenance = ContactProvenance.COMPANY_CAREERS_PAGE), now)

        assertTrue(result is Result.Success)
        assertEquals(1, repo.stored.size)
    }
}
