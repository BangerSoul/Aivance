import type {
  AppState, CoachFocus, Country, Milestone, Profile, ResumeVersion, Settings, Track,
} from '../types';

export const APP_VERSION = '1.4.2';

export const COUNTRIES: Country[] = [
  { code: 'IN', name: 'India', currency: 'INR', symbol: '₹', hub: 'Bengaluru / Remote', band: '₹42L – ₹68L', min: 4200000, max: 6800000 },
  { code: 'US', name: 'United States', currency: 'USD', symbol: '$', hub: 'Remote / Hybrid', band: '$160K – $220K', min: 160000, max: 220000 },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', symbol: '£', hub: 'London / Remote', band: '£90K – £125K', min: 90000, max: 125000 },
  { code: 'CA', name: 'Canada', currency: 'CAD', symbol: 'C$', hub: 'Toronto / Remote', band: 'C$130K – C$170K', min: 130000, max: 170000 },
  { code: 'DE', name: 'Germany', currency: 'EUR', symbol: '€', hub: 'Berlin / Munich', band: '€78K – €98K', min: 78000, max: 98000 },
  { code: 'FR', name: 'France', currency: 'EUR', symbol: '€', hub: 'Paris / Remote', band: '€62K – €78K', min: 62000, max: 78000 },
  { code: 'SG', name: 'Singapore', currency: 'SGD', symbol: 'S$', hub: 'APAC Hub', band: 'S$130K – S$165K', min: 130000, max: 165000 },
  { code: 'AE', name: 'UAE', currency: 'AED', symbol: 'AED ', hub: 'Dubai / Abu Dhabi', band: 'AED 320K – AED 420K', min: 320000, max: 420000 },
  { code: 'AU', name: 'Australia', currency: 'AUD', symbol: 'A$', hub: 'Sydney / Remote', band: 'A$150K – A$185K', min: 150000, max: 185000 },
  { code: 'JP', name: 'Japan', currency: 'JPY', symbol: '¥', hub: 'Tokyo / Remote', band: '¥9M – ¥13M', min: 9000000, max: 13000000 },
  { code: 'BR', name: 'Brazil', currency: 'BRL', symbol: 'R$', hub: 'São Paulo / Remote', band: 'R$280K – R$360K', min: 280000, max: 360000 },
];

export const countryByCode = (code: string) => COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];

const SEED_RESUMES: ResumeVersion[] = [
  {
    id: 'res-v32', name: 'Staff Android — v3.2', role: 'Staff Android Engineer',
    summary: 'Staff-level Android Engineer with 6+ years architecting Jetpack Compose apps and offline-first Room sync engines for fintech and healthcare products. Strong Kotlin Coroutines, Flow and MVVM background with a bias for reliable releases.',
    skills: ['Kotlin', 'Jetpack Compose', 'Coroutines', 'Flow', 'Room', 'MVVM', 'CI/CD', 'Unit Testing', 'Retrofit', 'Gradle'],
    experience: [
      { role: 'Lead Android Engineer', company: 'PayFlow', period: '2022 – 2026', bullets: ['Reduced cold start by 34% and migrated 18 screens to Jetpack Compose.', 'Built an offline-first Room sync engine with retry queues and conflict handling for 2M+ monthly users.', 'Introduced modular Gradle builds and CI/CD release trains, cutting build time by 41%.'] },
      { role: 'Senior Android Engineer', company: 'MediCare Labs', period: '2020 – 2022', bullets: ['Shipped bedside clinical tablet workflows with Kotlin Coroutines and Flow.', 'Added unit testing and crash-free release gates across 6 squads.'] },
    ],
    education: 'B.E. Computer Science, BMS College of Engineering, 2020',
    updatedAt: '2026-12-24T10:00:00.000Z',
  },
  {
    id: 'res-v31', name: 'Senior Android — v3.1 (Razorpay)', role: 'Senior Android Developer',
    summary: 'Senior Android Developer with 4+ years building Kotlin payment flows, Jetpack Compose checkout screens and reliable offline caching.',
    skills: ['Kotlin', 'Jetpack Compose', 'Coroutines', 'Room', 'MVVM', 'Retrofit', 'Unit Testing'],
    experience: [
      { role: 'Senior Android Engineer', company: 'PayFlow', period: '2021 – 2026', bullets: ['Built payment checkout flows in Jetpack Compose with a 24% conversion lift.', 'Hardened SDK security with encryption and Tokenised payments.'] },
    ],
    education: 'B.E. Computer Science, BMS College of Engineering, 2020',
    updatedAt: '2026-11-12T10:00:00.000Z',
  },
  {
    id: 'res-v30', name: 'Mobile Platform — v3.0 (General)', role: 'Mobile Platform Engineer',
    summary: 'Mobile Platform Engineer focused on Android architecture, Gradle build systems, Kotlin and developer experience.',
    skills: ['Kotlin', 'Gradle', 'CI/CD', 'Jetpack Compose', 'Unit Testing', 'Coroutines'],
    experience: [
      { role: 'Android Engineer', company: 'PayFlow', period: '2019 – 2026', bullets: ['Maintained Gradle build tooling and Compose design system components.', 'Automated release checks with CI/CD pipelines.'] },
    ],
    education: 'B.E. Computer Science, BMS College of Engineering, 2020',
    updatedAt: '2026-10-01T10:00:00.000Z',
  },
];

