import { describe, it, expect, beforeEach } from 'vitest';
import { CAREER_FIELDS } from '../lib/careers';
import { normalizeJobUrl, parseSharedText, findDuplicateApplication, buildCaptureApplication } from '../lib/capture';
import { recruiterOutreach, coverLetter } from '../lib/engine';
import { interviewQuestionsForJob } from '../lib/interview';
import { canUseManagedAI, consumeManagedAI, computeQuotaDisplay, FREE_MONTHLY_TAILORED_APPS, type LocalQuota } from '../lib/entitlements';
import { dbAll, dbDelete, dbPut, clearAllDb } from '../lib/db';
import { createInitialState } from '../data/seed';
import type { Job, PipelineApplication } from '../types';

const sampleJob: Job = {
  id: 'job-1',
  title: 'Registered Nurse',
  companyId: 'mercy-health',
  company: 'Mercy Health',
  city: 'Chicago',
  countryCode: 'US',
  country: 'United States',
  workplace: 'On-site',
  type: 'Full-time',
  salaryLabel: '$75k – $92k / yr',
  source: 'Indeed',
  sourceType: 'Portal',
  reqId: 'RN-100',
  postedAt: new Date().toISOString(),
  summary: 'Support patient care and clinical documentation in our acute care unit.',
  description: 'Experience with Patient Care, EMR, HIPAA, and BLS required.',
  applyUrl: 'https://www.indeed.com/viewjob?jk=123&utm_source=email&ref=abc',
};

describe('careers', () => {
  it('has 8 universal fields', () => {
    expect(CAREER_FIELDS.length).toBe(8);
  });
});

describe('capture & URL normalization', () => {
  it('strips www, trailing slash, and tracking parameters', () => {
    expect(normalizeJobUrl('https://www.Indeed.com/viewjob/?jk=123&utm_source=email&ref=abc'))
      .toBe('indeed.com/viewjob?jk=123');
    expect(normalizeJobUrl('https://example.com/jobs/nurse/?utm_campaign=x'))
      .toBe('example.com/jobs/nurse');
  });

  it('parses shared job text and detects duplicates by canonical URL', () => {
    const parsed = parseSharedText('Marketing Associate at Northstar https://www.linkedin.com/jobs/view/42?utm_medium=share');
    expect(parsed?.role).toBe('Marketing Associate');
    expect(parsed?.company).toBe('Northstar');
    const app = buildCaptureApplication(parsed!, [], 'My Resume');
    const existing: PipelineApplication = {
      ...app,
      id: 'app-1',
      jobUrl: 'https://linkedin.com/jobs/view/42',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(findDuplicateApplication([existing], app)?.id).toBe('app-1');
  });
});

describe('universal engine & interview coach', () => {
  it('replaces {{portfolio}} placeholder cleanly in outreach note', () => {
    const profile = {
      ...createInitialState().profile,
      name: 'Maya Patel',
      email: 'maya@example.com',
      phone: '+1 555-0100',
      targetRole: 'Marketing Associate',
      portfolioUrl: 'https://mayapatel.work',
    };
    const msg = recruiterOutreach(profile, 'Northstar', 'Marketing Associate', 'Sam', 'LinkedIn');
    expect(msg).not.toContain('{{');
    expect(msg).toContain('https://mayapatel.work');
  });

  it('does not leak Kotlin/Compose into cover letters when resume is empty', () => {
    const letter = coverLetter(createInitialState().profile, sampleJob, 'technical');
    expect(letter).not.toMatch(/kotlin|compose|android/i);
  });

  it('generates field-adaptive healthcare interview prompts', () => {
    const qs = interviewQuestionsForJob(sampleJob, 'Core Role Skills', 'healthcare');
    expect(qs.length).toBeGreaterThan(0);
    const joined = qs.map((q) => q.prompt).join(' ');
    expect(joined).not.toMatch(/api boundaries|rendering|production .* app/i);
    expect(joined.toLowerCase()).toMatch(/patient|clinical|emr|hipaa/);
  });
});

describe('entitlements quota', () => {
  it('allows 3 distinct tailored applications per month and re-use of counted ones', () => {
    let q: LocalQuota = { plan: 'free', periodMonth: '2026-12', applicationKeys: [] };
    for (let i = 1; i <= FREE_MONTHLY_TAILORED_APPS; i++) {
      expect(canUseManagedAI(q, `job-${i}`)).toBe(true);
      q = consumeManagedAI(q, `job-${i}`);
    }
    expect(canUseManagedAI(q, 'job-1')).toBe(true); // re-use is free
    expect(canUseManagedAI(q, 'job-4')).toBe(false);
    expect(computeQuotaDisplay(q).remaining).toBe(0);
  });
});

describe('IndexedDB sync_queue', () => {
  beforeEach(async () => {
    await clearAllDb();
  });

  it('stores, reads, and deletes queued mutations by string key', async () => {
    await dbPut('sync_queue', 'applications:app-1', { table: 'applications', record: { id: 'app-1' }, op: 'upsert', ts: 1 });
    const rows = await dbAll<{ table: string }>('sync_queue');
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toBe('applications:app-1');
    expect(rows[0].value.table).toBe('applications');
    await dbDelete('sync_queue', 'applications:app-1');
    expect(await dbAll('sync_queue')).toHaveLength(0);
  });
});
