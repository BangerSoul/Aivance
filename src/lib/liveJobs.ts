import type { Company, EmploymentType, Job, Settings, Workplace } from '../types';

export interface SourceResult {
  id: string;
  name: string;
  kind: 'Direct' | 'Portal';
  detail: string;
  count: number;
  ok: boolean;
  error?: string;
}

export interface JobsSnapshot {
  fetchedAt: number;
  jobs: Job[];
  sources: SourceResult[];
}

const MAX_DESCRIPTION = 6000;
const REQUEST_TIMEOUT_MS = 20000;
const JOBS_CACHE_KEY = 'aivance.jobs.v1';

// Universal: include all roles across industries.
const isMobileRole = (_title: string) => true;

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘',
  ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', rarr: '→', copy: '©', reg: '®', trade: '™',
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const num = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function tidy(value: string): string {
  return value
    .replace(/\r/g, '')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function htmlToText(input: string): string {
  if (!input) return '';
  const html = decodeEntities(input);
  const stripped = html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|h[1-6]|li|ul|ol|tr|table|section)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return tidy(decodeEntities(stripped));
}

function plainToText(input: string): string {
  return tidy(decodeEntities(input).replace(/<br\s*\/?>/gi, '\n'));
}

function summarize(text: string, fallback: string, title: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  const blocks = text.split(/\n+/).map((p) => p.replace(/\s+/g, ' ').trim()).filter((p) => p.length > 30);
  const roleWords = Array.from(new Set(title.toLowerCase().match(/\b(android|ios|mobile|kotlin|flutter|native|engineer|developer)\b/g) ?? []));
  const intent = /(you will|you’ll|you'll|we are looking|we’re looking|we're looking|we are seeking|the role|this role|responsible for|join|build|develop|ship)/i;
  const pick = blocks.find((p) => intent.test(p) && (roleWords.length === 0 || roleWords.some((w) => p.toLowerCase().includes(w))));
  const source = pick ?? blocks[0] ?? clean;
  const sentences = source.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
  const out = sentences.length > 200 ? `${sentences.slice(0, 197).replace(/\s+\S*$/, '')}…` : sentences;
  return out || fallback;
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'company';
}

function titleCase(value: string): string {
  return value.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function formatSalary(min?: number | string | null, max?: number | string | null, currency?: string | null, period?: string | null): string {
  const lo = Number(min) || 0;
  const hi = Number(max) || 0;
  if (!lo && !hi) return 'Salary not listed';
  const fmt = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n));
  const cur = currency ? `${currency.toUpperCase()} ` : '';
  const range = lo && hi && lo !== hi ? `${cur}${fmt(lo)} – ${fmt(hi)}` : `${cur}${fmt(lo || hi)}${lo && hi ? '' : '+'}`;
  const suffix = period
    ? ` / ${/year|annual/i.test(period) ? 'yr' : /month/i.test(period) ? 'mo' : /hour/i.test(period) ? 'hr' : period}`
    : '';
  return range + suffix;
}

function mapType(raw?: string | null): EmploymentType {
  const value = (raw ?? '').toLowerCase();
  if (/\bintern(ship)?\b/.test(value)) return 'Internship';
  if (/\bpart[- ]?time\b/.test(value)) return 'Part-time';
  if (/\bcontract(or|ing)?\b|\btemporary\b|\bservice provider\b|\bfreelance\b/.test(value)) return 'Contract';
  return 'Full-time';
}

function typeFromTitle(title: string): EmploymentType {
  if (/\bintern(ship)?\b/i.test(title)) return 'Internship';
  if (/\bpart[- ]time\b/i.test(title)) return 'Part-time';
  return 'Full-time';
}

function workplaceFrom(text: string): Workplace {
  if (/\bremote\b/i.test(text)) return 'Remote';
  if (/\bhybrid\b/i.test(text)) return 'Hybrid';
  return 'On-site';
}

