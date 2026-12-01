// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.telemetry

import com.bangersoul.aivance.core.domain.telemetry.CrashSink
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
abstract class CrashSinkModule {

    @Binds
    @IntoSet
    @Singleton
    abstract fun bindFirebaseCrashSink(sink: FirebaseCrashSink): CrashSink
}