export const ROADMAPS: Record<Track, { label: string; milestones: Milestone[] }> = {
  mobile: {
    label: 'Mobile / Android',
    milestones: [
      { id: 'rm-m1', title: 'Compose Performance & Recomposition', detail: 'Build a Baseline Profiles benchmark and measure recomposition hotspots.', skills: ['Jetpack Compose', 'Baseline Profiles', 'Performance'], project: 'Profile and speed up a 20-screen Compose feed.', duration: '3h 20m' },
      { id: 'rm-m2', title: 'Multi-Module Gradle & Dependency Graph', detail: 'Learn convention plugins and API/impl module separation.', skills: ['Gradle', 'Convention Plugins', 'Modular Architecture'], project: 'Split a clinical health app into 5 feature modules.', duration: '4h 10m' },
      { id: 'rm-m3', title: 'Mobile System Design Interviews', detail: 'Practice offline-first sync, conflict resolution and caching trade-offs.', skills: ['System Design', 'Offline-First', 'Room'], project: 'Whiteboard an offline-first clinical sync engine.', duration: '45m' },
      { id: 'rm-m4', title: 'Staff-Level Leadership & Code Reviews', detail: 'Run architecture reviews, write decision records and mentor engineers.', skills: ['Technical Leadership', 'RFC Writing', 'Mentoring'], project: 'Write an RFC and run a mock design review.', duration: '2h 30m' },
      { id: 'rm-m5', title: 'Accessibility, Security & Release Reliability', detail: 'WCAG accessibility, PII encryption and crash-free release standards.', skills: ['WCAG Accessibility', 'Encryption', 'CI/CD'], project: 'Audit an app with Accessibility Scanner and fix 10 issues.', duration: '3h' },
    ],
  },
  product: {
    label: 'Product Lead',
    milestones: [
      { id: 'rm-p1', title: 'Customer Discovery & Problem Framing', detail: 'Run five problem interviews and write a crisp problem statement.', skills: ['User Research', 'Problem Framing'], project: 'Interview 5 users and map their jobs-to-be-done.', duration: '3h' },
      { id: 'rm-p2', title: 'Metrics, North Star & Experiment Design', detail: 'Define a North Star metric, guardrail metrics and an A/B test.', skills: ['Product Analytics', 'A/B Testing'], project: 'Write an experiment brief for a checkout change.', duration: '2h 30m' },
      { id: 'rm-p3', title: 'Roadmap & Stakeholder Communication', detail: 'Turn strategy into a sequenced, outcome-led roadmap.', skills: ['Roadmapping', 'Communication'], project: 'Present a 6-month roadmap to a mock leadership team.', duration: '2h' },
      { id: 'rm-p4', title: 'Pricing, Packaging & Business Model', detail: 'Model pricing tiers and unit economics for a SaaS product.', skills: ['Pricing', 'Unit Economics'], project: 'Build a pricing model in a spreadsheet.', duration: '2h 45m' },
      { id: 'rm-p5', title: 'Product Case Interview Practice', detail: 'Practice product sense, execution and strategy cases.', skills: ['Product Sense', 'Interviewing'], project: 'Record 3 timed mock product case answers.', duration: '1h 30m' },
    ],
  },
  ai: {
    label: 'AI / ML',
    milestones: [
      { id: 'rm-a1', title: 'LLM Application Foundations', detail: 'Learn prompting, evaluation and retrieval-augmented generation.', skills: ['LLM Applications', 'Prompt Engineering'], project: 'Build a RAG assistant over your own notes.', duration: '4h' },
      { id: 'rm-a2', title: 'Embeddings & Vector Search', detail: 'Store, chunk and retrieve documents with a vector index.', skills: ['Embeddings', 'Vector Search'], project: 'Add semantic search to a document app.', duration: '3h' },
      { id: 'rm-a3', title: 'Evaluation & Guardrails', detail: 'Design offline evals, safety checks and fallback paths.', skills: ['Evaluation', 'Guardrails'], project: 'Write a 30-case eval suite and score a model.', duration: '2h 30m' },
      { id: 'rm-a4', title: 'AI System Design Interview', detail: 'Practice designing ML-backed products with latency and cost budgets.', skills: ['System Design', 'Model Serving'], project: 'Whiteboard a resume-matching service.', duration: '1h' },
      { id: 'rm-a5', title: 'MLOps & Production Monitoring', detail: 'Track drift, cost, latency and quality in production.', skills: ['MLOps', 'Observability'], project: 'Add dashboards for latency and eval quality.', duration: '3h 15m' },
    ],
  },
  frontend: {
    label: 'Frontend / Design Systems',
    milestones: [
      { id: 'rm-f1', title: 'Design Tokens & Theming', detail: 'Build a token pipeline for color, type and spacing.', skills: ['Design Tokens', 'CSS Architecture'], project: 'Create a themeable token set for a component library.', duration: '2h 30m' },
      { id: 'rm-f2', title: 'Accessible Component Library', detail: 'Build keyboard-friendly, WCAG-compliant components.', skills: ['WCAG Accessibility', 'React', 'Component Design'], project: 'Ship 8 accessible components with tests.', duration: '4h' },
      { id: 'rm-f3', title: 'Web Performance Engineering', detail: 'Measure and fix Core Web Vitals on a real app.', skills: ['Web Performance', 'Profiling'], project: 'Raise Lighthouse performance above 95.', duration: '3h' },
      { id: 'rm-f4', title: 'Frontend System Design', detail: 'Practice designing large frontend apps and state architecture.', skills: ['System Design', 'State Management'], project: 'Whiteboard a real-time dashboard architecture.', duration: '1h 15m' },
      { id: 'rm-f5', title: 'Portfolio & Frontend Interview Loop', detail: 'Polish case studies and practice live coding.', skills: ['Portfolio', 'Interviewing'], project: 'Record 2 mock frontend interviews.', duration: '2h' },
    ],
  },
};