function mapWorkplace(raw: string | null | undefined, location: string): Workplace {
  const value = (raw ?? '').toLowerCase();
  if (value.startsWith('remote')) return 'Remote';
  if (value.startsWith('hybrid')) return 'Hybrid';
  if (value.startsWith('on')) return 'On-site';
  return workplaceFrom(location);
}

interface CountryRule { code: string; name: string; re: RegExp }

const COUNTRY_RULES: CountryRule[] = [
  { code: 'IN', name: 'India', re: /\b(india|bengaluru|bangalore|hyderabad|mumbai|pune|chennai|delhi|noida|gurugram|gurgaon|kolkata|ahmedabad|kochi|cochin|coimbatore|jaipur|chandigarh|indore)\b/i },
  { code: 'CA', name: 'Canada', re: /\b(canada|toronto|montreal|vancouver|ottawa|calgary|edmonton|waterloo|winnipeg|ontario|quebec|british columbia)\b/i },
  { code: 'US', name: 'United States', re: /\b(united states|usa|u\.s\.|us|new york|san francisco|seattle|menlo park|mountain view|sunnyvale|palo alto|los angeles|chicago|boston|austin|denver|atlanta|miami|dallas|houston|phoenix|portland|san diego|san jose|irvine|bellevue|redwood city|bay area|new york city)\b|,\s*(al|ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy)\b/i },
  { code: 'GB', name: 'United Kingdom', re: /\b(united kingdom|uk|england|scotland|wales|london|manchester|edinburgh|bristol|cambridge|oxford|leeds|glasgow|belfast)\b/i },
  { code: 'DE', name: 'Germany', re: /\b(germany|deutschland|berlin|munich|münchen|hamburg|frankfurt|cologne|köln|stuttgart|düsseldorf|dusseldorf)\b/i },
  { code: 'FR', name: 'France', re: /\b(france|paris|lyon|marseille|toulouse|bordeaux|nantes|lille)\b/i },
  { code: 'SG', name: 'Singapore', re: /\b(singapore)\b/i },
  { code: 'AE', name: 'United Arab Emirates', re: /\b(united arab emirates|uae|dubai|abu dhabi)\b/i },
  { code: 'AU', name: 'Australia', re: /\b(australia|sydney|melbourne|brisbane|perth|adelaide|canberra)\b/i },
  { code: 'JP', name: 'Japan', re: /\b(japan|tokyo|osaka|kyoto|yokohama)\b/i },
  { code: 'BR', name: 'Brazil', re: /\b(brazil|brasil|são paulo|sao paulo|rio de janeiro|belo horizonte)\b/i },
  { code: 'ID', name: 'Indonesia', re: /\b(indonesia|jakarta|bandung|surabaya)\b/i },
  { code: 'MY', name: 'Malaysia', re: /\b(malaysia|kuala lumpur|petaling jaya|penang|johor)\b/i },
  { code: 'VN', name: 'Vietnam', re: /\b(vietnam|viet nam|ho chi minh|hanoi|hcmc)\b/i },
  { code: 'PH', name: 'Philippines', re: /\b(philippines|manila|makati|cebu|taguig)\b/i },
  { code: 'KR', name: 'South Korea', re: /\b(south korea|korea|seoul|busan)\b/i },
  { code: 'CN', name: 'China', re: /\b(china|beijing|shanghai|shenzhen|hangzhou|guangzhou|chengdu)\b/i },
  { code: 'AT', name: 'Austria', re: /\b(austria|vienna|linz|graz)\b/i },
  { code: 'SE', name: 'Sweden', re: /\b(sweden|stockholm|gothenburg|malmö|malmo)\b/i },
  { code: 'CH', name: 'Switzerland', re: /\b(switzerland|zurich|zürich|geneva|basel)\b/i },
  { code: 'NL', name: 'Netherlands', re: /\b(netherlands|amsterdam|rotterdam|utrecht)\b/i },
  { code: 'IE', name: 'Ireland', re: /\b(ireland|dublin|cork|galway)\b/i },
  { code: 'PL', name: 'Poland', re: /\b(poland|warsaw|krakow|wrocław|gdansk)\b/i },
  { code: 'PT', name: 'Portugal', re: /\b(portugal|lisbon|lisboa|porto)\b/i },
  { code: 'ES', name: 'Spain', re: /\b(spain|madrid|barcelona|valencia)\b/i },
  { code: 'IT', name: 'Italy', re: /\b(italy|milan|rome|turin)\b/i },
  { code: 'TW', name: 'Taiwan', re: /\b(taiwan|taipei)\b/i },
  { code: 'IL', name: 'Israel', re: /\b(israel|tel aviv)\b/i },
  { code: 'MX', name: 'Mexico', re: /\b(mexico|guadalajara)\b/i },
  { code: 'AR', name: 'Argentina', re: /\b(argentina|buenos aires)\b/i },
  { code: 'CO', name: 'Colombia', re: /\b(colombia|bogotá|bogota|medellín|medellin)\b/i },
  { code: 'NZ', name: 'New Zealand', re: /\b(new zealand|auckland|wellington)\b/i },
  { code: 'HK', name: 'Hong Kong', re: /\b(hong kong)\b/i },
  { code: 'ZA', name: 'South Africa', re: /\b(south africa|cape town|johannesburg)\b/i },
  { code: 'NG', name: 'Nigeria', re: /\b(nigeria|lagos)\b/i },
  { code: 'EG', name: 'Egypt', re: /\b(egypt|cairo)\b/i },
  { code: 'SA', name: 'Saudi Arabia', re: /\b(saudi arabia|riyadh|jeddah)\b/i },
  { code: 'TR', name: 'Turkey', re: /\b(turkey|türkiye|istanbul|ankara)\b/i },
  { code: 'CZ', name: 'Czechia', re: /\b(czechia|czech republic|prague)\b/i },
  { code: 'RO', name: 'Romania', re: /\b(romania|bucharest|cluj)\b/i },
  { code: 'DK', name: 'Denmark', re: /\b(denmark|copenhagen)\b/i },
  { code: 'NO', name: 'Norway', re: /\b(norway|oslo)\b/i },
  { code: 'FI', name: 'Finland', re: /\b(finland|helsinki)\b/i },
  { code: 'BE', name: 'Belgium', re: /\b(belgium|brussels)\b/i },
  { code: 'UA', name: 'Ukraine', re: /\b(ukraine|kyiv)\b/i },
];

