// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.usecase.interview

import kotlin.math.roundToInt

/**
 * Deterministic spoken-answer analyser for voice interview practice.
 *
 * The app records a spoken answer through the platform recogniser, which yields
 * plain text; there is no audio-level analysis on the device. This analyser is
 * therefore the one scorer that works with no AI provider, no network and no
 * model download, and it is what the practice screen shows immediately after
 * an answer is submitted:
 *
 * - STAR coverage comes from [STARAnswerScorer] (25 points per component).
 * - Fluency is a bounded heuristic over filler words and answer length.
 * - The practice score blends the two (60% STAR, 40% fluency), so a well
 *   structured but rambling answer does not outrank a crisp structured one.
 *
 * Problems are reported as [PracticeTip] codes, not sentences, so the UI can
 * localise them.
 */
data class SpokenAnswerScore(
    val wordCount: Int,
    val fillerCount: Int,
    val star: STARAnswerScorer.StarScore,
    val fluencyScore: Int,
    val practiceScore: Int,
    val tips: List<PracticeTip>
) {
    val isEmpty: Boolean get() = wordCount == 0
}

/** Actionable, localisable advice derived from one or more answers. */
enum class PracticeTip {
    EMPTY_ANSWER,
    MISSING_SITUATION,
    MISSING_TASK,
    MISSING_ACTION,
    MISSING_RESULT,
    TRIM_FILLERS,
    TOO_SHORT,
    TOO_LONG
}

/** Voice-practice summary for a finished session. */
data class PracticeReport(
    val answersCount: Int,
    val averageStarScore: Int,
    val averageFluencyScore: Int,
    val practiceScore: Int,
    val tips: List<PracticeTip>
) {
    val hasAnswers: Boolean get() = answersCount > 0

    companion object {
        val EMPTY = PracticeReport(0, 0, 0, 0, emptyList())
    }
}

object SpokenAnswerAnalyzer {

    /**
     * Filler phrases counted per answer. "Like" is deliberately absent: in a
     * technical answer it is far more often a verb ("I'd like to…", "similar
     * to…") than a filler, and counting it would punish correct speech.
     */
    private val FILLERS = listOf(
        "um", "uh", "erm", "hmm", "you know", "i mean",
        "basically", "actually", "sort of", "kind of"
    )

    /** Below this length an answer rarely shows structure, above it it rambles. */
    private const val TARGET_MIN_WORDS = 40
    private const val TARGET_MAX_WORDS = 400

    /** Each filler occurrence costs 8 points, capped so one habit cannot zero it. */
    private const val FILLER_PENALTY = 8
    private const val MAX_FILLER_PENALTY = 48

    fun analyze(answer: String?): SpokenAnswerScore {
        val text = answer?.trim().orEmpty()
        if (text.isEmpty()) {
            return SpokenAnswerScore(
                wordCount = 0,
                fillerCount = 0,
                star = STARAnswerScorer.score(null),
                fluencyScore = 0,
                practiceScore = 0,
                tips = listOf(PracticeTip.EMPTY_ANSWER)
            )
        }

        val words = text.split(Regex("\\s+")).filter { it.isNotBlank() }
        val fillerCount = countFillers(text)
        val star = STARAnswerScorer.score(text)

        var fluency = 100 - minOf(fillerCount * FILLER_PENALTY, MAX_FILLER_PENALTY)
        if (words.size < TARGET_MIN_WORDS) fluency -= 20
        if (words.size > TARGET_MAX_WORDS) fluency -= 10
        fluency = fluency.coerceIn(0, 100)

        val tips = buildList {
            if (!star.situation) add(PracticeTip.MISSING_SITUATION)
            if (!star.task) add(PracticeTip.MISSING_TASK)
            if (!star.action) add(PracticeTip.MISSING_ACTION)
            if (!star.result) add(PracticeTip.MISSING_RESULT)
            if (fillerCount >= 2) add(PracticeTip.TRIM_FILLERS)
            if (words.size < TARGET_MIN_WORDS) add(PracticeTip.TOO_SHORT)
            if (words.size > TARGET_MAX_WORDS) add(PracticeTip.TOO_LONG)
        }

        return SpokenAnswerScore(
            wordCount = words.size,
            fillerCount = fillerCount,
            star = star,
            fluencyScore = fluency,
            practiceScore = blend(star.starMethodScore, fluency),
            tips = tips
        )
    }

    /**
     * Averages the scored answers of one session. Blank answers are ignored so
     * a stray empty submit cannot drag the readiness numbers down, and the
     * session tips are the gaps that showed up in more than half the answers
     * (a one-off miss is not a pattern; a single answer always is).
     */
    fun summarize(scores: List<SpokenAnswerScore>): PracticeReport {
        val answered = scores.filterNot { it.isEmpty }
        if (answered.isEmpty()) return PracticeReport.EMPTY

        val averageStar = answered.map { it.star.starMethodScore }.average().roundToInt().coerceIn(0, 100)
        val averageFluency = answered.map { it.fluencyScore }.average().roundToInt().coerceIn(0, 100)

        val gaps = listOf(
            PracticeTip.MISSING_SITUATION,
            PracticeTip.MISSING_TASK,
            PracticeTip.MISSING_ACTION,
            PracticeTip.MISSING_RESULT,
            PracticeTip.TRIM_FILLERS,
            PracticeTip.TOO_SHORT,
            PracticeTip.TOO_LONG
        )
        val tips = gaps.filter { tip -> answered.count { tip in it.tips } * 2 > answered.size }

        return PracticeReport(
            answersCount = answered.size,
            averageStarScore = averageStar,
            averageFluencyScore = averageFluency,
            practiceScore = blend(averageStar, averageFluency),
            tips = tips
        )
    }

    private fun blend(starScore: Int, fluencyScore: Int): Int =
        (starScore * 0.6 + fluencyScore * 0.4).roundToInt().coerceIn(0, 100)

    private fun countFillers(text: String): Int = FILLERS.sumOf { phrase ->
        Regex("\\b" + Regex.escape(phrase) + "\\b", RegexOption.IGNORE_CASE)
            .findAll(text)
            .count()
    }
}
