// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.application

import com.bangersoul.aivance.core.common.model.AtsReport
import com.bangersoul.aivance.core.common.model.CoverLetter
import com.bangersoul.aivance.core.common.model.CoverLetterVersion
import com.bangersoul.aivance.core.common.model.Resume
import com.bangersoul.aivance.core.common.model.ResumeVersion
import com.bangersoul.aivance.core.common.result.DomainError
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.domain.repository.AtsRepository
import com.bangersoul.aivance.core.domain.repository.CoverLetterRepository
import com.bangersoul.aivance.core.domain.repository.ResumeRepository
import com.bangersoul.aivance.core.domain.usecase.ats.AnalyzeJobDescriptionUseCase
import com.bangersoul.aivance.core.domain.usecase.ats.AtsAnalysisRequest
import com.bangersoul.aivance.core.domain.usecase.ats.PerformAtsAnalysisUseCase
import com.bangersoul.aivance.core.domain.usecase.resume.ImproveResumeRequest
import com.bangersoul.aivance.core.domain.usecase.resume.ImproveResumeUseCase
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class PrepareApplicationDocumentsUseCaseTest {

    private lateinit var resumeRepository: ResumeRepository
    private lateinit var coverLetterRepository: CoverLetterRepository
    private lateinit var atsRepository: AtsRepository
    private lateinit var improveResumeUseCase: ImproveResumeUseCase
    private lateinit var analyzeJobDescriptionUseCase: AnalyzeJobDescriptionUseCase
    private lateinit var performAtsAnalysisUseCase: PerformAtsAnalysisUseCase
    private lateinit var useCase: PrepareApplicationDocumentsUseCase

    private val resume = Resume(id = 1L, name = "CV", primaryVersionId = 10L)

    @Before
    fun setUp() {
        resumeRepository = mockk()
        coverLetterRepository = mockk()
        atsRepository = mockk()
        improveResumeUseCase = mockk()
        analyzeJobDescriptionUseCase = mockk()
        performAtsAnalysisUseCase = mockk()
        useCase = PrepareApplicationDocumentsUseCase(
            resumeRepository,
            coverLetterRepository,
            atsRepository,
            improveResumeUseCase,
            analyzeJobDescriptionUseCase,
            performAtsAnalysisUseCase
        )
    }

    @Test
    fun `existing resolves the primary version, the letter for the job and its newest report`() = runTest {
        every { resumeRepository.getResumes() } returns flowOf(Result.Success(listOf(resume)))
        every { resumeRepository.getVersions(1L) } returns flowOf(
            Result.Success(
                listOf(
                    ResumeVersion(id = 10L, resumeId = 1L, versionName = "v1"),
                    ResumeVersion(id = 11L, resumeId = 1L, versionName = "v2")
                )
            )
        )
        every { coverLetterRepository.getCoverLetters() } returns flowOf(
            Result.Success(
                listOf(
                    CoverLetter(
                        id = 5L,
                        resumeVersionId = 10L,
                        jobId = 7L,
                        recruiterId = null,
                        company = "Acme",
                        role = "Engineer",
                        primaryVersionId = 50L,
                        dateCreated = 1_000L
                    ),
                    CoverLetter(
                        id = 6L,
                        resumeVersionId = 10L,
                        jobId = 8L,
                        recruiterId = null,
                        company = "Other",
                        role = "Engineer",
                        primaryVersionId = 60L,
                        dateCreated = 2_000L
                    )
                )
            )
        )
        every { atsRepository.getReportsForVersion(10L) } returns flowOf(
            Result.Success(
                listOf(
                    AtsReport(id = 70L, resumeVersionId = 10L, jobDescriptionId = 1L, overallScore = 60, matchPercentage = 60, dateGenerated = 1_000L),
                    AtsReport(id = 71L, resumeVersionId = 10L, jobDescriptionId = 2L, overallScore = 78, matchPercentage = 78, dateGenerated = 2_000L)
                )
            )
        )

        val documents = useCase.existing(jobId = 7L)

        assertEquals(10L, documents.resumeVersionId)
        assertEquals(50L, documents.coverLetterVersionId)
        assertEquals(71L, documents.atsReportId)
        verify(exactly = 0) { coverLetterRepository.getVersions(any()) }
    }

    @Test
    fun `existing returns an empty packet when there is no resume`() = runTest {
        every { resumeRepository.getResumes() } returns flowOf(Result.Success(emptyList()))

        val documents = useCase.existing(jobId = 7L)

        assertNull(documents.resumeVersionId)
        assertNull(documents.coverLetterVersionId)
        assertNull(documents.atsReportId)
    }

    @Test
    fun `existing falls back to the newest version when no primary is set`() = runTest {
        val noPrimary = resume.copy(primaryVersionId = null)
        every { resumeRepository.getResumes() } returns flowOf(Result.Success(listOf(noPrimary)))
        every { resumeRepository.getVersions(1L) } returns flowOf(
            Result.Success(
                listOf(
                    ResumeVersion(id = 10L, resumeId = 1L, versionName = "old", lastModified = 1_000L),
                    ResumeVersion(id = 11L, resumeId = 1L, versionName = "new", lastModified = 2_000L)
                )
            )
        )
        every { coverLetterRepository.getCoverLetters() } returns flowOf(Result.Success(emptyList()))
        every { atsRepository.getReportsForVersion(11L) } returns flowOf(Result.Success(emptyList()))

        val documents = useCase.existing(jobId = 7L)

        assertEquals(11L, documents.resumeVersionId)
    }

    @Test
    fun `existing survives a failing letter lookup`() = runTest {
        every { resumeRepository.getResumes() } returns flowOf(Result.Success(listOf(resume)))
        every { resumeRepository.getVersions(1L) } returns flowOf(
            Result.Success(listOf(ResumeVersion(id = 10L, resumeId = 1L, versionName = "v1")))
        )
        every { coverLetterRepository.getCoverLetters() } returns flowOf(Result.Failure(DomainError("boom")))
        every { atsRepository.getReportsForVersion(10L) } returns flowOf(Result.Success(emptyList()))

        val documents = useCase.existing(jobId = 7L)

        assertEquals(10L, documents.resumeVersionId)
        assertNull(documents.coverLetterVersionId)
        assertNull(documents.atsReportId)
    }

    @Test
    fun `tailor builds a resume version, a letter and an ats report`() = runTest {
        every { resumeRepository.getResumes() } returns flowOf(Result.Success(listOf(resume)))
        every { resumeRepository.getVersions(1L) } returns flowOf(
            Result.Success(listOf(ResumeVersion(id = 10L, resumeId = 1L, versionName = "v1")))
        )
        coEvery { improveResumeUseCase(any()) } returns Result.Success(
            ResumeVersion(id = 99L, resumeId = 1L, versionName = "v1 (Improved)")
        )
        coEvery { coverLetterRepository.generateCoverLetter(1L, 99L, 7L, null, "PROFESSIONAL") } returns Result.Success(5L)
        every { coverLetterRepository.getVersions(5L) } returns flowOf(
            Result.Success(listOf(CoverLetterVersion(id = 50L, coverLetterId = 5L, versionName = "v1")))
        )
        coEvery { analyzeJobDescriptionUseCase("Kotlin engineer") } returns Result.Success(3L)
        coEvery { performAtsAnalysisUseCase(AtsAnalysisRequest(1L, 99L, 3L)) } returns Result.Success(
            AtsReport(id = 77L, resumeVersionId = 99L, jobDescriptionId = 3L, overallScore = 81, matchPercentage = 81)
        )

        val result = useCase.tailor(jobId = 7L, jobDescription = "Kotlin engineer")

        assertTrue(result is Result.Success)
        val documents = (result as Result.Success).data
        assertEquals(99L, documents.resumeVersionId)
        assertEquals(50L, documents.coverLetterVersionId)
        assertEquals(77L, documents.atsReportId)
        coVerify { improveResumeUseCase(ImproveResumeRequest(resumeId = 1L, versionId = 10L, jobDescription = "Kotlin engineer")) }
    }

    @Test
    fun `tailor skips the ats scan for a blank description`() = runTest {
        every { resumeRepository.getResumes() } returns flowOf(Result.Success(listOf(resume)))
        every { resumeRepository.getVersions(1L) } returns flowOf(
            Result.Success(listOf(ResumeVersion(id = 10L, resumeId = 1L, versionName = "v1")))
        )
        coEvery { improveResumeUseCase(any()) } returns Result.Success(
            ResumeVersion(id = 99L, resumeId = 1L, versionName = "v1 (Improved)")
        )
        coEvery { coverLetterRepository.generateCoverLetter(any(), any(), any(), any(), any()) } returns Result.Success(5L)
        every { coverLetterRepository.getVersions(5L) } returns flowOf(
            Result.Success(listOf(CoverLetterVersion(id = 50L, coverLetterId = 5L, versionName = "v1")))
        )

        val result = useCase.tailor(jobId = 7L, jobDescription = "   ")

        assertTrue(result is Result.Success)
        assertNull((result as Result.Success).data.atsReportId)
        coVerify(exactly = 0) { analyzeJobDescriptionUseCase(any()) }
    }

    @Test
    fun `tailor fails without a resume`() = runTest {
        every { resumeRepository.getResumes() } returns flowOf(Result.Success(emptyList()))

        val result = useCase.tailor(jobId = 7L, jobDescription = "Kotlin engineer")

        assertTrue(result is Result.Failure)
    }
    @Test
    fun `applyTo fills only the missing document links`() = runTest {
        val application = com.bangersoul.aivance.core.common.model.Application(
            jobId = 7L,
            resumeVersionId = 42L
        )
        val documents = ApplicationDocuments(
            resumeVersionId = 99L,
            coverLetterVersionId = 50L,
            atsReportId = 77L
        )

        val linked = documents.applyTo(application)

        assertEquals(42L, linked.resumeVersionId)
        assertEquals(50L, linked.coverLetterVersionId)
        assertEquals(77L, linked.atsReportId)
    }
}
