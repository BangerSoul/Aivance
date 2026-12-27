import type { CareerField, CareerStage, ResumeTemplateStyle } from './lib/careers';
export type { CareerField, CareerStage, ResumeTemplateStyle } from './lib/careers';

export type Stage = 'Discovery' | 'Applied' | 'Screening' | 'Interview' | 'Offer';
export type Workplace = 'Remote' | 'Hybrid' | 'On-site';
export type EmploymentType = 'Full-time' | 'Contract' | 'Internship' | 'Part-time';
export type Tone = 'executive' | 'technical' | 'warm';
export type AIProvider = 'local' | 'groq' | 'gemini' | 'openai' | 'ollama';
export type CoachFocus = 'Core Role Skills' | 'Behavioral (STAR)' | 'Problem Solving & Cases';
export type Track = CareerField; // legacy alias
export type SubscriptionPlan = 'free' | 'pro';
export type SyncStatus = 'local' | 'pending' | 'synced';
export type AuthProvider = 'google' | 'email';

export interface SyncMeta {
  id: string;
  userId?: string;
  updatedAt?: string;
  deletedAt?: string;
  syncStatus?: SyncStatus;
}

export interface Country {
  code: string;
  name: string;
  currency: string;
  symbol: string;
  hub: string;
  band: string;
  min: number;
  max: number;
}

export interface Company {
  id: string;
  name: string;
  hq: string;
  about: string;
  sources: string[];
  sourceType: 'Direct' | 'Portal';
}

export interface Job {
  id: string;
  title: string;
  companyId: string;
  company: string;
  city: string;
  countryCode: string;
  country: string;
  workplace: Workplace;
  type: EmploymentType;
  salaryLabel: string;
  source: string;
  sourceType: 'Direct' | 'Portal';
  reqId: string;
  postedAt: string;
  summary: string;
  description: string;
  applyUrl: string;
  category?: CareerField;
}

export interface ExperienceItem {
  role: string;
  company: string;
  period: string;
  bullets: string[];
}

export interface ResumeVersion extends SyncMeta {
  name: string;
  role: string;
  summary: string;
  skills: string[];
  experience: ExperienceItem[];
  education: string;
  template?: ResumeTemplateStyle;
}

export interface PipelineApplication extends SyncMeta {
  jobId?: string;
  jobUrl?: string;
  company: string;
  role: string;
  location: string;
  comp: string;
  stage: Stage;
  source: string;
  resumeName: string;
  nextStep?: string;
  closed?: boolean;
  noReply?: boolean;
  followUpSnoozedUntil?: string;
  followUpNotifiedAt?: string;
  interviewAt?: string;
  createdAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  detail: string;
  skills: string[];
  project?: string;
  duration: string;
}

export interface SavedLetter extends SyncMeta {
  jobId?: string;
  company: string;
  role: string;
  tone: Tone;
  content: string;
}

export interface ChatMessage extends SyncMeta {
  role: 'user' | 'assistant';
  content: string;
  ts: number;
  note?: string;
}

export interface InterviewLog extends SyncMeta {
  questionId: string;
  score: number;
  ts: number;
}

export interface Profile {
  name: string;
  email: string;
  phone: string;
  targetRole: string;
  careerStage: CareerStage;
  careerField: CareerField;
  location: string;
  countryCode: string;
  skills: string[];
  portfolioUrl: string;
  linkedin: string;
  experienceYears: number;
  noticePeriod: string;
  workAuth: string;
  availability: string;
  targetLocations: string[];
  workModes: Workplace[];
}

export interface Settings {
  onboarded: boolean;
  lang: string;
  countryCode: string;
  aiProvider: AIProvider;
  aiKey: string;
  aiModel: string;
  aiBaseUrl: string;
  extensionCapture: boolean;
  followUpNotifications: boolean;
  savedSearchNotifications: boolean;
  followUpDays: number;
  portalSync: '6h' | 'Daily' | 'Manual';
  resumeTemplate: ResumeTemplateStyle;
  customSupabaseUrl?: string;
  advancedAiEnabled: boolean;
  countryCode2?: string;
}

export interface StarStory extends SyncMeta {
  title: string;
  situation: string;
  task: string;
  action: string;
  result: string;
}

export interface SavedAnswer extends SyncMeta {
  questionId: string;
  prompt: string;
  focus: CoachFocus;
  jobId?: string;
  role: string;
  company: string;
  answer: string;
}

export interface InterviewState {
  focus: CoachFocus;
  targetMin: number;
  qIndex: number;
  answers: Record<string, string>;
  feedback: Record<string, { score: number; quality: string; delivery: string; strengths: string; improve: string }>;
  jobId?: string;
  starStories?: StarStory[];
  savedAnswers?: SavedAnswer[];
}

export interface SavedSearch {
  id: string;
  query: string;
  countryCode: string | null;
  workplace: string;
  type: string;
  minAts: number;
  directOnly: boolean;
  createdAt: string;
  lastSeenIds: string[];
}

export interface AppState {
  profile: Profile;
  settings: Settings;
  savedJobIds: string[];
  savedSearches: SavedSearch[];
  pipeline: PipelineApplication[];
  resumes: ResumeVersion[];
  activeResumeId: string;
  roadmapDone: string[];
  letters: SavedLetter[];
  chat: ChatMessage[];
  interview: InterviewState;
  interviewLog: InterviewLog[];
}

export interface AuthUser {
  id: string;
  email: string;
}

export interface QuotaInfo {
  plan: SubscriptionPlan;
  used: number;
  limit: number;
  remaining: number;
  periodMonth: string;
  renewsAt?: string;
}

export interface SyncState {
  status: 'guest' | 'saving' | 'synced' | 'offline' | 'error';
  lastSyncedAt?: string;
  error?: string;
}

export interface CaptureDraft {
  role: string;
  company: string;
  location: string;
  url: string;
  salary?: string;
  description?: string;
  source?: string;
  duplicateId?: string;
}