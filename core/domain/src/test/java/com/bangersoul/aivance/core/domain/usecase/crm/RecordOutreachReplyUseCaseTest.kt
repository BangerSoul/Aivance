// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.crm

import com.bangersoul.aivance.core.common.model.CommunicationHistory
import com.bangersoul.aivance.core.common.model.OutreachDraft
import com.bangersoul.aivance.core.common.result.CoreResult
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.domain.repository.crm.OutreachRepository
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RecordOutreachReplyUseCaseTest {

    private class FakeOutreachRepository(
        val stored: MutableList<CommunicationHistory> = mutableListOf()
    ) : OutreachRepository {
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
            var closed = 0
            stored.replaceAll { entry ->
                if (entry.recruiterId == recruiterId && entry.status == "SENT") {
                    closed++
                    entry.copy(
                        status = RecordOutreachReplyUseCase.STATUS_RESPONDED,
                        nextFollowUpDate = null
                    )
                } else {
                    entry
                }
            }
            return Result.Success(closed)
        }
    }

    private fun sent(
        id: Long = 1L,
        recruiterId: String = "rec_1",
        followUp: Long? = 2_000L
    ) = CommunicationHistory(
        id = id,
        recruiterId = recruiterId,
        messageType = "COLD_EMAIL",
        content = "Hi, I applied.",
        sentDate = 1_000L,
        status = "SENT",
        nextFollowUpDate = followUp
    )

    @Test
    fun `a reply closes every pending follow-up and is stored as inbound`() = runTest {
        val repository = FakeOutreachRepository(
            mutableListOf(sent(id = 1L), sent(id = 2L, followUp = 3_000L))
        )

        val result = RecordOutreachReplyUseCase(repository).record(
            RecordOutreachReplyRequest("rec_1", "Please share your CV."),
            now = 5_000L
        )

        assertTrue(result is Result.Success)
        val reply = (result as Result.Success).data
        assertEquals("rec_1", reply.recruiterId)
        assertEquals(RecordOutreachReplyUseCase.MESSAGE_TYPE_REPLY, reply.messageType)
        assertEquals(RecordOutreachReplyUseCase.STATUS_RESPONDED, reply.status)
        assertEquals("Please share your CV.", reply.content)
        assertEquals(5_000L, reply.sentDate)
        assertNull(reply.nextFollowUpDate)
        assertEquals(3, repository.stored.size)
        assertTrue(
            "no outbound message may stay pending after a reply",
            repository.stored.filter { it.status == "SENT" }.isEmpty()
        )
        assertTrue(
            "no follow-up may survive a reply",
            repository.stored.none { it.nextFollowUpDate != null }
        )
    }

    @Test
    fun `a blank reply is stored with a readable placeholder`() = runTest {
        val repository = FakeOutreachRepository(mutableListOf(sent()))

        val result = RecordOutreachReplyUseCase(repository).record(
            RecordOutreachReplyRequest("rec_1", "   "),
            now = 5_000L
        )

        assertEquals(
            RecordOutreachReplyUseCase.DEFAULT_REPLY_NOTE,
            (result as Result.Success).data.content
        )
    }

    @Test
    fun `a reply with nothing pending is refused and stores nothing`() = runTest {
        val repository = FakeOutreachRepository(mutableListOf(sent(recruiterId = "someone_else")))

        val result = RecordOutreachReplyUseCase(repository).record(
            RecordOutreachReplyRequest("rec_1", "Thanks!"),
            now = 5_000L
        )

        assertTrue(result is Result.Failure)
        assertEquals(1, repository.stored.size)
        assertEquals(2_000L, repository.stored.first().nextFollowUpDate)
    }

    @Test
    fun `a reply with no recruiter is refused`() = runTest {
        val repository = FakeOutreachRepository(mutableListOf(sent()))

        val result = RecordOutreachReplyUseCase(repository).record(
            RecordOutreachReplyRequest("", "Thanks!"),
            now = 5_000L
        )

        assertTrue(result is Result.Failure)
        assertEquals(1, repository.stored.size)
    }

    @Test
    fun `an oversized reply is refused before anything is written`() = runTest {
        val repository = FakeOutreachRepository(mutableListOf(sent()))

        val result = RecordOutreachReplyUseCase(repository).record(
            RecordOutreachReplyRequest("rec_1", "x".repeat(RecordOutreachReplyUseCase.MAX_REPLY_LENGTH + 1)),
            now = 5_000L
        )

        assertTrue(result is Result.Failure)
        assertEquals("SENT", repository.stored.first().status)
    }
}