const COUNTRY_NAMES = new Set([
  'india', 'usa', 'us', 'united states', 'uk', 'united kingdom', 'canada', 'germany', 'france', 'singapore',
  'uae', 'united arab emirates', 'australia', 'japan', 'brazil', 'indonesia', 'malaysia', 'vietnam', 'philippines',
  'south korea', 'korea', 'china', 'austria', 'sweden', 'switzerland', 'netherlands', 'ireland', 'poland', 'portugal',
  'spain', 'italy', 'taiwan', 'israel', 'mexico', 'argentina', 'colombia', 'new zealand', 'hong kong', 'south africa',
  'nigeria', 'egypt', 'saudi arabia', 'turkey', 'czechia', 'romania', 'denmark', 'norway', 'finland', 'belgium', 'ukraine',
  'europe', 'emea', 'apac', 'asia', 'latam', 'worldwide', 'anywhere',
]);

const GLOBAL_RE = /\b(worldwide|anywhere|global|international|europe|emea|apac|asia|latam|latin america|middle east|africa|north america|south america)\b/i;

function cityFrom(text: string, fallback: string): string {
  const first = text.split(/[;/|]/)[0].trim();
  if (!first || /^remote\b/i.test(first)) return fallback;
  const seg = first.split(',')[0].trim();
  if (!seg) return fallback;
  if (COUNTRY_NAMES.has(seg.toLowerCase())) {
    const next = text.split(/[;/|]/)[1]?.split(',')[0].trim();
    return next || fallback;
  }
  return seg;
}

