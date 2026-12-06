// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.interview

import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SpokenAnswerAnalyzerTest {

    /** Structured, 40+ words, no filler: nothing to improve. */
    private val structuredAnswer = """
        Situation: Our checkout service dropped roughly two percent of orders during peak sales and support was overwhelmed.
        Task: I was responsible for stabilising the payment path before the holiday launch.
        Action: I implemented an idempotent retry queue, redesigned the timeout budget and added load tests that replay peak traffic.
        Result: Failed orders dropped by forty percent, paging went silent and support tickets halved within a week.
    """.trimIndent()

    @Test
    fun `blank answer is empty and asks for an answer`() {
        listOf(null, "", "   ").forEach { input ->
            val score = SpokenAnswerAnalyzer.analyze(input)
            assertTrue(score.isEmpty)
            assertEquals(0, score.wordCount)
            assertEquals(0, score.practiceScore)
            assertEquals(listOf(PracticeTip.EMPTY_ANSWER), score.tips)
        }
    }

    @Test
    fun `complete structured answer scores full marks`() {
        val score = SpokenAnswerAnalyzer.analyze(structuredAnswer)

        assertEquals(100, score.star.starMethodScore)
        assertEquals(100, score.fluencyScore)
        assertEquals(100, score.practiceScore)
        assertEquals(0, score.fillerCount)
        assertTrue(score.tips.isEmpty())
    }

    @Test
    fun `filler phrases are counted and penalised`() {
        val score = SpokenAnswerAnalyzer.analyze(
            "Um, so, uh, I basically rebuilt the pipeline. You know, I mean it worked."
        )

        assertEquals(5, score.fillerCount)
        // 100 - 5 * 8 = 60, minus the 20-point too-short penalty.
        assertEquals(40, score.fluencyScore)
        assertTrue(PracticeTip.TRIM_FILLERS in score.tips)
        assertTrue(PracticeTip.TOO_SHORT in score.tips)
    }

    @Test
    fun `legitimate use of like is not a filler`() {
        val score = SpokenAnswerAnalyzer.analyze("I'd like to own the like button next quarter.")
        assertEquals(0, score.fillerCount)
    }

    @Test
    fun `filler penalty is capped so one habit cannot zero fluency`() {
        val answer = (1..41).joinToString(" ") { "um" } + " shipped"
        val score = SpokenAnswerAnalyzer.analyze(answer)

        assertEquals(41, score.fillerCount)
        assertEquals(42, score.wordCount)
        // 100 - 48 (cap) and no length penalty.
        assertEquals(52, score.fluencyScore)
    }

    @Test
    fun `short answer blends star and fluency`() {
        val score = SpokenAnswerAnalyzer.analyze(
            "Situation: our build was slow.\nTask: I owned CI.\nAction: I cached Gradle.\nResult: builds halved."
        )

        assertEquals(100, score.star.starMethodScore)
        assertEquals(80, score.fluencyScore)
        assertEquals(92, score.practiceScore)
        assertEquals(listOf(PracticeTip.TOO_SHORT), score.tips)
    }

    @Test
    fun `summarize of no scored answers is empty`() {
        val report = SpokenAnswerAnalyzer.summarize(emptyList())
        assertEquals(PracticeReport.EMPTY, report)
        assertFalse(report.hasAnswers)
    }

    @Test
    fun `summarize ignores blank submissions`() {
        val report = SpokenAnswerAnalyzer.summarize(
            listOf(SpokenAnswerAnalyzer.analyze(""), SpokenAnswerAnalyzer.analyze(structuredAnswer))
        )

        assertEquals(1, report.answersCount)
        assertEquals(100, report.averageStarScore)
        assertEquals(100, report.averageFluencyScore)
        assertEquals(100, report.practiceScore)
        assertTrue(report.tips.isEmpty())
    }

    @Test
    fun `summarize reports only gaps that repeat across most answers`() {
        fun score(starResult: Boolean, starAction: Boolean) = SpokenAnswerScore(
            wordCount = 60,
            fillerCount = 0,
            star = STARAnswerScorer.StarScore(
                situation = true,
                task = true,
                action = starAction,
                result = starResult,
                starMethodScore = 50 + (if (starAction) 25 else 0) + (if (starResult) 25 else 0)
            ),
            fluencyScore = 100,
            practiceScore = 70,
            tips = buildList {
                if (!starResult) add(PracticeTip.MISSING_RESULT)
                if (!starAction) add(PracticeTip.MISSING_ACTION)
            }
        )

        val report = SpokenAnswerAnalyzer.summarize(
            listOf(score(starResult = false, starAction = true), score(starResult = false, starAction = true))
        )

        assertTrue(PracticeTip.MISSING_RESULT in report.tips)
        assertFalse(PracticeTip.MISSING_ACTION in report.tips)

        val oneOff = SpokenAnswerAnalyzer.summarize(
            listOf(score(starResult = false, starAction = true), score(starResult = true, starAction = true))
        )
        // A gap in one of two answers is not a pattern.
        assertFalse(PracticeTip.MISSING_RESULT in oneOff.tips)
    }

    @Test
    fun `summarize averages star and fluency into the session score`() {
        val strong = SpokenAnswerAnalyzer.analyze(structuredAnswer)
        val weak = SpokenAnswerAnalyzer.analyze("Um, uh, I mean it was fine.")

        val report = SpokenAnswerAnalyzer.summarize(listOf(strong, weak))

        assertEquals(2, report.answersCount)
        assertEquals(
            (strong.star.starMethodScore + weak.star.starMethodScore) / 2,
            report.averageStarScore
        )
        assertEquals((strong.fluencyScore + weak.fluencyScore) / 2, report.averageFluencyScore)
        // Rounded blend of the two averages: 60% STAR, 40% fluency.
        assertEquals(
            (report.averageStarScore * 0.6 + report.averageFluencyScore * 0.4).roundToInt(),
            report.practiceScore
        )
        assertTrue(report.practiceScore in 0..100)
    }
}
