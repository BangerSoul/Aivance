import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AppState, ChatMessage, InterviewState, Job, PipelineApplication, Profile, ResumeVersion, SavedLetter, Settings, Stage,
} from '../types';
import { createInitialState } from '../data/seed';
import { fetchLiveJobs, jobsTtlMs, readJobsCache, writeJobsCache, type JobsSnapshot, type SourceResult } from './liveJobs';

const STORAGE_KEY = 'aivance.state.v1';

function loadState(): AppState {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<AppState>;
    return {
      ...base,
      ...saved,
      profile: { ...base.profile, ...(saved.profile ?? {}) },
      settings: { ...base.settings, ...(saved.settings ?? {}) },
      interview: { ...base.interview, ...(saved.interview ?? {}) },
      resumes: (saved.resumes?.length ? saved.resumes : base.resumes).map((r) => (
        r.name.includes('(Kiteworks)') ? { ...r, name: r.name.replace(/\s*\(Kiteworks\)/, '') } : r
      )),
      pipeline: saved.pipeline ?? base.pipeline,
      savedJobIds: saved.savedJobIds ?? base.savedJobIds,
      roadmapDone: saved.roadmapDone ?? base.roadmapDone,
      letters: saved.letters ?? base.letters,
      chat: saved.chat?.length ? saved.chat : base.chat,
      interviewLog: saved.interviewLog ?? base.interviewLog,
    };
  } catch {
    return base;
  }
}

const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const EMPTY_SNAPSHOT: JobsSnapshot = { fetchedAt: 0, jobs: [], sources: [] };

