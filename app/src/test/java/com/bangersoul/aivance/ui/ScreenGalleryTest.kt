// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.ui

import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Looper
import android.view.View
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import com.bangersoul.aivance.core.common.model.AnalyticsSnapshot
import com.bangersoul.aivance.core.common.model.Application
import com.bangersoul.aivance.core.common.model.CareerIntelligence
import com.bangersoul.aivance.core.common.model.HealthDimension
import com.bangersoul.aivance.core.common.model.PredictiveMetrics
import com.bangersoul.aivance.core.common.model.CareerState
import com.bangersoul.aivance.core.common.model.ApplicationStage
import com.bangersoul.aivance.core.common.model.JobListing
import com.bangersoul.aivance.core.common.model.Recruiter
import com.bangersoul.aivance.core.common.model.Resume
import com.bangersoul.aivance.core.common.model.UserProfile
import com.bangersoul.aivance.core.designsystem.theme.AivanceTheme
import com.bangersoul.aivance.core.domain.repository.CloudSyncConfig
import com.bangersoul.aivance.feature.analytics.AnalyticsScreen
import com.bangersoul.aivance.feature.analytics.AnalyticsUiState
import com.bangersoul.aivance.feature.analytics.AnalyticsViewModel
import com.bangersoul.aivance.feature.assistant.AssistantChatMessage
import com.bangersoul.aivance.feature.assistant.AssistantScreen
import com.bangersoul.aivance.feature.assistant.AssistantUiState
import com.bangersoul.aivance.feature.assistant.AssistantViewModel
import com.bangersoul.aivance.feature.dashboard.DashboardScreen
import com.bangersoul.aivance.feature.dashboard.DashboardUiState
import com.bangersoul.aivance.feature.dashboard.DashboardViewModel
import com.bangersoul.aivance.feature.interview.InterviewUiState
import com.bangersoul.aivance.feature.interview.InterviewViewModel
import com.bangersoul.aivance.feature.interview.LearningHubUiState
import com.bangersoul.aivance.feature.interview.LearningHubViewModel
import com.bangersoul.aivance.feature.interview.QuestionBankUiState
import com.bangersoul.aivance.feature.interview.QuestionBankViewModel
import com.bangersoul.aivance.feature.interview.ui.PrepStudioScreen
import com.bangersoul.aivance.feature.jobs.CompanyDetailScreen
import com.bangersoul.aivance.feature.jobs.CompanyDetailUiState
import com.bangersoul.aivance.feature.jobs.CompanyDetailViewModel
import com.bangersoul.aivance.feature.jobs.JobDetailsScreen
import com.bangersoul.aivance.feature.jobs.JobDetailsUiState
import com.bangersoul.aivance.feature.jobs.JobDetailsViewModel
import com.bangersoul.aivance.feature.jobs.JobsScreen
import com.bangersoul.aivance.feature.jobs.JobsUiState
import com.bangersoul.aivance.feature.jobs.JobsViewModel
import com.bangersoul.aivance.feature.jobs.SavedJobsScreen
import com.bangersoul.aivance.feature.jobs.SavedJobsUiState
import com.bangersoul.aivance.feature.jobs.SavedJobsViewModel
import com.bangersoul.aivance.feature.profile.AppearanceScreen
import com.bangersoul.aivance.feature.profile.AppearanceUiState
import com.bangersoul.aivance.feature.profile.AppearanceViewModel
import com.bangersoul.aivance.feature.profile.AuthScreen
import com.bangersoul.aivance.feature.profile.AuthUiState
import com.bangersoul.aivance.feature.profile.AuthViewModel
import com.bangersoul.aivance.feature.profile.IdentityHubScreen
import com.bangersoul.aivance.feature.profile.IdentityHubUiState
import com.bangersoul.aivance.feature.profile.IdentityHubViewModel
import com.bangersoul.aivance.feature.profile.OnboardingScreen
import com.bangersoul.aivance.feature.profile.OnboardingUiState
import com.bangersoul.aivance.feature.profile.OnboardingViewModel
import com.bangersoul.aivance.feature.profile.PrivacyCenterScreen
import com.bangersoul.aivance.feature.profile.PrivacyUiState
import com.bangersoul.aivance.feature.profile.PrivacyViewModel
import com.bangersoul.aivance.feature.profile.SplashScreen
import com.bangersoul.aivance.sdk.core.ProviderMetadata
import com.bangersoul.aivance.sdk.core.ProviderType
import com.bangersoul.aivance.feature.recruiter.RecruiterDashboardScreen
import com.bangersoul.aivance.feature.recruiter.RecruiterUiState
import com.bangersoul.aivance.feature.recruiter.RecruiterViewModel
import com.bangersoul.aivance.feature.resume.IntelligenceHubScreen
import com.bangersoul.aivance.feature.resume.IntelligenceHubUiState
import com.bangersoul.aivance.feature.resume.IntelligenceHubViewModel
import com.bangersoul.aivance.feature.tracker.PipelineMetrics
import com.bangersoul.aivance.feature.tracker.TrackerScreen
import com.bangersoul.aivance.feature.tracker.TrackerUiState
import com.bangersoul.aivance.feature.tracker.TrackerViewModel
import io.mockk.every
import io.mockk.mockk
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.io.FileOutputStream

