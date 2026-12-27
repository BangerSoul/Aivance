import type { Job, PipelineApplication } from '../types';

export type CaptureOrigin = 'share' | 'extension';

export interface CaptureInput {
  role?: string;
  company?: string;
  location?: string;
  url?: string;
  origin: CaptureOrigin;
}

export type CapturedApplication = Omit<PipelineApplication, 'id' | 'createdAt' | 'updatedAt'>;

const SITE_NAMES = [
  'linkedin', 'indeed', 'glassdoor', 'naukri', 'monster', 'ziprecruiter', 'wellfound', 'internshala', 'handshake',
  'greenhouse', 'lever', 'workday', 'smartrecruiters', 'ashby', 'jobicy', 'remotive', 'arbeitnow',
];

const SITE_PART_RE = /\b(jobs?|careers?|hiring|job search|job board|job posting)\b/i;
const GENERIC_TITLE_RE = /^(check (out )?this|look at this|see this|apply (now|here)|job (alert|opening|posting)|new job)\b/i;

const clean = (value?: string | null) => (value ?? '').replace(/\s+/g, ' ').trim();
const normalizeKey = (value?: string | null) => clean(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const clamp = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1).trim()}…` : value);

export function extractUrl(text?: string): string {
  const match = (text ?? '').match(/https?:\/\/[^\s<>"')]+/i);
  if (!match) return '';
  return match[0].replace(/[.,;:!?\]]+$/, '');
}

const TRACKING_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gh_src', 'ref', 'source'];

export function normalizeJobUrl(url?: string): string {
  const raw = clean(url);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (!/^https?:$/i.test(parsed.protocol)) return '';
    TRACKING_PARAMS.forEach((p) => parsed.searchParams.delete(p));
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    const query = parsed.searchParams.toString().toLowerCase();
    return query ? `${host}${path}?${query}` : `${host}${path}`;
  } catch {
    return '';
  }
}

function hostOf(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

const HOST_LABELS: Record<string, string> = {
  linkedin: 'LinkedIn', indeed: 'Indeed', glassdoor: 'Glassdoor', naukri: 'Naukri', wellfound: 'Wellfound', internshala: 'Internshala', handshake: 'Handshake',
  greenhouse: 'Greenhouse', lever: 'Lever', workday: 'Workday', smartrecruiters: 'SmartRecruiters', ashby: 'Ashby', jobicy: 'Jobicy', remotive: 'Remotive', arbeitnow: 'Arbeitnow',
};

function companyFromHost(url?: string): string {
  const host = hostOf(url);
  if (!host) return '';
  const first = host.replace(/^(www|jobs|careers|apply)\./i, '').split('.')[0];
  if (!first) return '';
  return HOST_LABELS[first] ?? first.charAt(0).toUpperCase() + first.slice(1);
}

function roleFromUrl(url?: string): string {
  if (!url) return '';
  try {
    const segments = new URL(url).pathname.split('/').filter(Boolean);
    for (let i = segments.length - 1; i >= 0; i--) {
      let segment = segments[i];
      try { segment = decodeURIComponent(segment); } catch { /* keep raw */ }
      segment = segment.replace(/\.(html?|php|aspx?)$/i, '');
      const words = segment.split(/[-_+]+/).filter((word) =>
        word.length > 1 && !/^\d+$/.test(word) && !/^(job|jobs|view|apply|careers?|position|posting|details?|req|id)$/i.test(word),
      );
      if (words.length >= 2) {
        return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
      }
    }
  } catch { /* noop */ }
  return '';
}

function isSitePart(part: string): boolean {
  const lower = part.toLowerCase();
  return SITE_NAMES.some((name) => lower === name || lower === `${name}.com` || lower.startsWith(`${name} `)) || SITE_PART_RE.test(part);
}

function parseTitleParts(raw: string): { role: string; company: string } {
  const text = clean(raw);
  if (!text) return { role: '', company: '' };
  const at = text.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
  if (at) {
    const tail = clean(at[2]).split(/\s*[|•·–—]\s*|\s+-\s+/).map(clean).filter((part) => part && !isSitePart(part));
    return { role: clean(at[1]), company: clean(tail[0] ?? at[2]) };
  }
  const parts = text.split(/\s*[|•·–—]\s*|\s+-\s+/).map(clean).filter((part) => part && !isSitePart(part));
  if (!parts.length) return { role: '', company: '' };
  return { role: parts[0], company: parts[1] ?? '' };
}

export function parseSharedText(text: string): CaptureInput | null {
  const raw = (text ?? '').trim();
  if (!clean(raw)) return null;
  const url = extractUrl(raw);
  const withoutUrl = clean(raw.replace(/https?:\/\/[^\s<>"')]+/gi, ' '));
  const { role, company } = parseTitleParts(withoutUrl);
  const usefulRole = GENERIC_TITLE_RE.test(role) ? '' : role;
  if (!usefulRole && !company && !url) return null;
  return { role: usefulRole, company, url, origin: 'share' };
}

export function parseCaptureFromSearch(search: string): CaptureInput | null {
  const params = new URLSearchParams(search);
  if (params.get('capture') !== '1') return null;
  const origin: CaptureOrigin = params.get('from') === 'share' ? 'share' : 'extension';
  const url = extractUrl(params.get('url') ?? '') || clean(params.get('url') ?? '');
  const input: CaptureInput = {
    role: clean(params.get('role') ?? ''),
    company: clean(params.get('company') ?? ''),
    location: clean(params.get('location') ?? ''),
    url,
    origin,
  };
  return input.role || input.company || input.url ? input : null;
}

function matchLiveJob(input: CaptureInput, jobs: Job[]): Job | undefined {
  const target = normalizeJobUrl(input.url);
  if (target) {
    const byUrl = jobs.find((job) => normalizeJobUrl(job.applyUrl) === target);
    if (byUrl) return byUrl;
  }
  const companyKey = normalizeKey(input.company);
  const roleKey = normalizeKey(input.role);
  if (companyKey && roleKey) {
    return jobs.find((job) => normalizeKey(job.company) === companyKey && normalizeKey(job.title) === roleKey);
  }
  return undefined;
}

const SOURCE_LABELS: Array<[RegExp, string]> = [
  [/linkedin\./i, 'LinkedIn'],
  [/indeed\./i, 'Indeed'],
  [/glassdoor\./i, 'Glassdoor'],
  [/naukri\./i, 'Naukri'],
  [/internshala\./i, 'Internshala'],
  [/handshake\./i, 'Handshake'],
  [/wellfound\./i, 'Wellfound'],
  [/greenhouse\.io/i, 'Greenhouse'],
  [/lever\.co/i, 'Lever'],
  [/smartrecruiters\./i, 'SmartRecruiters'],
  [/myworkdayjobs\.|workday\./i, 'Workday'],
  [/ashbyhq\./i, 'Ashby'],
  [/jobicy\./i, 'Jobicy'],
  [/remotive\./i, 'Remotive'],
  [/arbeitnow\./i, 'Arbeitnow'],
];

function sourceLabel(input: CaptureInput): string {
  const host = hostOf(input.url);
  for (const [pattern, label] of SOURCE_LABELS) {
    if (pattern.test(host)) return label;
  }
  return input.origin === 'extension' ? 'Extension' : 'Share';
}

export function buildCaptureApplication(input: CaptureInput, jobs: Job[], resumeName: string): CapturedApplication {
  const job = matchLiveJob(input, jobs);
  const url = input.url && /^https?:\/\//i.test(input.url) ? input.url : undefined;
  const jobLocation = job
    ? [job.city, job.country].filter((value, index, list) => value && value !== 'Remote' && list.indexOf(value) === index).join(', ') || job.workplace
    : '';
  const role = clamp(
    clean(input.role) || clean(job?.title) || roleFromUrl(url) || (input.origin === 'extension' ? 'Role from extension' : 'Role from shared link'),
    110,
  );
  const company = clamp(
    clean(input.company) || clean(job?.company) || companyFromHost(url) || 'Shared job',
    80,
  );
  const location = clamp(clean(input.location) || jobLocation || 'Not specified', 90);
  return {
    ...(job ? { jobId: job.id } : {}),
    ...(url ? { jobUrl: url } : {}),
    company,
    role,
    location,
    comp: job?.salaryLabel || 'Not listed',
    stage: 'Applied',
    source: sourceLabel(input),
    resumeName,
    nextStep: 'Wait for recruiter reply',
  };
}

export function findDuplicateApplication(pipeline: PipelineApplication[], app: CapturedApplication): PipelineApplication | undefined {
  const urlKey = normalizeJobUrl(app.jobUrl);
  if (app.jobId) {
    const byJob = pipeline.find((p) => p.jobId === app.jobId);
    if (byJob) return byJob;
  }
  if (urlKey) {
    return pipeline.find((p) => normalizeJobUrl(p.jobUrl) === urlKey);
  }
  const companyKey = normalizeKey(app.company);
  const roleKey = normalizeKey(app.role);
  if (!companyKey || !roleKey) return undefined;
  return pipeline.find((p) => normalizeKey(p.company) === companyKey && normalizeKey(p.role) === roleKey);
}