interface StoreActions {
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  toggleSaved: (jobId: string) => void;
  addApplication: (app: Omit<PipelineApplication, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateApplication: (id: string, patch: Partial<PipelineApplication>) => void;
  patchApplicationReminder: (id: string, patch: Pick<Partial<PipelineApplication>, 'followUpSnoozedUntil' | 'followUpNotifiedAt'>) => void;
  removeApplication: (id: string) => void;
  saveResume: (resume: ResumeVersion) => void;
  addResume: (resume: Omit<ResumeVersion, 'id' | 'updatedAt'>) => string;
  setActiveResume: (id: string) => void;
  toggleMilestone: (id: string) => void;
  saveLetter: (letter: Omit<SavedLetter, 'id' | 'updatedAt'> & { id?: string }) => string;
  removeLetter: (id: string) => void;
  addChat: (msg: Omit<ChatMessage, 'id' | 'ts'>) => void;
  clearChat: () => void;
  patchInterview: (patch: Partial<InterviewState>) => void;
  logInterview: (questionId: string, score: number) => void;
  refreshJobs: () => Promise<void>;
  resetAll: () => void;
  notify: (text: string) => void;
}

interface StoreValue extends StoreActions {
  state: AppState;
  toast: string | null;
  activeResume: ResumeVersion;
  jobs: Job[];
  jobSources: SourceResult[];
  jobsFetchedAt: number;
  jobsLoading: boolean;
  jobsError: string | null;
  jobById: (id?: string) => Job | undefined;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [jobSnapshot, setJobSnapshot] = useState<JobsSnapshot>(() => readJobsCache() ?? EMPTY_SNAPSHOT);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const jobsInFlight = useRef(false);
  const autoSyncStarted = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or unavailable: keep running in memory */
    }
  }, [state]);

  useEffect(() => {
    const html = document.documentElement;
    const rtl = state.settings.lang === 'ar';
    html.lang = state.settings.lang;
    html.dir = rtl ? 'rtl' : 'ltr';
  }, [state.settings.lang]);

  const refreshJobs = useCallback(async () => {
    if (jobsInFlight.current) return;
    jobsInFlight.current = true;
    setJobsLoading(true);
    setJobsError(null);
    try {
      const snapshot = await fetchLiveJobs();
      setJobSnapshot(snapshot);
      writeJobsCache(snapshot);
      const failed = snapshot.sources.filter((s) => !s.ok);
      if (failed.length) setJobsError(`Unavailable right now: ${failed.map((s) => s.name).join(', ')}.`);
    } catch {
      setJobsError('Could not reach any job source. Check your connection and try again.');
    } finally {
      jobsInFlight.current = false;
      setJobsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoSyncStarted.current) return;
    autoSyncStarted.current = true;
    const { fetchedAt } = jobSnapshot;
    // Auto-sync runs once per app start. Later refreshes use the refresh button or the schedule setting.
    if (!fetchedAt || Date.now() - fetchedAt > jobsTtlMs(state.settings.portalSync)) void refreshJobs();
  }, []);

  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const actions = useMemo<StoreActions>(() => ({
    updateProfile: (patch) => setState((s) => ({ ...s, profile: { ...s.profile, ...patch } })),
    updateSettings: (patch) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
    toggleSaved: (jobId) => setState((s) => ({
      ...s,
      savedJobIds: s.savedJobIds.includes(jobId) ? s.savedJobIds.filter((id) => id !== jobId) : [...s.savedJobIds, jobId],
    })),
    addApplication: (app) => {
      const id = uid('app');
      const now = new Date().toISOString();
      setState((s) => ({
        ...s,
        pipeline: [{ ...app, id, createdAt: now, updatedAt: now }, ...s.pipeline],
      }));
      return id;
    },
    updateApplication: (id, patch) => setState((s) => ({
      ...s,
      pipeline: s.pipeline.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)),
    })),
    patchApplicationReminder: (id, patch) => setState((s) => ({
      ...s,
      pipeline: s.pipeline.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),
    removeApplication: (id) => setState((s) => ({ ...s, pipeline: s.pipeline.filter((p) => p.id !== id) })),
    saveResume: (resume) => setState((s) => ({
      ...s,
      resumes: s.resumes.map((r) => (r.id === resume.id ? { ...resume, updatedAt: new Date().toISOString() } : r)),
    })),
    addResume: (resume) => {
      const id = uid('res');
      const now = new Date().toISOString();
      setState((s) => ({ ...s, resumes: [...s.resumes, { ...resume, id, updatedAt: now }], activeResumeId: id }));
      return id;
    },
    setActiveResume: (id) => setState((s) => ({ ...s, activeResumeId: id })),
    toggleMilestone: (id) => setState((s) => ({
      ...s,
      roadmapDone: s.roadmapDone.includes(id) ? s.roadmapDone.filter((m) => m !== id) : [...s.roadmapDone, id],
    })),
    saveLetter: (letter) => {
      const id = letter.id ?? uid('letter');
      const now = new Date().toISOString();
      setState((s) => {
        const exists = s.letters.some((l) => l.id === id);
        const next: SavedLetter = { ...letter, id, updatedAt: now };
        return { ...s, letters: exists ? s.letters.map((l) => (l.id === id ? next : l)) : [next, ...s.letters] };
      });
      return id;
    },
    removeLetter: (id) => setState((s) => ({ ...s, letters: s.letters.filter((l) => l.id !== id) })),
    addChat: (msg) => setState((s) => ({
      ...s,
      chat: [...s.chat, { ...msg, id: uid('chat'), ts: Date.now() }],
    })),
    clearChat: () => setState((s) => ({ ...s, chat: createInitialState().chat })),
    patchInterview: (patch) => setState((s) => ({ ...s, interview: { ...s.interview, ...patch } })),
    logInterview: (questionId, score) => setState((s) => ({
      ...s,
      interviewLog: [...s.interviewLog, { id: uid('log'), questionId, score, ts: Date.now() }],
    })),
    refreshJobs,
    resetAll: () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
      setState(createInitialState());
    },
    notify,
  }), [notify, refreshJobs]);

  const activeResume = useMemo(
    () => state.resumes.find((r) => r.id === state.activeResumeId) ?? state.resumes[0],
    [state.resumes, state.activeResumeId],
  );

  const jobById = useCallback(
    (id?: string) => (id ? jobSnapshot.jobs.find((j) => j.id === id) : undefined),
    [jobSnapshot.jobs],
  );

  const value = useMemo<StoreValue>(() => ({
    state,
    activeResume,
    toast,
    ...actions,
    jobs: jobSnapshot.jobs,
    jobSources: jobSnapshot.sources,
    jobsFetchedAt: jobSnapshot.fetchedAt,
    jobsLoading,
    jobsError,
    jobById,
  }), [state, activeResume, toast, actions, jobSnapshot, jobsLoading, jobsError, jobById]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export const STAGES: Stage[] = ['Discovery', 'Applied', 'Screening', 'Interview', 'Offer'];