function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

function parseLocation(raw: string, fallbackCity: string): { city: string; countryCode: string; country: string } {
  const text = (raw ?? '').replace(/\s+/g, ' ').trim();
  const emptyGeo = !text || /^(na|n\/a|none|unknown|unspecified)$/i.test(text);
  if (emptyGeo) return { city: fallbackCity, countryCode: 'WW', country: 'Worldwide' };
  const rule = COUNTRY_RULES.find((c) => c.re.test(text));
  let countryCode: string;
  let country: string;
  if (rule) {
    countryCode = rule.code;
    country = rule.name;
  } else if (GLOBAL_RE.test(text)) {
    countryCode = 'WW';
    const region = text.replace(/^remote\s*[-–—:(]?\s*/i, '').replace(/[)\s]+$/g, '').trim();
    country = !region || /\b(worldwide|anywhere|global|international)\b/i.test(region) ? 'Worldwide' : titleCase(region);
  } else {
    countryCode = 'XX';
    country = titleCase(text.split(/[;,/]/).pop()?.trim() || 'Other');
  }
  return { city: cityFrom(text, fallbackCity), countryCode, country };
}

interface JobSeed {
  id: string;
  title: string;
  company: string;
  source: string;
  sourceType: 'Direct' | 'Portal';
  reqId: string;
  applyUrl: string;
  location: string;
  workplace: Workplace;
  type?: EmploymentType;
  postedAt?: string | null;
  description: string;
  summaryHint?: string;
  salaryLabel?: string;
  city?: string;
  countryCode?: string;
  country?: string;
  fallbackCity?: string;
}

function buildJob(seed: JobSeed): Job {
  const hasCountry = seed.city !== undefined && seed.countryCode && seed.country;
  const loc = hasCountry
    ? { city: seed.city as string, countryCode: seed.countryCode as string, country: seed.country as string }
    : parseLocation(seed.location, seed.fallbackCity ?? (seed.workplace === 'Remote' ? 'Remote' : 'Multiple locations'));
  const title = seed.title.replace(/\s+/g, ' ').trim();
  const company = seed.company.replace(/\s+/g, ' ').trim();
  const description = seed.description.trim().slice(0, MAX_DESCRIPTION);
  const posted = seed.postedAt ? Date.parse(seed.postedAt) : NaN;
  return {
    id: seed.id,
    title,
    companyId: slugify(company),
    company,
    city: loc.city,
    countryCode: loc.countryCode,
    country: loc.country,
    workplace: seed.workplace,
    type: seed.type ?? 'Full-time',
    salaryLabel: seed.salaryLabel || 'Salary not listed',
    source: seed.source,
    sourceType: seed.sourceType,
    reqId: seed.reqId,
    postedAt: Number.isNaN(posted) ? new Date().toISOString() : new Date(posted).toISOString(),
    summary: summarize(seed.summaryHint || description, `${title} at ${company}${loc.country ? ` • ${loc.country}` : ''}.`, title),
    description,
    applyUrl: seed.applyUrl,
  };
}

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string };
  company_name?: string;
  first_published?: string | null;
  updated_at?: string | null;
}

const GREENHOUSE_BOARDS = [
  { token: 'coinbase', name: 'Coinbase' },
  { token: 'robinhood', name: 'Robinhood' },
  { token: 'reddit', name: 'Reddit' },
  { token: 'stripe', name: 'Stripe' },
  { token: 'toast', name: 'Toast' },
  { token: 'lyft', name: 'Lyft' },
  { token: 'duolingo', name: 'Duolingo' },
  { token: 'airbnb', name: 'Airbnb' },
];