/**
 * Renders the app's real screen composables on the JVM (Robolectric + Compose UI
 * test with native graphics) and writes one PNG per screen to docs/screenshots.
 *
 * This exists because the build host has no KVM, so the APK cannot be booted in an
 * emulator here. Each screenshot is the production composable driven by a mocked
 * ViewModel holding the state the app shows with real data — the shipped UI code
 * lays out and paints the pixels; nothing is redrawn by hand. The data below is
 * demo content for the gallery only; it never ships in the app.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], application = android.app.Application::class, qualifiers = "w411dp-h891dp-xhdpi")
class ScreenGalleryTest {

    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    private val outDir: File by lazy { File("../docs/screenshots").apply { mkdirs() } }

    private fun shot(name: String, content: @Composable () -> Unit) {
        // Screens carry looping decorations (orb pulse, shimmer); drive the clock
        // by hand so one frame is committed instead of waiting for idle forever.
        compose.mainClock.autoAdvance = false
        compose.setContent {
            AivanceTheme(darkTheme = true, dynamicColor = false) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    content()
                }
            }
        }
        compose.waitForIdle()
        compose.mainClock.advanceTimeBy(600)
        shadowOf(Looper.getMainLooper()).idle()

        val view = compose.activity.window.decorView
        val metrics = compose.activity.resources.displayMetrics
        val width = if (view.width > 0) view.width else metrics.widthPixels
        val height = if (view.height > 0) view.height else metrics.heightPixels
        if (view.width == 0) {
            view.measure(
                View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY)
            )
            view.layout(0, 0, width, height)
        }
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        view.draw(Canvas(bitmap))
        FileOutputStream(File(outDir, "$name.png")).use {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)
        }
    }

    private fun <T> stateOf(value: T): StateFlow<T> = MutableStateFlow(value)

    private fun demoProvider(id: String, name: String, description: String, isLocal: Boolean = false) =
        ProviderMetadata(
            id = id,
            name = name,
            type = ProviderType.AI,
            version = "1.0.0",
            description = description,
            author = name,
            isLocal = isLocal
        )

    // ---- demo content -------------------------------------------------------

    private val swiggy = JobListing(
        id = "job-1",
        title = "Senior Android Engineer",
        company = "Swiggy",
        location = "Bengaluru, India",
        salaryMin = 3_500_000.0,
        salaryMax = 5_000_000.0,
        currency = "INR",
        salaryRange = "₹35–50 LPA",
        description = "Own the consumer app's checkout surface. Kotlin, Compose, coroutines, Hilt.",
        url = "https://careers.swiggy.com/jobs/12345",
        sourceProvider = "linkedin",
        matchScore = 92
    )

    private val razorpay = JobListing(
        id = "job-2",
        title = "Android Engineer II",
        company = "Razorpay",
        location = "Remote, India",
        salaryMin = 2_800_000.0,
        salaryMax = 4_200_000.0,
        currency = "INR",
        salaryRange = "₹28–42 LPA",
        description = "Build payment flows used by millions. Kotlin, Compose, Hilt, coroutines.",
        url = "https://razorpay.com/jobs/ae-2",
        sourceProvider = "naukri",
        matchScore = 87
    )

    private val zerodha = JobListing(
        id = "job-3",
        title = "Staff Mobile Engineer",
        company = "Zerodha",
        location = "Bengaluru, India",
        currency = "INR",
        salaryRange = "₹50–75 LPA",
        description = "Lead the Kite mobile platform: architecture, performance, mentoring.",
        url = "https://zerodha.com/careers/staff-mobile",
        sourceProvider = "indeed",
        matchScore = 79
    )

    private val profile = UserProfile(
        fullName = "Azmath Ullah",
        email = "azmath@example.com",
        targetRole = "Senior Android Engineer",
        currentRole = "Android Engineer II",
        company = "PhonePe",
        location = "Bengaluru, India",
        bio = "7 years building consumer Android apps in Kotlin and Compose.",
        skills = listOf("Kotlin", "Compose", "Coroutines", "Hilt", "Room", "Firebase"),
        experienceYears = 7,
        salaryExpectation = "₹45 LPA",
        linkedinUrl = "https://linkedin.com/in/azmath"
    )

    // ---- screens ------------------------------------------------------------

    @Test
    fun splash() = shot("01-splash") {
        SplashScreen(onSplashComplete = {})
    }

    @Test
    fun auth() = shot("02-auth") {
        val vm = mockk<AuthViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(AuthUiState.Idle)
        AuthScreen(viewModel = vm)
    }

    @Test
    fun onboarding() = shot("03-provider-setup") {
        val vm = mockk<OnboardingViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            OnboardingUiState.ChooseAiProvider(
                providers = listOf(
                    demoProvider("groq", "Groq", "Ultra-fast inference powered by Groq's LPU technology."),
                    demoProvider("gemini", "Google Gemini", "Gemini 2.5 Flash for resume and cover-letter generation."),
                    demoProvider("claude", "Anthropic Claude", "Claude Sonnet for long-form writing and review."),
                    demoProvider("openai", "OpenAI", "GPT models for generation and structured extraction."),
                    demoProvider("ollama", "Ollama (Local)", "Runs against Ollama on your machine — no API key.", isLocal = true),
                    demoProvider("gemma", "Gemma (On-device)", "Runs Gemma 3N fully offline on your device — no API key, no cloud.", isLocal = true)
                )
            )
        )
        OnboardingScreen(viewModel = vm)
    }

    @Test
    fun dashboard() = shot("04-dashboard") {
        val vm = mockk<DashboardViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            DashboardUiState(
                isLoading = false,
                greeting = "Good evening, Azmath",
                userDesignation = "Senior Android Engineer",
                careerScore = 78,
                atsScore = 86,
                activeApplications = 4,
                nextInterview = "Tue, 2 Dec · 10:30",
                savedJobs = 12,
                aiRecommendation = "Your ATS score is strong. Close the Kotlin coroutines gap and target 3 more remote Android roles this week."
            )
        )
        DashboardScreen(
            viewModel = vm,
            onNavigateToResume = {},
            onNavigateToTracker = {},
            onNavigateToProfile = {},
            onNavigateToInterview = {},
            onNavigateToAnalytics = {}
        )
    }

    @Test
    fun discovery() = shot("05-discovery") {
        val vm = mockk<JobsViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            JobsUiState.Success(
                jobs = listOf(swiggy, razorpay, zerodha),
                isSearching = false,
                fitScores = mapOf("job-1" to 92, "job-2" to 87, "job-3" to 79)
            )
        )
        JobsScreen(viewModel = vm, onNavigateToDetails = {})
    }

    @Test
    fun jobDetails() = shot("06-job-details") {
        val vm = mockk<JobDetailsViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            JobDetailsUiState.Success(job = swiggy, isBookmarked = true, readinessScore = 88)
        )
        JobDetailsScreen(viewModel = vm, jobId = "job-1", onNavigateBack = {})
    }

    @Test
    fun savedJobs() = shot("07-saved-jobs") {
        val vm = mockk<SavedJobsViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(SavedJobsUiState.Success(jobs = listOf(swiggy, zerodha)))
        SavedJobsScreen(viewModel = vm)
    }

    @Test
    fun tracker() = shot("08-pipeline") {
        val vm = mockk<TrackerViewModel>(relaxed = true)
        val stages = listOf(
            ApplicationStage("SAVED", "Saved", 0),
            ApplicationStage("APPLIED", "Applied", 1),
            ApplicationStage("INTERVIEW", "Interview", 2),
            ApplicationStage("OFFER", "Offer", 3)
        )
        every { vm.uiState } returns stateOf(
            TrackerUiState.Success(
                applications = listOf(
                    Application(id = 1, jobId = 1, currentStageId = "APPLIED", dateApplied = 1_764_000_000_000, job = swiggy),
                    Application(id = 2, jobId = 2, currentStageId = "INTERVIEW", dateApplied = 1_763_000_000_000, job = razorpay),
                    Application(id = 3, jobId = 3, currentStageId = "SAVED", job = zerodha)
                ),
                stages = stages,
                todayAppliedCount = 2,
                dailyCap = 5,
                pipelineMetrics = PipelineMetrics(
                    activeCount = 2,
                    interviewRate = 33,
                    offerRate = null
                ),
                atsScores = mapOf(1L to 86)
            )
        )
        TrackerScreen(viewModel = vm, onBack = {})
    }

    @Test
    fun analytics() = shot("09-analytics") {
        val vm = mockk<AnalyticsViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            AnalyticsUiState.Success(
                latestSnapshot = AnalyticsSnapshot(
                    careerScore = 78,
                    dimensionScores = mapOf(
                        "Skills" to 82, "Applications" to 64, "Interviews" to 71, "Networking" to 55
                    )
                ),
                historicalSnapshots = listOf(
                    AnalyticsSnapshot(careerScore = 71),
                    AnalyticsSnapshot(careerScore = 74),
                    AnalyticsSnapshot(careerScore = 78)
                ),
                intelligence = CareerIntelligence(
                    careerScore = 78,
                    dimensionScores = mapOf(
                        "Skills" to 82, "Applications" to 64, "Interviews" to 71, "Networking" to 55
                    ),
                    predictions = PredictiveMetrics(
                        interviewProbability = 34,
                        offerProbability = 18,
                        successExplanation = "Two interviews in play and a strong ATS profile."
                    ),
                    health = listOf(
                        HealthDimension("Skills depth", 82, "UP", "Add system design evidence."),
                        HealthDimension("Application volume", 64, "STABLE", "Apply to 3 more remote roles."),
                        HealthDimension("Network reach", 55, "DOWN", "Message 2 recruiters this week.")
                    ),
                    weeklyReview = "Pipeline is healthy; networking is the weakest link."
                )
            )
        )
        AnalyticsScreen(viewModel = vm, onBack = {})
    }

    @Test
    fun studio() = shot("10-studio") {
        val vm = mockk<IntelligenceHubViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            IntelligenceHubUiState(
                isLoading = false,
                resumes = listOf(
                    Resume(
                        id = 1,
                        name = "Azmath_Ullah_Android_Senior",
                        fileName = "azmath-android-senior.pdf",
                        rawText = "Kotlin · Compose · Coroutines · Hilt · Room"
                    )
                )
            )
        )
        IntelligenceHubScreen(
            viewModel = vm,
            onNavigateToEngine = {},
            onNavigateToAts = {},
            onBack = {}
        )
    }

    @Test
    fun prepStudio() = shot("11-prep-studio") {
        val interview = mockk<InterviewViewModel>(relaxed = true)
        every { interview.uiState } returns stateOf(
            InterviewUiState.Idle(readinessScore = 74)
        )
        val bank = mockk<QuestionBankViewModel>(relaxed = true)
        every { bank.uiState } returns stateOf(QuestionBankUiState.Content())
        val learning = mockk<LearningHubViewModel>(relaxed = true)
        every { learning.uiState } returns stateOf(
            LearningHubUiState.Success(recommendedSkills = listOf("Kotlin coroutines", "System design"))
        )
        PrepStudioScreen(
            interviewViewModel = interview,
            questionBankViewModel = bank,
            learningViewModel = learning,
            onBack = {}
        )
    }

    @Test
    fun assistant() = shot("12-assistant") {
        val vm = mockk<AssistantViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            AssistantUiState.Chatting(
                messages = listOf(
                    AssistantChatMessage(role = "user", content = "Which of my saved jobs fits best?"),
                    AssistantChatMessage(
                        role = "assistant",
                        content = "Swiggy's Senior Android Engineer is your strongest fit at 92: your Compose and Hilt work maps directly onto their checkout surface."
                    )
                )
            )
        )
        every { vm.providerStatus } returns stateOf(
            com.bangersoul.aivance.feature.assistant.ProviderStatusUi(
                isReady = true,
                providerName = "Groq",
                statusLabel = "Connected"
            )
        )
        every { vm.userName } returns stateOf("Azmath")
        every { vm.careerState } returns stateOf(mockk<CareerState>(relaxed = true))
        AssistantScreen(viewModel = vm)
    }

    @Test
    fun recruiter() = shot("13-recruiters") {
        val vm = mockk<RecruiterViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            RecruiterUiState.Success(
                recruiters = listOf(
                    Recruiter(
                        id = "r1",
                        name = "Priya Nair",
                        companyId = "c1",
                        title = "Talent Acquisition Lead",
                        department = "Engineering",
                        linkedinUrl = "https://linkedin.com/in/priya"
                    ),
                    Recruiter(
                        id = "r2",
                        name = "Arjun Rao",
                        companyId = "c1",
                        title = "Senior Technical Recruiter"
                    )
                )
            )
        )
        RecruiterDashboardScreen(viewModel = vm, jobId = "job-1", onBack = {})
    }

    @Test
    fun company() = shot("14-company") {
        val vm = mockk<CompanyDetailViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            CompanyDetailUiState.Success(
                companyName = "Swiggy",
                location = "Bengaluru, India",
                openRoles = listOf(swiggy, razorpay)
            )
        )
        CompanyDetailScreen(viewModel = vm, companyId = "c1", onBack = {})
    }

    @Test
    fun identityHub() = shot("15-profile") {
        val vm = mockk<IdentityHubViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(
            IdentityHubUiState(profile = profile, draftProfile = profile, isLoading = false)
        )
        IdentityHubScreen(viewModel = vm, appVersion = "4.2.0", onBack = {})
    }

    @Test
    fun appearance() = shot("16-appearance") {
        val vm = mockk<AppearanceViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(AppearanceUiState())
        AppearanceScreen(viewModel = vm, onBack = {})
    }

    @Test
    fun privacy() = shot("17-privacy") {
        val vm = mockk<PrivacyViewModel>(relaxed = true)
        every { vm.uiState } returns stateOf(PrivacyUiState.Idle)
        every { vm.syncConfig } returns MutableStateFlow(CloudSyncConfig())
        PrivacyCenterScreen(viewModel = vm, onBack = {})
    }
}
