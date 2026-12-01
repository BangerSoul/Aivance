// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.common.validation

import com.bangersoul.aivance.core.common.model.AiProviderConfig
import com.bangersoul.aivance.core.common.model.JobListing
import com.bangersoul.aivance.core.common.model.Resume
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CoreValidatorsTest {

    @Test
    fun emailValidator_validAndInvalid_returnsExpectedResult() {
        assertTrue(EmailValidator.validate("test@example.com").isValid)
        assertTrue(EmailValidator.validate("user.name+tag@sub.domain.co.uk").isValid)

        assertFalse(EmailValidator.validate("invalid-email").isValid)
        assertFalse(EmailValidator.validate("test@.com").isValid)
        assertFalse(EmailValidator.validate("").isValid)
    }

    @Test
    fun phoneValidator_validAndInvalid_returnsExpectedResult() {
        assertTrue(PhoneValidator.validate("+12345678901").isValid)
        assertTrue(PhoneValidator.validate("1234567890").isValid)
        assertTrue(PhoneValidator.validate("").isValid) // Optional phone

        assertFalse(PhoneValidator.validate("123").isValid)
        assertFalse(PhoneValidator.validate("abc-def-ghij").isValid)
    }

    @Test
    fun passwordValidator_lengthCheck_returnsExpectedResult() {
        assertTrue(PasswordValidator.validate("password123").isValid)
        assertFalse(PasswordValidator.validate("short").isValid)
    }

    @Test
    fun urlValidator_validAndInvalid_returnsExpectedResult() {
        assertTrue(UrlValidator.validate("https://example.com/job/123").isValid)
        assertTrue(UrlValidator.validate("http://domain.org").isValid)

        assertFalse(UrlValidator.validate("not-a-url").isValid)
        assertFalse(UrlValidator.validate("ftp://").isValid)
    }

    @Test
    fun jsonValidator_validAndInvalid_returnsExpectedResult() {
        assertTrue(JsonValidator.validate("""{"key": "value", "count": 10}""").isValid)
        assertTrue(JsonValidator.validate("""[1, 2, 3]""").isValid)

        assertFalse(JsonValidator.validate("{invalid json}").isValid)
    }

    @Test
    fun stringValidator_notBlankMinMaxAndRegex_returnsExpectedResult() {
        val notBlank = StringValidator.notBlank("Title")
        assertTrue(notBlank.validate("Software Engineer").isValid)
        assertFalse(notBlank.validate("   ").isValid)

        val minLen = StringValidator.minLength(5, "Bio")
        assertTrue(minLen.validate("Hello World").isValid)
        assertFalse(minLen.validate("Hi").isValid)

        val maxLen = StringValidator.maxLength(10, "Code")
        assertTrue(maxLen.validate("123456789").isValid)
        assertFalse(maxLen.validate("1234567890123").isValid)
    }

    @Test
    fun validatorComposition_and_combinesErrorsCorrectly() {
        val combined = StringValidator.notBlank("Text") and StringValidator.minLength(5, "Text")
        assertTrue(combined.validate("Valid text").isValid)

        val result = combined.validate("")
        assertTrue(result.isInvalid)
        assertEquals(2, (result as ValidationResult.Invalid).errors.size)
    }

    @Test
    fun resumeValidator_validAndInvalid_returnsExpectedResult() {
        val validResume = Resume(
            name = "John Doe",
            fileName = "John_Doe_Resume.pdf",
            fileUri = "content://com.bangersoul.aivance/resume.pdf",
            rawText = "Experienced Senior Android Developer with 8 years of Kotlin, Compose, Clean Architecture, and Hilt expertise."
        )
        assertTrue(ResumeValidator.validate(validResume).isValid)

        val invalidResume = Resume(
            name = "",
            fileName = "",
            fileUri = "",
            rawText = "Short"
        )
        val result = ResumeValidator.validate(invalidResume)
        assertTrue(result.isInvalid)
        assertEquals(3, (result as ValidationResult.Invalid).errors.size)
    }

    @Test
    fun jobValidator_validAndInvalid_returnsExpectedResult() {
        val validJob = JobListing(
            id = "job_101",
            title = "Staff Android Engineer",
            company = "Tech Corp",
            location = "Remote",
            description = "Develop cutting-edge Android apps",
            url = "https://techcorp.com/careers/101",
            sourceProvider = "APIFY"
        )
        assertTrue(JobValidator.validate(validJob).isValid)

        val invalidJob = JobListing(
            id = "",
            title = "",
            company = "",
            description = "",
            url = "invalid-url",
            sourceProvider = "APIFY"
        )
        val result = JobValidator.validate(invalidJob)
        assertTrue(result.isInvalid)
        assertEquals(4, (result as ValidationResult.Invalid).errors.size)
    }

    @Test
    fun providerValidator_knownAndUnknown_returnsExpectedResult() {
        assertTrue(ProviderValidator.validate("GEMINI").isValid)
        assertTrue(ProviderValidator.validate("openai").isValid)
        assertTrue(ProviderValidator.validate("Groq").isValid)

        assertFalse(ProviderValidator.validate("UNKNOWN_PROVIDER").isValid)
    }

    @Test
    fun configurationValidator_validAndInvalid_returnsExpectedResult() {
        val validConfig = AiProviderConfig(
            providerId = "GEMINI",
            apiKey = "AIzaSyDummyKey123",
            selectedModel = "GEMINI_1_5_FLASH",
            temperature = 0.7f,
            maxTokens = 2048
        )
        assertTrue(ConfigurationValidator.validate(validConfig).isValid)

        val invalidConfig = AiProviderConfig(
            providerId = "GEMINI",
            apiKey = "",
            selectedModel = "GEMINI_1_5_FLASH",
            temperature = 1.5f,
            maxTokens = -10
        )
        val result = ConfigurationValidator.validate(invalidConfig)
        assertTrue(result.isInvalid)
        assertEquals(3, (result as ValidationResult.Invalid).errors.size)
    }

    // ── SafeUrlPolicy: the apply-page trust boundary ──

    @Test
    fun safeUrlPolicy_allowsPublicApplyPages() {
        for (url in listOf(
            "https://boards.greenhouse.io/acme/jobs/42",
            "https://jobs.lever.co/acme/role-1?ref=feed",
            "HTTP://careers.example.com/apply",
            // A public address literal is still a real, reachable host.
            "http://8.8.8.8/apply"
        )) {
            assertTrue(url, SafeUrlPolicy.assessNavigation(url) is UrlSafety.Allowed)
        }
    }

    @Test
    fun safeUrlPolicy_blocksScriptAndLocalSchemesFromJobData() {
        for (url in listOf(
            "javascript:alert(document.cookie)",
            "JavaScript:alert(1)",
            "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
            "file:///data/data/com.bangersoul.aivance/shared_prefs/x.xml",
            "content://com.android.providers.contacts/contacts",
            "intent://scan/#Intent;scheme=zxing;end",
            "about:blank",
            "blob:https://evil.example/1234"
        )) {
            assertTrue(url, SafeUrlPolicy.assessNavigation(url) is UrlSafety.Blocked)
        }
    }

    @Test
    fun safeUrlPolicy_blocksCredentialAndPrivateHostTricks() {
        for (url in listOf(
            "https://linkedin.com@evil.example/apply",
            "https://user:pass@careers.example.com/apply",
            "http://127.0.0.1:8080/admin",
            "http://10.0.0.5/apply",
            "http://192.168.1.10/apply",
            "http://192.168.1/",
            "http://1.2.3.4.5/",
            "http://999.1.1.1/",
            "http://169.254.169.254/latest/meta-data/",
            "http://localhost:3000/",
            "https://[::1]/apply",
            "https://careers/apply",
            "https://ex\u0430mple.com/apply"
        )) {
            assertTrue(url, SafeUrlPolicy.assessNavigation(url) is UrlSafety.Blocked)
        }
    }

    @Test
    fun safeUrlPolicy_rejectsWhitespaceAndControlCharacterObfuscation() {
        assertTrue(SafeUrlPolicy.assessNavigation("java\nscript:alert(1)") is UrlSafety.Blocked)
        assertTrue(SafeUrlPolicy.assessNavigation("   ") is UrlSafety.Blocked)
        assertTrue(SafeUrlPolicy.assessNavigation("https://careers.example.com/a b") is UrlSafety.Blocked)
        assertTrue(SafeUrlPolicy.assessNavigation("https://example.com\\@evil.example/") is UrlSafety.Blocked)
    }

    @Test
    fun safeUrlPolicy_externalHandoffAllowsOnlyExpectedSchemes() {
        assertTrue(SafeUrlPolicy.assessExternalHandoff("mailto:recruiter@acme.com") is UrlSafety.Allowed)
        assertTrue(SafeUrlPolicy.assessExternalHandoff("tel:+919876543210") is UrlSafety.Allowed)
        assertTrue(SafeUrlPolicy.assessExternalHandoff("https://careers.example.com/apply") is UrlSafety.Allowed)
        assertTrue(SafeUrlPolicy.assessExternalHandoff("intent://x/#Intent;end") is UrlSafety.Blocked)
        assertTrue(SafeUrlPolicy.assessExternalHandoff("javascript:alert(1)") is UrlSafety.Blocked)
    }

    @Test
    fun navigationAction_blocksSubFrameIntentRedirects() {
        assertEquals(
            WebNavigationAction.KEEP_IN_APP,
            SafeUrlPolicy.navigationAction("https://careers.example.com/apply", isMainFrame = true)
        )
        assertEquals(
            WebNavigationAction.KEEP_IN_APP,
            SafeUrlPolicy.navigationAction("https://careers.example.com/apply", isMainFrame = false)
        )
        assertEquals(
            WebNavigationAction.OPEN_EXTERNALLY,
            SafeUrlPolicy.navigationAction("mailto:hr@acme.com", isMainFrame = true)
        )
        // Regression: an iframe inside an untrusted apply page must not open apps.
        assertEquals(
            WebNavigationAction.BLOCK,
            SafeUrlPolicy.navigationAction("intent://scan/#Intent;scheme=zxing;end", isMainFrame = false)
        )
        assertEquals(
            WebNavigationAction.BLOCK,
            SafeUrlPolicy.navigationAction("javascript:alert(1)", isMainFrame = false)
        )
        assertEquals(
            WebNavigationAction.BLOCK,
            SafeUrlPolicy.navigationAction("https://linkedin.com@evil.example/apply", isMainFrame = true)
        )
    }
}