async function fetchGreenhouse(): Promise<Job[]> {
  const boards = await Promise.allSettled(GREENHOUSE_BOARDS.map(async (board) => {
    const data = await fetchJson<{ jobs?: GhJob[] }>(`https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs?content=false`);
    const matches = (data.jobs ?? []).filter((j) => isMobileRole(j.title));
    return mapLimit(matches, 5, async (j) => {
      let description = '';
      try {
        const detail = await fetchJson<{ content?: string }>(`https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs/${j.id}?questions=false`);
        description = htmlToText(detail.content ?? '');
      } catch {
        /* keep the listing even when the full description cannot be loaded */
      }
      const location = j.location?.name ?? '';
      return buildJob({
        id: `gh-${board.token}-${j.id}`,
        title: j.title,
        company: j.company_name || board.name,
        source: 'Greenhouse',
        sourceType: 'Direct',
        reqId: String(j.id),
        applyUrl: j.absolute_url,
        location,
        workplace: workplaceFrom(location),
        type: typeFromTitle(j.title),
        postedAt: j.first_published ?? j.updated_at,
        description,
      });
    });
  }));
  if (boards.every((b) => b.status === 'rejected')) throw new Error('Boards unreachable');
  return boards.flatMap((b) => (b.status === 'fulfilled' ? b.value : []));
}

interface LeverPosting {
  text: string;
  description?: string;
  descriptionPlain?: string;
  lists?: Array<{ text?: string; content?: string }>;
  categories?: { location?: string; allLocations?: string[]; commitment?: string };
  createdAt?: number;
  hostedUrl?: string;
  applyUrl?: string;
  workplaceType?: string;
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
}

const LEVER_BOARDS = [{ token: 'safe', name: 'Safe Security' }];

async function fetchLever(): Promise<Job[]> {
  const boards = await Promise.allSettled(LEVER_BOARDS.map(async (board) => {
    const postings = await fetchJson<LeverPosting[]>(`https://api.lever.co/v0/postings/${board.token}?mode=json`);
    return postings.filter((p) => isMobileRole(p.text)).map((p) => {
      const location = p.categories?.location ?? p.categories?.allLocations?.join('; ') ?? '';
      const html = [
        p.description ?? '',
        ...(p.lists ?? []).map((l) => `<h3>${l.text ?? ''}</h3>${l.content ?? ''}`),
      ].join('');
      const description = htmlToText(html) || plainToText(p.descriptionPlain ?? '');
      const salary = p.salaryRange
        ? formatSalary(p.salaryRange.min, p.salaryRange.max, p.salaryRange.currency, p.salaryRange.interval)
        : '';
      const uuid = p.hostedUrl?.split('/').pop() ?? '';
      return buildJob({
        id: `lever-${board.token}-${uuid || p.text}`,
        title: p.text,
        company: board.name,
        source: 'Lever',
        sourceType: 'Direct',
        reqId: uuid ? uuid.slice(0, 8) : 'Lever',
        applyUrl: p.applyUrl ?? p.hostedUrl ?? '',
        location,
        workplace: mapWorkplace(p.workplaceType, location),
        type: p.categories?.commitment ? mapType(p.categories.commitment) : typeFromTitle(p.text),
        postedAt: p.createdAt ? new Date(p.createdAt).toISOString() : null,
        description,
        summaryHint: plainToText(p.descriptionPlain ?? ''),
        salaryLabel: salary,
      });
    });
  }));
  if (boards.every((b) => b.status === 'rejected')) throw new Error('Boards unreachable');
  return boards.flatMap((b) => (b.status === 'fulfilled' ? b.value : []));
}

interface SrPosting {
  id: string;
  name: string;
  releasedDate?: string;
  location?: { city?: string; country?: string; remote?: boolean; hybrid?: boolean; fullLocation?: string };
  typeOfEmployment?: { label?: string };
}

interface SrSection { title?: string; text?: string }

interface SrDetail extends SrPosting {
  applyUrl?: string;
  postingUrl?: string;
  jobAd?: { sections?: Record<string, SrSection> };
}

const SMART_RECRUITERS_BOARDS = [{ id: 'Grab', name: 'Grab' }];