export interface InterviewQuestion {
  id: string;
  coachFocus: CoachFocus;
  role: string;
  prompt: string;
  keyPoints: string[];
}

export const QUESTIONS: InterviewQuestion[] = [
  { id: 'q-sd-1', coachFocus: 'System Design', role: 'Staff Android', prompt: 'How would you design an offline-first sync engine on Android that resolves conflicts safely?', keyPoints: ['Room', 'WorkManager', 'idempotency', 'conflict', 'timestamp', 'sync', 'offline', 'merge', 'backoff', 'audit'] },
  { id: 'q-sd-2', coachFocus: 'System Design', role: 'Senior Android', prompt: 'How would you architect a payment checkout SDK so retries never double-charge a merchant?', keyPoints: ['idempotency', 'queue', 'retry', 'encryption', 'state machine', 'token', 'coroutine', 'test'] },
  { id: 'q-sd-3', coachFocus: 'System Design', role: 'Staff Android', prompt: 'Design a real-time order tracking screen that stays responsive on flaky networks.', keyPoints: ['Flow', 'cache', 'Room', 'WebSocket', 'backoff', 'offline', 'recompose', 'state'] },
  { id: 'q-beh-1', coachFocus: 'Behavioral (STAR)', role: 'Staff Android', prompt: 'Tell me about a time you disagreed with a senior engineer on architecture. How did you resolve it?', keyPoints: ['situation', 'task', 'action', 'result', 'data', 'prototype', 'trade-off', 'feedback'] },
  { id: 'q-beh-2', coachFocus: 'Behavioral (STAR)', role: 'Senior Android', prompt: 'Describe a production incident you owned end-to-end. What did you change afterwards?', keyPoints: ['situation', 'root cause', 'mitigation', 'postmortem', 'action', 'result', 'metric', 'prevention'] },
  { id: 'q-beh-3', coachFocus: 'Behavioral (STAR)', role: 'Staff Android', prompt: 'How have you mentored engineers and raised the technical bar of a team?', keyPoints: ['mentor', 'review', 'growth', 'standard', 'action', 'result', 'feedback', 'pairing'] },
  { id: 'q-kt-1', coachFocus: 'Kotlin & Compose', role: 'Senior Kotlin', prompt: 'Explain recomposition in Jetpack Compose and how you would fix a janky list.', keyPoints: ['recomposition', 'stability', 'remember', 'derivedStateOf', 'LazyColumn', 'key', 'skip', 'baseline profile', 'immutable'] },
  { id: 'q-kt-2', coachFocus: 'Kotlin & Compose', role: 'Senior Kotlin', prompt: 'What are structured concurrency and cancellation in Kotlin Coroutines? Give a production example.', keyPoints: ['scope', 'cancellation', 'supervisor', 'dispatcher', 'exception', 'Flow', 'repeatOnLifecycle', 'structured'] },
  { id: 'q-kt-3', coachFocus: 'Kotlin & Compose', role: 'Staff Mobile', prompt: 'How would you design a Room + Flow repository that stays correct under concurrent writes?', keyPoints: ['Room', 'Flow', 'transaction', 'dao', 'single source of truth', 'conflict', 'Flow', 'distinctUntilChanged', 'test'] },
];

