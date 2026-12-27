export type Stage = 'Discovery' | 'Applied' | 'Screening' | 'Interview' | 'Offer';
export type Workplace = 'Remote' | 'Hybrid' | 'On-site';
export type EmploymentType = 'Full-time' | 'Contract' | 'Internship' | 'Part-time';
export type Track = 'mobile' | 'product' | 'ai' | 'frontend';
export type Tone = 'executive' | 'technical' | 'warm';
export type AIProvider = 'local' | 'groq' | 'gemini' | 'openai' | 'ollama';
export type CoachFocus = 'System Design' | 'Behavioral (STAR)' | 'Kotlin & Compose';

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
}

export interface ExperienceItem {
  role: string;
  company: string;
  period: string;
  bullets: string[];
}

export interface ResumeVersion {
  id: string;
  name: string;
  role: string;
  summary: string;
  skills: string[];
  experience: ExperienceItem[];
  education: string;
  updatedAt: string;
}

export interface PipelineApplication {
  id: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  detail: string;
  skills: string[];
  project?: string;
  duration: string;
}

export interface SavedLetter {
  id: string;
  jobId?: string;
  company: string;
  role: string;
  tone: Tone;
  content: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  ts: number;
  note?: string;
}

export interface InterviewLog {
  id: string;
  questionId: string;
  score: number;
  ts: number;
}

export interface Profile {
  name: string;
  email: string;
  phone: string;
  targetRole: string;
  track: Track;
  location: string;
  countryCode: string;
  skills: string[];
  github: string;
  linkedin: string;
  experienceYears: number;
  noticePeriod: string;
  workAuth: string;
  availability: string;
}

export interface Settings {
  onboarded: boolean;
  lang: string;
  countryCode: string;
  aiProvider: AIProvider;
  aiKey: string;
  aiModel: string;
  aiBaseUrl: string;
  hideAds: boolean;
  extensionCapture: boolean;
  followUpNotifications: boolean;
  followUpDays: number;
  portalSync: '6h' | 'Daily' | 'Manual';
  outreachProvider: 'Resend' | 'Gmail' | 'SMTP';
  senderEmail: string;
}

export interface StarStory {
  id: string;
  title: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  updatedAt: string;
}

export interface SavedAnswer {
  id: string;
  questionId: string;
  prompt: string;
  focus: CoachFocus;
  jobId?: string;
  role: string;
  company: string;
  answer: string;
  updatedAt: string;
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

export interface AppState {
  profile: Profile;
  settings: Settings;
  savedJobIds: string[];
  pipeline: PipelineApplication[];
  resumes: ResumeVersion[];
  activeResumeId: string;
  roadmapDone: string[];
  letters: SavedLetter[];
  chat: ChatMessage[];
  interview: InterviewState;
  interviewLog: InterviewLog[];
}
