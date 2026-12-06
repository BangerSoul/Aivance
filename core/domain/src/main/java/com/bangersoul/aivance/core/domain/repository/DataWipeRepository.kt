// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.repository

import com.bangersoul.aivance.core.common.result.CoreResult

/** Deletes everything this app stored on the device. */
interface DataWipeRepository {

    /** Clears every table, preference and encrypted secret held by the app. */
    suspend fun wipeAll(): CoreResult<Unit>
}
