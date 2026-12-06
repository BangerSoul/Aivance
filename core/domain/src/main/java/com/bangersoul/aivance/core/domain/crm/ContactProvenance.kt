// SPDX-FileCopyrightText: 2026 AiVance contributors
//
// SPDX-License-Identifier: Apache-2.0

package com.bangersoul.aivance.core.domain.crm

/**
 * Where a recruiter's contact details came from. Chasing a person is a
 * different act from reading a public job ad, so the app records the source
 * and refuses the ones with no lawful basis behind them.
 */
enum class ContactProvenance {
    /** The user typed it, or it came from a mail thread they are part of. */
    USER_ENTERED,

    /** Published on the hiring company's own careers or contact page. */
    COMPANY_CAREERS_PAGE,

    /** On a public professional profile the person maintains themselves. */
    PUBLIC_PROFESSIONAL_PROFILE,

    /** Harvested in bulk from pages that forbid it. Never usable. */
    BULK_SCRAPED
}

/**
 * The single place that decides whether a contact may be used for outreach.
 *
 * Bulk-harvested personal data has no lawful basis under GDPR Art. 6 or India's
 * DPDP Act, and several sources forbid scraping in their terms, so the app
 * refuses to draft or record a message to such a contact instead of relying on
 * the user to remember the rule.
 */
object RecruiterContactPolicy {

    fun isOutreachAllowed(provenance: ContactProvenance): Boolean =
        provenance != ContactProvenance.BULK_SCRAPED

    /** Sources that are allowed but where the user should confirm they have a lawful basis. */
    fun requiresBasisConfirmation(provenance: ContactProvenance): Boolean =
        provenance == ContactProvenance.PUBLIC_PROFESSIONAL_PROFILE

    /** User-facing refusal text, so the rule is explained where it bites. */
    fun refusalReason(provenance: ContactProvenance): String? = when (provenance) {
        ContactProvenance.BULK_SCRAPED ->
            "This contact was harvested in bulk from a source that forbids scraping, so outreach is blocked. " +
                "Find the person on the company's own careers page or add them yourself."
        else -> null
    }
}