async function fetchSmartRecruiters(): Promise<Job[]> {
  const boards = await Promise.allSettled(SMART_RECRUITERS_BOARDS.map(async (board) => {
    const base = `https://api.smartrecruiters.com/v1/companies/${board.id}/postings`;
    const first = await fetchJson<{ content?: SrPosting[]; totalFound?: number }>(`${base}?limit=100&offset=0`);
    const total = first.totalFound ?? first.content?.length ?? 0;
    const pageCount = Math.ceil(total / 100);
    const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) =>
      fetchJson<{ content?: SrPosting[] }>(`${base}?limit=100&offset=${(i + 1) * 100}`)));
    const all = [first, ...rest].flatMap((p) => p.content ?? []);
    const matches = all.filter((p) => isMobileRole(p.name));
    return mapLimit(matches, 5, async (p) => {
      let detail: SrDetail | null = null;
      try {
        detail = await fetchJson<SrDetail>(`${base}/${p.id}`);
      } catch {
        /* fall back to the listing fields */
      }
      const src = detail ?? p;
      const countryCodeRaw = (src.location?.country ?? '').toUpperCase();
      const countryCode = /^[A-Z]{2}$/.test(countryCodeRaw) ? countryCodeRaw : '';
      const country = countryCode ? countryName(countryCode) : '';
      const remote = Boolean(src.location?.remote);
      const hybrid = Boolean(src.location?.hybrid);
      const sections = detail?.jobAd?.sections ?? {};
      const description = ['jobDescription', 'qualifications', 'additionalInformation', 'companyDescription']
        .map((key) => sections[key])
        .filter((s): s is SrSection => Boolean(s?.text))
        .map((s) => (s.title ? `${s.title}\n${htmlToText(s.text ?? '')}` : htmlToText(s.text ?? '')))
        .join('\n\n');
      const location = [src.location?.city, country].filter(Boolean).join(', ') || src.location?.fullLocation || '';
      return buildJob({
        id: `sr-${board.id.toLowerCase()}-${p.id}`,
        title: src.name,
        company: board.name,
        source: 'SmartRecruiters',
        sourceType: 'Direct',
        reqId: p.id,
        applyUrl: detail?.applyUrl ?? detail?.postingUrl ?? `https://jobs.smartrecruiters.com/${board.id}/${p.id}`,
        location,
        workplace: remote ? 'Remote' : hybrid ? 'Hybrid' : 'On-site',
        type: src.typeOfEmployment?.label ? mapType(src.typeOfEmployment.label) : typeFromTitle(src.name),
        postedAt: src.releasedDate,
        description,
        summaryHint: htmlToText(sections.jobDescription?.text ?? ''),
        ...(countryCode ? { city: src.location?.city || (remote ? 'Remote' : 'Multiple locations'), countryCode, country } : {}),
      });
    });
  }));
  if (boards.every((b) => b.status === 'rejected')) throw new Error('Boards unreachable');
  return boards.flatMap((b) => (b.status === 'fulfilled' ? b.value : []));
}

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo?: string;
  jobType?: string[];
  pubDate?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  annualSalaryMin?: number | string | null;
  annualSalaryMax?: number | string | null;
  salaryCurrency?: string;
  salaryPeriod?: string;
}

const JOBICY_TAGS = ['marketing', 'business', 'design', 'finance', 'customer-support', 'hr', 'healthcare', 'data-science', 'dev', 'management'];

