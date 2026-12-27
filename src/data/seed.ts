import type {
  AppState, CareerField, CoachFocus, Country, Profile, Settings,
} from '../types';
import { FIELD_ROLE_PRESETS, ROADMAPS_BY_FIELD, templateForField } from '../lib/careers';

export const APP_VERSION = '2.0.0';

export const COUNTRIES: Country[] = [
  { code: 'IN', name: 'India', currency: 'INR', symbol: '₹', hub: 'Bengaluru / Remote', band: 'Market rate', min: 0, max: 0 },
  { code: 'US', name: 'United States', currency: 'USD', symbol: '$', hub: 'Remote / Hybrid', band: 'Market rate', min: 0, max: 0 },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', symbol: '£', hub: 'London / Remote', band: 'Market rate', min: 0, max: 0 },
  { code: 'CA', name: 'Canada', currency: 'CAD', symbol: 'C$', hub: 'Toronto / Remote', band: 'Market rate', min: 0, max: 0 },
  { code: 'DE', name: 'Germany', currency: 'EUR', symbol: '€', hub: 'Berlin / Munich', band: 'Market rate', min: 0, max: 0 },
  { code: 'FR', name: 'France', currency: 'EUR', symbol: '€', hub: 'Paris / Remote', band: 'Market rate', min: 0, max: 0 },
  { code: 'SG', name: 'Singapore', currency: 'SGD', symbol: 'S$', hub: 'APAC Hub', band: 'Market rate', min: 0, max: 0 },
  { code: 'AE', name: 'UAE', currency: 'AED', symbol: 'AED ', hub: 'Dubai / Abu Dhabi', band: 'Market rate', min: 0, max: 0 },
  { code: 'AU', name: 'Australia', currency: 'AUD', symbol: 'A$', hub: 'Sydney / Remote', band: 'Market rate', min: 0, max: 0 },
  { code: 'JP', name: 'Japan', currency: 'JPY', symbol: '¥', hub: 'Tokyo / Remote', band: 'Market rate', min: 0, max: 0 },
  { code: 'BR', name: 'Brazil', currency: 'BRL', symbol: 'R$', hub: 'São Paulo / Remote', band: 'Market rate', min: 0, max: 0 },
];

export const countryByCode = (code: string) => COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];

const DEFAULT_PROFILE: Profile = {
  name: '',
  email: '',
  phone: '',
  targetRole: '',
  careerStage: 'student',
  careerField: 'business',
  location: '',
  countryCode: 'IN',
  skills: [],
  portfolioUrl: '',
  linkedin: '',
  experienceYears: 0,
  noticePeriod: '',
  workAuth: '',
  availability: '',
  targetLocations: [],
  workModes: ['Remote'],
};

const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  lang: 'en',
  countryCode: 'IN',
  aiProvider: 'local',
  aiKey: '',
  aiModel: '',
  aiBaseUrl: '',
  extensionCapture: true,
  followUpNotifications: false,
  savedSearchNotifications: false,
  followUpDays: 14,
  portalSync: '6h',
  resumeTemplate: 'Corporate',
  advancedAiEnabled: false,
};

export function createInitialState(): AppState {
  return createInitialStateClean();
}

// fix chat message shape (SyncMeta)
export function createInitialStateClean(): AppState {
  const now = new Date().toISOString();
  return {
    profile: { ...DEFAULT_PROFILE },
    settings: { ...DEFAULT_SETTINGS },
    savedJobIds: [],
    savedSearches: [],
    pipeline: [],
    resumes: [],
    activeResumeId: '',
    roadmapDone: [],
    letters: [],
    chat: [
      { id: 'c-welcome', role: 'assistant', content: 'Hi! I am your career companion. Add your resume and target roles to get started.', ts: Date.now() - 60000, updatedAt: now, syncStatus: 'local' },
    ],
    interview: { focus: 'Core Role Skills', targetMin: 2, qIndex: 0, answers: {}, feedback: {}, starStories: [], savedAnswers: [] },
    interviewLog: [],
  };
}

// Override createInitialState to clean version
export function createInitialState2(): AppState {
  return createInitialStateClean();
}

export function createSampleState(field: CareerField = 'business'): AppState {
  const base = createInitialStateClean();
  const role = (FIELD_ROLE_PRESETS[field] ?? [])[0] ?? 'Professional';
  const now = new Date().toISOString();
  return {
    ...base,
    profile: {
      ...base.profile,
      name: 'Sample User',
      email: 'sample@example.com',
      targetRole: role,
      careerStage: 'early',
      careerField: field,
      location: 'Remote',
      countryCode: 'IN',
      skills: ['Communication', 'Problem Solving', 'Project Management'],
      experienceYears: 2,
    },
    settings: { ...base.settings, onboarded: true, resumeTemplate: templateForField(field) },
    resumes: [
      {
        id: 'res-sample-1',
        name: `${role} Resume`,
        role,
        summary: `Motivated ${role.toLowerCase()} with hands-on experience delivering results across cross-functional teams.`,
        skills: ['Communication', 'Problem Solving', 'Project Management', 'Data Analysis'],
        experience: [
          { role, company: 'Acme Corp', period: '2022 – 2025', bullets: ['Delivered projects on time and within budget.', 'Improved team efficiency by 20%.'] },
        ],
        education: 'B.A. / B.Sc., 2022',
        updatedAt: now,
        syncStatus: 'local',
        template: templateForField(field),
      },
    ],
    activeResumeId: 'res-sample-1',
    chat: [{ id: 'c-welcome', role: 'assistant', content: `Hi! I loaded a sample ${role} profile. Explore jobs, tailor your resume, and try interview prep.`, ts: Date.now(), updatedAt: now, syncStatus: 'local' }],
  };
}

// Back-compat alias
export const createInitialStateExport = createInitialStateClean;

export interface InterviewQuestion {
  id: string;
  coachFocus: CoachFocus;
  role: string;
  prompt: string;
  keyPoints: string[];
}

export const QUESTIONS: InterviewQuestion[] = [
  { id: 'q-core-1', coachFocus: 'Core Role Skills', role: 'General', prompt: 'Walk me through your most relevant experience for this role.', keyPoints: ['experience', 'skills', 'impact', 'metrics'] },
  { id: 'q-beh-1', coachFocus: 'Behavioral (STAR)', role: 'General', prompt: 'Tell me about a time you overcame a challenge at work.', keyPoints: ['situation', 'task', 'action', 'result'] },
  { id: 'q-case-1', coachFocus: 'Problem Solving & Cases', role: 'General', prompt: 'How would you approach a problem with limited information?', keyPoints: ['clarify', 'assumptions', 'approach', 'trade-offs'] },
];

export const ROADMAPS = ROADMAPS_BY_FIELD;

export const MILESTONES_BY_FIELD = ROADMAPS_BY_FIELD;

// Keep old ROADMAPS export shape for any consumers expecting Record<Track,...>
export const ROADMAPS_LEGACY = ROADMAPS_BY_FIELD;