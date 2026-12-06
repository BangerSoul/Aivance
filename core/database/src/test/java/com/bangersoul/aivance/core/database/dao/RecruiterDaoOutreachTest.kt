// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.database.dao

import androidx.room.Room
import com.bangersoul.aivance.core.database.AivanceDatabase
import com.bangersoul.aivance.core.database.converter.EncryptedTypeConverters
import com.bangersoul.aivance.core.database.model.CommunicationHistoryEntity
import com.bangersoul.aivance.core.database.model.CompanyEntity
import com.bangersoul.aivance.core.database.model.RecruiterEntity
import com.bangersoul.aivance.core.database.security.EncryptionService
import com.google.common.truth.Truth.assertThat
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

/**
 * Runs the outreach SQL against a real SQLite database rather than a fake, so the
 * pending-message query and the reply update the recruiter screen relies on are
 * proven where they actually execute. Robolectric keeps this in
 * `testDebugUnitTest` instead of needing an emulator.
 */
@RunWith(RobolectricTestRunner::class)
class RecruiterDaoOutreachTest {

    private lateinit var db: AivanceDatabase
    private lateinit var recruiterDao: RecruiterDao
    private lateinit var companyDao: CompanyDao

    @Before
    fun setup() {
        val context = RuntimeEnvironment.getApplication()
        db = Room.inMemoryDatabaseBuilder(context, AivanceDatabase::class.java)
            .allowMainThreadQueries()
            .addTypeConverter(EncryptedTypeConverters(EncryptionService(context)))
            .build()
        recruiterDao = db.recruiterDao()
        companyDao = db.companyDao()
        runTest {
            // recruiters.companyId is a foreign key into companies.
            companyDao.insertCompany(
                CompanyEntity(
                    name = "Acme", domain = null, logoUrl = null, website = null,
                    industry = null, headquarters = null
                )
            )
            recruiterDao.insertRecruiter(recruiter(RECRUITER_ID, "Jane Recruiter"))
        }
    }

    @After
    fun cleanup() = db.close()

    @Test
    fun `only unanswered sends come back as pending`() = runTest {
        val sent = history(id = 0L, status = "SENT", sentDate = 2_000L, followUp = 9_000L)
        val answered = history(id = 0L, status = "RESPONDED", sentDate = 3_000L)
        val draft = history(id = 0L, status = "DRAFT", sentDate = 4_000L)
        listOf(sent, answered, draft).forEach { recruiterDao.insertHistory(it) }

        val pending = recruiterDao.getPendingOutreachForRecruiter(RECRUITER_ID)

        assertThat(pending).hasSize(1)
        assertThat(pending.first().status).isEqualTo("SENT")
        assertThat(pending.first().nextFollowUpDate).isEqualTo(9_000L)
    }

    @Test
    fun `a reply closes every pending follow-up for that recruiter only`() = runTest {
        val older = history(id = 0L, status = "SENT", sentDate = 1_000L, followUp = 5_000L)
        val newer = history(id = 0L, status = "SENT", sentDate = 2_000L, followUp = 6_000L)
        val otherRecruiter = history(
            id = 0L,
            status = "SENT",
            sentDate = 3_000L,
            followUp = 7_000L,
            recruiterId = "rec-other"
        )
        listOf(older, newer).forEach { recruiterDao.insertHistory(it) }
        recruiterDao.insertRecruiter(recruiter("rec-other", "Sam Other"))
        recruiterDao.insertHistory(otherRecruiter)

        val closed = recruiterDao.markOutreachResponded(RECRUITER_ID)

        assertThat(closed).isEqualTo(2)
        assertThat(recruiterDao.getPendingOutreachForRecruiter(RECRUITER_ID)).isEmpty()
        val all = recruiterDao.getHistoryForRecruiter(RECRUITER_ID).first()
        assertThat(all).hasSize(2)
        assertThat(all.map { it.status }).containsExactly("RESPONDED", "RESPONDED")
        assertThat(all.mapNotNull { it.nextFollowUpDate }).isEmpty()
        assertThat(recruiterDao.getPendingOutreachForRecruiter("rec-other")).hasSize(1)
    }

    @Test
    fun `history is newest first so the screen restores the latest state`() = runTest {
        recruiterDao.insertHistory(history(id = 0L, status = "SENT", sentDate = 1_000L, followUp = 5_000L))
        recruiterDao.insertHistory(
            history(id = 0L, status = "RESPONDED", sentDate = 2_000L)
        )

        val newest = recruiterDao.getHistoryForRecruiter(RECRUITER_ID).first().first()

        assertThat(newest.sentDate).isEqualTo(2_000L)
        assertThat(newest.status).isEqualTo("RESPONDED")
    }

    @Test
    fun `the daily cap counts only sends inside the window`() = runTest {
        recruiterDao.insertHistory(history(id = 0L, status = "SENT", sentDate = 1_000L))
        recruiterDao.insertHistory(history(id = 0L, status = "SENT", sentDate = 5_000L))
        recruiterDao.insertHistory(history(id = 0L, status = "RESPONDED", sentDate = 6_000L))

        assertThat(recruiterDao.countSentSince(2_000L)).isEqualTo(1)
        assertThat(recruiterDao.countSentSince(0L)).isEqualTo(2)
    }

    private fun recruiter(id: String, name: String) = RecruiterEntity(
        id = id,
        companyId = 1L,
        name = name,
        title = "Tech Recruiter",
        department = null,
        linkedinUrl = null,
        sourceProvider = "manual"
    )

    private fun history(
        id: Long,
        status: String,
        sentDate: Long,
        followUp: Long? = null,
        recruiterId: String = RECRUITER_ID
    ) = CommunicationHistoryEntity(
        id = id,
        recruiterId = recruiterId,
        messageType = "COLD_EMAIL",
        content = "Hi there",
        sentDate = sentDate,
        status = status,
        notes = null,
        nextFollowUpDate = followUp
    )

    private companion object {
        const val RECRUITER_ID = "rec-1"
    }
}
