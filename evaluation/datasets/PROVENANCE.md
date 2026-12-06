# Evaluation dataset provenance

Everything under `evaluation/datasets/` is synthetic. No row was copied from a
real person's résumé, a job board, a recruiter database or a purchased corpus,
so the whole tree is authored by the AiVance project and carries the repository
license (Apache-2.0). It is *not* relicensed from any third party.

| Directory | Contents | Origin | License | Personal data |
|---|---|---|---|---|
| `ats_scoring/` | résumé/JD pairs with expected ATS scores | written for the analyzer's tests | Apache-2.0 | none — invented names, employers and contact details |
| `hallucination/` | prompts with grounded and ungrounded expected answers | written for the assistant's hallucination checks | Apache-2.0 | none |
| `interview_evaluation/` | transcript samples with expected STAR/fluency scores | written for `SpokenAnswerAnalyzer` | Apache-2.0 | none — fabricated transcripts |
| `resume_extraction/` | résumé text → expected structured fields | written for the extraction harness | Apache-2.0 | none |

## Rules for adding data

1. Do not add a real résumé, a real recruiter's address, or a scraped posting.
2. A dataset that must contain realistic names uses reserved documentation
   values (`Jane Doe`, `example.com`, `555-0100`) or clearly invented ones.
3. Every new directory gets a row in this table in the same commit.
4. Datasets with any third-party origin need a per-file license that is
   compatible with Apache-2.0 and an entry in `THIRD_PARTY_NOTICES.md`; if the
   license cannot be established, the data does not go in the repository.

## Verifying the claim

```bash
# no real-looking phone numbers or mail domains outside the reserved ranges
grep -rEn "@(gmail|yahoo|outlook|hotmail)\." evaluation/datasets || true
grep -rEn "\+[1-9][0-9]{7,}" evaluation/datasets || true
```