async function fetchJobicy(): Promise<Job[]> {
  const pages = await Promise.all(JOBICY_TAGS.map((tag) =>
    fetchJson<{ jobs?: JobicyJob[] }>(`https://jobicy.com/api/v2/remote-jobs?count=50&tag=${tag}`)));
  const seen = new Set<number>();
  const jobs: Job[] = [];
  for (const page of pages) {
    for (const j of page.jobs ?? []) {
      if (seen.has(j.id) || !isMobileRole(j.jobTitle)) continue;
      seen.add(j.id);
      const description = htmlToText(j.jobDescription ?? '');
      const salary = formatSalary(j.annualSalaryMin, j.annualSalaryMax, j.salaryCurrency, j.salaryPeriod);
      jobs.push(buildJob({
        id: `jobicy-${j.id}`,
        title: j.jobTitle,
        company: j.companyName,
        source: 'Jobicy',
        sourceType: 'Portal',
        reqId: String(j.id),
        applyUrl: j.url,
        location: j.jobGeo ?? '',
        fallbackCity: 'Remote',
        workplace: 'Remote',
        type: mapType((j.jobType ?? [])[0] ?? j.jobTitle),
        postedAt: j.pubDate,
        description,
        summaryHint: j.jobExcerpt || description,
        salaryLabel: salary,
      }));
    }
  }
  return jobs;
}

interface Fetcher {
  id: string;
  name: string;
  kind: 'Direct' | 'Portal';
  detail: string;
  run: () => Promise<Job[]>;
}

async function fetchRemotive(): Promise<Job[]> {
  const data = await fetchJson<{ jobs?: Array<{ id: number; url: string; title: string; company_name: string; candidate_required_location?: string; job_type?: string; publication_date?: string; description?: string; salary?: string }> }>('https://remotive.com/api/remote-jobs?limit=100');
  return (data.jobs ?? []).map((j) => buildJob({
    id: `remotive-${j.id}`,
    title: j.title,
    company: j.company_name,
    source: 'Remotive',
    sourceType: 'Portal',
    reqId: String(j.id),
    applyUrl: j.url,
    location: j.candidate_required_location ?? 'Remote',
    fallbackCity: 'Remote',
    workplace: 'Remote',
    type: mapType(j.job_type ?? j.title),
    postedAt: j.publication_date,
    description: htmlToText(j.description ?? ''),
    salaryLabel: j.salary || 'Salary not listed',
  }));
}

async function fetchArbeitnow(): Promise<Job[]> {
  const data = await fetchJson<{ data?: Array<{ slug: string; company_name: string; title: string; description: string; remote: boolean; url: string; tags?: string[]; created_at: number; location?: string }> }>('https://www.arbeitnow.com/api/job-board-api');
  return (data.data ?? []).map((j) => buildJob({
    id: `arbeitnow-${j.slug}`,
    title: j.title,
    company: j.company_name,
    source: 'Arbeitnow',
    sourceType: 'Portal',
    reqId: j.slug.slice(0, 8),
    applyUrl: j.url,
    location: j.location ?? (j.remote ? 'Remote' : ''),
    fallbackCity: j.remote ? 'Remote' : 'Multiple locations',
    workplace: j.remote ? 'Remote' : 'On-site',
    type: typeFromTitle(j.title),
    postedAt: new Date(j.created_at * 1000).toISOString(),
    description: htmlToText(j.description ?? ''),
  }));
}

const FETCHERS: Fetcher[] = [
  { id: 'greenhouse', name: 'Greenhouse', kind: 'Direct', detail: `${GREENHOUSE_BOARDS.length} company career boards`, run: fetchGreenhouse },
  { id: 'lever', name: 'Lever', kind: 'Direct', detail: LEVER_BOARDS.map((b) => b.name).join(', '), run: fetchLever },
  { id: 'smartrecruiters', name: 'SmartRecruiters', kind: 'Direct', detail: SMART_RECRUITERS_BOARDS.map((b) => b.name).join(', '), run: fetchSmartRecruiters },
  { id: 'jobicy', name: 'Jobicy', kind: 'Portal', detail: 'Remote jobs across industries', run: fetchJobicy },
  { id: 'remotive', name: 'Remotive', kind: 'Portal', detail: 'Remote jobs worldwide', run: fetchRemotive },
  { id: 'arbeitnow', name: 'Arbeitnow', kind: 'Portal', detail: 'Jobs in Europe and remote', run: fetchArbeitnow },
];

