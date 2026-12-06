// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.data.repository

import com.bangersoul.aivance.core.common.result.Result
import com.bangersoul.aivance.core.database.AivanceDatabase
import com.bangersoul.aivance.core.datastore.PreferencesManager
import com.bangersoul.aivance.core.datastore.SecretsManager
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import io.mockk.coEvery
import io.mockk.coVerify
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertTrue
import org.junit.Test

class DataWipeRepositoryImplTest {

    private val database = mockk<AivanceDatabase>(relaxed = true)
    private val preferences = mockk<PreferencesManager>(relaxed = true)
    private val secrets = mockk<SecretsManager>(relaxed = true)

    @Test
    fun `wipe clears every table, preference and secret`() = runTest {
        val repository = DataWipeRepositoryImpl(database, preferences, secrets)

        val result = repository.wipeAll()

        assertTrue(result is Result.Success)
        verify(exactly = 1) { database.clearAllTables() }
        coVerify(exactly = 1) { preferences.clearAll() }
        coVerify(exactly = 1) { secrets.clearAllSecrets() }
    }

    @Test
    fun `a failed wipe is reported instead of swallowed`() = runTest {
        every { database.clearAllTables() } throws IllegalStateException("database busy")
        val repository = DataWipeRepositoryImpl(database, preferences, secrets)

        val result = repository.wipeAll()

        assertTrue(result is Result.Failure)
        val failure = result as Result.Failure
        assertTrue(failure.error.message.contains("database busy"))
    }
}