const DEFAULT_PROFILE: Profile = {
  name: 'Aarav Mehta',
  email: 'aarav.mehta@devmail.in',
  phone: '+91 98765 43210',
  targetRole: 'Staff Android Engineer',
  track: 'mobile',
  location: 'Bengaluru / Remote (India)',
  countryCode: 'IN',
  skills: ['Kotlin', 'Jetpack Compose', 'Coroutines', 'Room', 'MVVM', 'CI/CD', 'Unit Testing'],
  github: 'github.com/aaravmehta',
  linkedin: 'linkedin.com/in/aaravmehta',
  experienceYears: 6,
  noticePeriod: '30 days',
  workAuth: 'India + Global Remote',
  availability: 'Immediate',
};

const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  lang: 'en',
  countryCode: 'IN',
  aiProvider: 'local',
  aiKey: '',
  aiModel: '',
  aiBaseUrl: '',
  hideAds: false,
  extensionCapture: true,
  followUpNotifications: false,
  followUpDays: 14,
  portalSync: '6h',
  outreachProvider: 'Gmail',
  senderEmail: 'aarav.mehta@devmail.in',
};

export function createInitialState(): AppState {
  return {
    profile: { ...DEFAULT_PROFILE },
    settings: { ...DEFAULT_SETTINGS },
    savedJobIds: [],
    pipeline: [],
    resumes: SEED_RESUMES.map((r) => ({ ...r })),
    activeResumeId: 'res-v32',
    roadmapDone: ['rm-m1'],
    letters: [],
    chat: [
      { id: 'c-welcome', role: 'assistant', content: 'Hi Aarav — I am wired to your resume, pipeline and live job feeds. Ask me about your ATS match, open roles, your next roadmap step, or interview prep.', ts: Date.now() - 60000 },
    ],
    interview: { focus: 'System Design', targetMin: 2, qIndex: 0, answers: {}, feedback: {}, starStories: [], savedAnswers: [] },
    interviewLog: [],
  };
}