function errorText(reason: unknown): string {
  if (reason instanceof Error) {
    if (reason.name === 'AbortError') return 'Timed out';
    if (reason.name === 'TypeError') return 'Network error';
    return reason.message || 'Unavailable';
  }
  return 'Unavailable';
}

export async function fetchLiveJobs(): Promise<JobsSnapshot> {
  const settled = await Promise.allSettled(FETCHERS.map((f) => f.run()));
  const sources: SourceResult[] = [];
  const all: Job[] = [];
  settled.forEach((result, i) => {
    const f = FETCHERS[i];
    if (result.status === 'fulfilled') {
      all.push(...result.value);
      sources.push({ id: f.id, name: f.name, kind: f.kind, detail: f.detail, count: result.value.length, ok: true });
    } else {
      sources.push({ id: f.id, name: f.name, kind: f.kind, detail: f.detail, count: 0, ok: false, error: errorText(result.reason) });
    }
  });
  if (sources.every((s) => !s.ok)) throw new Error('All job sources failed');
  // Dedup by normalized apply URL, then (company + title)
  const seen = new Set<string>();
  const jobs: Job[] = [];
  for (const j of all) {
    const key = normalizeJobUrl(j.applyUrl) || `${j.company.toLowerCase()}::${j.title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    jobs.push(j);
  }
  return { fetchedAt: Date.now(), jobs, sources };
}

export function normalizeJobUrl(url: string): string {
  try {
    const u = new URL(url);
    ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gh_src','ref','source'].forEach((p) => u.searchParams.delete(p));
    return u.toString().toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

export function freshnessLabel(postedAt: string): string {
  const days = Math.floor((Date.now() - Date.parse(postedAt)) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return '1d ago';
  if (days < 7) return `${days}d ago`;
  if (days < 14) return 'This week';
  return `${Math.floor(days / 7)}w ago`;
}

export function readJobsCache(): JobsSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(JOBS_CACHE_KEY);
    if (!raw) return null;
    const snapshot = JSON.parse(raw) as Partial<JobsSnapshot>;
    if (typeof snapshot.fetchedAt !== 'number' || !Array.isArray(snapshot.jobs) || !Array.isArray(snapshot.sources)) return null;
    return { fetchedAt: snapshot.fetchedAt, jobs: snapshot.jobs, sources: snapshot.sources };
  } catch {
    return null;
  }
}

export function writeJobsCache(snapshot: JobsSnapshot): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(JOBS_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage full or unavailable: keep the snapshot in memory */
  }
}

export function jobsTtlMs(mode: Settings['portalSync']): number {
  if (mode === 'Daily') return 24 * 3600_000;
  if (mode === 'Manual') return Number.POSITIVE_INFINITY;
  return 6 * 3600_000;
}

export function daysAgo(iso: string): number {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return 0;
  return Math.max(0, Math.floor((Date.now() - time) / 86400000));
}

export function syncedAgo(timestamp: number): string {
  if (!timestamp) return 'Not synced yet';
  const minutes = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

export function companyFromJobs(jobs: Job[], companyId: string): Company | undefined {
  const list = jobs.filter((j) => j.companyId === companyId);
  if (!list.length) return undefined;
  const sources = Array.from(new Set(list.map((j) => j.source)));
  const places = Array.from(new Set(list.map((j) => (j.city === 'Remote' ? `Remote (${j.country})` : `${j.city}, ${j.country}`))));
  return {
    id: companyId,
    name: list[0].company,
    hq: places.slice(0, 2).join(' • ') + (places.length > 2 ? ` +${places.length - 2} more` : ''),
    about: `${list[0].company} has ${list.length} live mobile role${list.length === 1 ? '' : 's'} listed through ${sources.join(', ')}.`,
    sources,
    sourceType: list.some((j) => j.sourceType === 'Direct') ? 'Direct' : 'Portal',
  };
}
