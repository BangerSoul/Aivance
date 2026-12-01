// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.feature.profile.domain

data class RoadmapStep(
    val id: Long,
    val title: String,
    val description: String,
    val order: Int,
    val isCompleted: Boolean
)
