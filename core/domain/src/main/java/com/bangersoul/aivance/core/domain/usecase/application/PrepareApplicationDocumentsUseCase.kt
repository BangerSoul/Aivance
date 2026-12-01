// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.application

import com.bangersoul.aivance.core.common.model.Application
import com.bangersoul.aivance.core.common.model.Resume
import com.bangersoul.aivance.core.common.result.CoreResult
import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.common.result.runCatchingCore
import com.bangersoul.aivance.core.domain.repository.AtsRepository
import com.bangersoul.aivance.core.domain.repository.CoverLetterRepository
import com.bangersoul.aivance.core.domain.repository.ResumeRepository
import com.bangersoul.aivance.core.domain.usecase.ats.AnalyzeJobDescriptionUseCase
import com.bangersoul.aivance.core.domain.usecase.ats.AtsAnalysisRequest
import com.bangersoul.aivance.core.domain.usecase.ats.PerformAtsAnalysisUseCase
import com.bangersoul.aivance.core.domain.usecase.resume.ImproveResumeRequest
import com.bangersoul.aivance.core.domain.usecase.resume.ImproveResumeUseCase
import kotlinx.coroutines.flow.first
import javax.inject.Inject

/**
 * The documents sent with one application: the resume version, the cover
 * letter version and the ATS report it was scored against. Any field can be
 * null when the user applied without that artifact.
 */
data class ApplicationDocuments(
    val resumeVersionId: Long? = null,
    val coverLetterVersionId: Long? = null,
    val atsReportId: Long? = null
) {
    /**
     * Fills the packet onto [application] without overwriting a document that
     * is already linked (for example a resume tailored for this job).
     */
    fun applyTo(application: Application): Application = application.copy(
        resumeVersionId = application.resumeVersionId ?: resumeVersionId,
        coverLetterVersionId = application.coverLetterVersionId ?: coverLetterVersionId,
        atsReportId = application.atsReportId ?: atsReportId
    )
}

/**
 * Resolves which documents belong to an application.
 *
 * [existing] answers "what would we send today?" from artifacts already on
 * file, so saving or submitting an application records the packet instead of
 * leaving the link columns empty.
 *
 * [tailor] creates the packet for one job: a resume version improved against
 * the job description, a cover letter written for the job, and an ATS report
 * scoring the tailored resume against that description.
 */
class PrepareApplicationDocumentsUseCase @Inject constructor(
    private val resumeRepository: ResumeRepository,
    private val coverLetterRepository: CoverLetterRepository,
    private val atsRepository: AtsRepository,
    private val improveResumeUseCase: ImproveResumeUseCase,
    private val analyzeJobDescriptionUseCase: AnalyzeJobDescriptionUseCase,
    private val performAtsAnalysisUseCase: PerformAtsAnalysisUseCase
) {

    /**
     * Best-effort resolution of the documents already on file for [jobId].
     * Never fails: a missing resume, letter or report just leaves that field
     * null so an application can still be recorded.
     */
    suspend fun existing(jobId: Long): ApplicationDocuments {
        val resume = primaryResume() ?: return ApplicationDocuments()
        val versionId = currentVersionId(resume)
        return ApplicationDocuments(
            resumeVersionId = versionId,
            coverLetterVersionId = latestCoverLetterVersionId(jobId),
            atsReportId = versionId?.let { latestAtsReportId(it) }
        )
    }

    /**
     * Builds a packet tailored for [jobId]. Requires an imported resume; the
     * ATS report is skipped (not fatal) when the job description is blank or
     * the analysis fails, because the resume and letter are already useful.
     */
    suspend fun tailor(jobId: Long, jobDescription: String): CoreResult<ApplicationDocuments> =
        runCatchingCore {
            val resume = primaryResume()
                ?: throw Exception("Import a resume before tailoring documents for a job")
            val versionId = currentVersionId(resume)
                ?: throw Exception("The resume has no version to tailor")

            val description = jobDescription.trim()
            val tailored = when (
                val result = improveResumeUseCase(
                    ImproveResumeRequest(
                        resumeId = resume.id,
                        versionId = versionId,
                        jobDescription = description.ifBlank { null }
                    )
                )
            ) {
                is Result.Success -> result.data
                is Result.Failure -> throw Exception(result.error.message)
            }

            val letterId = when (
                val result = coverLetterRepository.generateCoverLetter(
                    resumeId = resume.id,
                    resumeVersionId = tailored.id,
                    jobId = jobId,
                    recruiterId = null,
                    writingStyle = "PROFESSIONAL"
                )
            ) {
                is Result.Success -> result.data
                is Result.Failure -> throw Exception(result.error.message)
            }

            ApplicationDocuments(
                resumeVersionId = tailored.id,
                coverLetterVersionId = latestVersionOfLetter(letterId),
                atsReportId = if (description.isBlank()) {
                    null
                } else {
                    analyze(resume.id, tailored.id, description)
                }
            )
        }

    private suspend fun primaryResume(): Resume? {
        val resumes = (resumeRepository.getResumes().first() as? Result.Success)?.data
        return resumes?.firstOrNull()
    }

    /** The resume's primary version, or its newest version when none is set. */
    private suspend fun currentVersionId(resume: Resume): Long? {
        val versions = (resumeRepository.getVersions(resume.id).first() as? Result.Success)?.data
            ?: return resume.primaryVersionId
        return resume.primaryVersionId?.takeIf { primary -> versions.any { it.id == primary } }
            ?: versions.maxByOrNull { it.lastModified }?.id
    }

    private suspend fun latestCoverLetterVersionId(jobId: Long): Long? {
        val letters = (coverLetterRepository.getCoverLetters().first() as? Result.Success)?.data
            ?: return null
        val letter = letters.filter { it.jobId == jobId }.maxByOrNull { it.dateCreated }
            ?: return null
        return letter.primaryVersionId ?: latestVersionOfLetter(letter.id)
    }

    private suspend fun latestVersionOfLetter(letterId: Long): Long? {
        val versions = (coverLetterRepository.getVersions(letterId).first() as? Result.Success)?.data
            ?: return null
        return versions.maxByOrNull { it.lastModified }?.id
    }

    private suspend fun latestAtsReportId(resumeVersionId: Long): Long? {
        val reports = (atsRepository.getReportsForVersion(resumeVersionId).first() as? Result.Success)?.data
            ?: return null
        return reports.maxByOrNull { it.dateGenerated }?.id
    }

    private suspend fun analyze(resumeId: Long, versionId: Long, description: String): Long? {
        val jobDescriptionId = when (val result = analyzeJobDescriptionUseCase(description)) {
            is Result.Success -> result.data
            is Result.Failure -> return null
        }
        return when (
            val result = performAtsAnalysisUseCase(
                AtsAnalysisRequest(
                    resumeId = resumeId,
                    versionId = versionId,
                    jobDescriptionId = jobDescriptionId
                )
            )
        ) {
            is Result.Success -> result.data.id
            is Result.Failure -> null
        }
    }
}
