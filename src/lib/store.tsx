import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AppState, AuthUser, CaptureDraft, CareerField, ChatMessage, InterviewLog, InterviewState, Job,
  PipelineApplication, Profile, QuotaInfo, ResumeVersion, SavedLetter, SavedSearch, Settings, Stage, SyncState,
} from '../types';
import { createInitialState, createSampleState } from '../data/seed';
import { fetchLiveJobs, jobsTtlMs, type JobsSnapshot, type SourceResult } from './liveJobs';
import { filterJobs, jobText, matchForJob, optimizeSummary } from './engine';
import { findDuplicateApplication } from './capture';
import { askManagedAI } from './ai';
import { trackToField } from './careers';
import * as db from './db';
import { getSessionUser, onAuthStateChange, sendMagicLink as authSendMagicLink, signInWithGoogle as authSignInWithGoogle, signOut as authSignOut, verifyOtp as authVerifyOtp } from './auth';
import { enqueueMutation, flush, onSyncStatus, resetSyncStatus } from './sync';
import { clearLocalQuota, computeQuotaDisplay, loadLocalQuota, syncQuotaFromServer } from './entitlements';
import { isNativeApp, showNativeSavedSearchNotification, showWebSavedSearchNotification } from './notifications';

const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const nowIso = () => new Date().toISOString();
const EMPTY_SNAPSHOT: JobsSnapshot = { fetchedAt: 0, jobs: [], sources: [] };

function normalizeState(saved: Partial<AppState> | null | undefined): AppState {
  const base = createInitialState();
  if (!saved) return base;
  const legacyProfile = saved.profile as (Partial<Profile> & { track?: string; github?: string }) | undefined;
  const profile: Profile = {
    ...base.profile,
    ...legacyProfile,
    careerField: legacyProfile?.careerField ?? (legacyProfile?.track ? trackToField(legacyProfile.track) : base.profile.careerField),
    portfolioUrl: legacyProfile?.portfolioUrl ?? legacyProfile?.github ?? '',
    targetLocations: legacyProfile?.targetLocations ?? [],
    workModes: legacyProfile?.workModes ?? ['Remote'],
  };
  const settings: Settings = { ...base.settings, ...(saved.settings ?? {}) };
  const rawFocus = saved.interview?.focus as string | undefined;
  const focus = rawFocus === 'System Design' || rawFocus === 'Kotlin & Compose'
    ? 'Core Role Skills'
    : saved.interview?.focus ?? base.interview.focus;
  const resumes = (saved.resumes ?? []).map((r) => ({ ...r, id: r.id || uid('res'), updatedAt: r.updatedAt || nowIso(), syncStatus: r.syncStatus ?? 'local' }));
  return {
    profile,
    settings,
    savedJobIds: saved.savedJobIds ?? [],
    savedSearches: saved.savedSearches ?? [],
    pipeline: (saved.pipeline ?? []).map((p) => ({ ...p, id: p.id || uid('app'), createdAt: p.createdAt || nowIso(), updatedAt: p.updatedAt || nowIso(), syncStatus: p.syncStatus ?? 'local' })),
    resumes,
    activeResumeId: saved.activeResumeId || resumes[0]?.id || '',
    roadmapDone: saved.roadmapDone ?? [],
    letters: (saved.letters ?? []).map((l) => ({ ...l, id: l.id || uid('letter'), updatedAt: l.updatedAt || nowIso(), syncStatus: l.syncStatus ?? 'local' })),
    chat: saved.chat?.length ? saved.chat : base.chat,
    interview: {
      ...base.interview,
      ...(saved.interview ?? {}),
      focus,
      starStories: (saved.interview?.starStories ?? []).map((s) => ({ ...s, id: s.id || uid('star'), updatedAt: s.updatedAt || nowIso(), syncStatus: s.syncStatus ?? 'local' })),
      savedAnswers: (saved.interview?.savedAnswers ?? []).map((a) => ({ ...a, id: a.id || uid('ans'), updatedAt: a.updatedAt || nowIso(), syncStatus: a.syncStatus ?? 'local' })),
    },
    interviewLog: (saved.interviewLog ?? []).map((l) => ({ ...l, id: l.id || uid('log'), updatedAt: l.updatedAt || nowIso(), syncStatus: l.syncStatus ?? 'local' })),
  };
}

export interface TailorResult {
  resumeId: string;
  usedManagedAI: boolean;
  error?: string;
}

interface StoreActions {
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  toggleSaved: (jobId: string) => void;
  saveSearch: (search: Omit<SavedSearch, 'id' | 'createdAt' | 'lastSeenIds'>) => void;
  removeSearch: (id: string) => void;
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
  ready: boolean;
  authUser: AuthUser | null;
  syncStatus: SyncState['status'];
  quota: QuotaInfo;
  signInGoogle: () => Promise<{ error?: string }>;
  sendMagicLink: (email: string) => Promise<{ error?: string }>;
  verifyOtp: (email: string, token: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  loadSampleProfile: (field?: CareerField) => void;
  addCapturedApplication: (draft: CaptureDraft, stage?: 'Discovery' | 'Applied') => string;
  tailorResumeForJob: (job: Job) => Promise<TailorResult>;
  upgradeModalOpen: boolean;
  setUpgradeModalOpen: (open: boolean) => void;
  refreshQuota: () => void;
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
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [jobSnapshot, setJobSnapshot] = useState<JobsSnapshot>(EMPTY_SNAPSHOT);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const jobsInFlight = useRef(false);
  const autoSyncStarted = useRef(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [syncStatusLocal, setSyncStatusLocal] = useState<SyncState['status']>('guest');
  const [quota, setQuota] = useState<QuotaInfo>(() => computeQuotaDisplay(loadLocalQuota()));
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;

  const activeResume = useMemo<ResumeVersion>(
    () => state.resumes.find((r) => r.id === state.activeResumeId) ?? state.resumes[0] ?? {
      id: 'res-blank',
      name: 'Blank Resume',
      role: state.profile.targetRole || 'Professional',
      summary: '',
      skills: [],
      experience: [],
      education: '',
      updatedAt: nowIso(),
      syncStatus: 'local',
    },
    [state.resumes, state.activeResumeId, state.profile.targetRole],
  );
  const activeResumeRef = useRef(activeResume);
  activeResumeRef.current = activeResume;

  // Hydrate from IndexedDB (with one-time non-destructive legacy migration).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await db.migrateLegacyIfNeeded();
        const stored = await db.getAppState<Partial<AppState>>();
        if (stored) {
          if (!cancelled) setState(normalizeState(stored));
        } else {
          const legacy = await db.getLegacyRaw();
          if (legacy.state) {
            const migrated = normalizeState(JSON.parse(legacy.state) as Partial<AppState>);
            if (!cancelled) setState(migrated);
            await db.setAppState(migrated);
          }
        }
        const jobs = await db.getJobsCache<JobsSnapshot>();
        if (jobs && !cancelled) setJobSnapshot(jobs);
      } catch {
        /* start cleanly with default state */
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Single persistence path to IndexedDB.
  useEffect(() => {
    if (!ready) return;
    void db.setAppState(state).catch(() => {});
  }, [state, ready]);

  // Auth & sync listeners (deep-link handling lives exclusively in App.tsx).
  useEffect(() => {
    void getSessionUser().then((u) => {
      setAuthUser(u);
      if (u) {
        void syncQuotaFromServer().then((q) => setQuota(computeQuotaDisplay(q)));
        void flush();
      }
    });
    const unsubAuth = onAuthStateChange((u) => {
      setAuthUser(u);
      if (u) {
        void syncQuotaFromServer().then((q) => setQuota(computeQuotaDisplay(q)));
        void flush();
      } else {
        resetSyncStatus();
      }
    });
    const unsubSync = onSyncStatus((s) => setSyncStatusLocal(s));
    return () => {
      unsubAuth();
      unsubSync();
    };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = state.settings.lang;
    html.dir = state.settings.lang === 'ar' ? 'rtl' : 'ltr';
  }, [state.settings.lang]);

  useEffect(() => {
    const mode = state.settings.theme ?? 'system';
    const html = document.documentElement;
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: light)') : null;
    const apply = () => {
      const resolved = mode === 'system' ? (mq?.matches ? 'light' : 'dark') : mode;
      html.dataset.theme = resolved;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', resolved === 'light' ? '#f5f7f6' : '#111214');
    };
    apply();
    if (mode === 'system' && mq) {
      mq.addEventListener?.('change', apply);
      return () => mq.removeEventListener?.('change', apply);
    }
    return undefined;
  }, [state.settings.theme]);

  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const refreshJobs = useCallback(async () => {
    if (jobsInFlight.current) return;
    jobsInFlight.current = true;
    setJobsLoading(true);
    setJobsError(null);
    try {
      const snapshot = await fetchLiveJobs();
      setJobSnapshot(snapshot);
      await db.setJobsCache(snapshot);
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
    if (!ready || autoSyncStarted.current) return;
    autoSyncStarted.current = true;
    if (!jobSnapshot.fetchedAt || Date.now() - jobSnapshot.fetchedAt > jobsTtlMs(stateRef.current.settings.portalSync)) {
      void refreshJobs();
    }
  }, [ready, jobSnapshot.fetchedAt, refreshJobs]);

  // Saved search alerts run once per fresh jobs fetch.
  const lastAlertCheckRef = useRef(0);
  useEffect(() => {
    if (!ready || !jobSnapshot.fetchedAt || jobSnapshot.fetchedAt === lastAlertCheckRef.current || !jobSnapshot.jobs.length) return;
    lastAlertCheckRef.current = jobSnapshot.fetchedAt;
    const searches = stateRef.current.savedSearches;
    if (!searches.length) return;

    let totalNew = 0;
    let changed = false;
    const resume = activeResumeRef.current;
    const updated = searches.map((search) => {
      const matches = filterJobs(
        jobSnapshot.jobs,
        { query: search.query, countryCode: search.countryCode, workplace: search.workplace, type: search.type, minAts: search.minAts, directOnly: search.directOnly, savedOnly: false, savedIdSet: new Set() },
        resume,
      ).map((r) => r.job.id);
      if (!search.lastSeenIds?.length) {
        if (matches.length) changed = true;
        return { ...search, lastSeenIds: Array.from(new Set(matches)) };
      }
      const prevSet = new Set(search.lastSeenIds);
      const newIds = matches.filter((id) => !prevSet.has(id));
      if (newIds.length) {
        totalNew += newIds.length;
        changed = true;
        return { ...search, lastSeenIds: Array.from(new Set([...search.lastSeenIds, ...newIds])) };
      }
      return search;
    });

    if (totalNew > 0) {
      notify(`${totalNew} new job${totalNew === 1 ? '' : 's'} match your saved searches`);
      if (stateRef.current.settings.savedSearchNotifications) {
        if (isNativeApp()) void showNativeSavedSearchNotification(totalNew);
        else void showWebSavedSearchNotification(totalNew);
      }
    }
    if (changed) {
      setState((prev) => ({ ...prev, savedSearches: updated }));
      for (const s of updated) {
        void enqueueMutation('saved_searches', { ...s, updatedAt: nowIso() }).catch(() => {});
      }
    }
  }, [ready, jobSnapshot.fetchedAt, jobSnapshot.jobs, notify]);

  const actions = useMemo<StoreActions>(() => {
    const refreshQuota = () => setQuota(computeQuotaDisplay(loadLocalQuota()));

    const addResume = (resume: Omit<ResumeVersion, 'id' | 'updatedAt'>) => {
      const id = uid('res');
      const rec: ResumeVersion = { ...resume, id, updatedAt: nowIso(), syncStatus: 'pending' };
      const next = { ...stateRef.current, resumes: [...stateRef.current.resumes, rec], activeResumeId: id };
      stateRef.current = next;
      setState(next);
      void enqueueMutation('resumes', rec as unknown as Record<string, unknown>).catch(() => {});
      return id;
    };

    const commit = (updater: (s: AppState) => AppState) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);
      return next;
    };

    return {
      ready,
      authUser,
      syncStatus: authUser ? syncStatusLocal : 'guest',
      quota,
      upgradeModalOpen,
      setUpgradeModalOpen,
      updateProfile: (patch) => {
        const next = commit((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
        void enqueueMutation('profiles', { ...next.profile, updatedAt: nowIso() }).catch(() => {});
      },
      updateSettings: (patch) => commit((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
      toggleSaved: (jobId) => commit((s) => ({
        ...s,
        savedJobIds: s.savedJobIds.includes(jobId) ? s.savedJobIds.filter((id) => id !== jobId) : [...s.savedJobIds, jobId],
      })),
      saveSearch: (search) => {
        const rec: SavedSearch = { id: uid('search'), createdAt: nowIso(), lastSeenIds: [], ...search };
        commit((s) => ({ ...s, savedSearches: [rec, ...s.savedSearches] }));
        void enqueueMutation('saved_searches', { ...rec, updatedAt: nowIso() }).catch(() => {});
      },
      removeSearch: (id) => {
        commit((s) => ({ ...s, savedSearches: s.savedSearches.filter((x) => x.id !== id) }));
        void enqueueMutation('saved_searches', { id }, 'delete').catch(() => {});
      },
      addApplication: (app) => {
        const id = uid('app');
        const now = nowIso();
        const rec: PipelineApplication = { ...app, id, createdAt: now, updatedAt: now, syncStatus: 'pending' };
        commit((s) => ({ ...s, pipeline: [rec, ...s.pipeline] }));
        void enqueueMutation('applications', rec as unknown as Record<string, unknown>).catch(() => {});
        return id;
      },
      updateApplication: (id, patch) => {
        const updatedAt = nowIso();
        const next = commit((s) => ({
          ...s,
          pipeline: s.pipeline.map((p) => (p.id === id ? { ...p, ...patch, updatedAt, syncStatus: 'pending' as const } : p)),
        }));
        const rec = next.pipeline.find((p) => p.id === id);
        if (rec) void enqueueMutation('applications', rec as unknown as Record<string, unknown>).catch(() => {});
      },
      patchApplicationReminder: (id, patch) => commit((s) => ({
        ...s,
        pipeline: s.pipeline.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      })),
      removeApplication: (id) => {
        commit((s) => ({ ...s, pipeline: s.pipeline.filter((p) => p.id !== id) }));
        void enqueueMutation('applications', { id, deletedAt: nowIso() }, 'delete').catch(() => {});
      },
      saveResume: (resume) => {
        const rec: ResumeVersion = { ...resume, updatedAt: nowIso(), syncStatus: 'pending' };
        commit((s) => ({ ...s, resumes: s.resumes.map((r) => (r.id === rec.id ? rec : r)) }));
        void enqueueMutation('resumes', rec as unknown as Record<string, unknown>).catch(() => {});
      },
      addResume,
      setActiveResume: (id) => commit((s) => ({ ...s, activeResumeId: id })),
      toggleMilestone: (id) => commit((s) => ({
        ...s,
        roadmapDone: s.roadmapDone.includes(id) ? s.roadmapDone.filter((m) => m !== id) : [...s.roadmapDone, id],
      })),
      saveLetter: (letter) => {
        const id = letter.id ?? uid('letter');
        const rec: SavedLetter = { ...letter, id, updatedAt: nowIso(), syncStatus: 'pending' };
        commit((s) => {
          const exists = s.letters.some((l) => l.id === id);
          return { ...s, letters: exists ? s.letters.map((l) => (l.id === id ? rec : l)) : [rec, ...s.letters] };
        });
        void enqueueMutation('cover_letters', rec as unknown as Record<string, unknown>).catch(() => {});
        return id;
      },
      removeLetter: (id) => {
        commit((s) => ({ ...s, letters: s.letters.filter((l) => l.id !== id) }));
        void enqueueMutation('cover_letters', { id, deletedAt: nowIso() }, 'delete').catch(() => {});
      },
      addChat: (msg) => {
        const rec: ChatMessage = { ...msg, id: uid('chat'), ts: Date.now(), updatedAt: nowIso(), syncStatus: 'local' };
        commit((s) => ({ ...s, chat: [...s.chat, rec] }));
      },
      clearChat: () => commit((s) => ({ ...s, chat: createInitialState().chat })),
      patchInterview: (patch) => commit((s) => ({ ...s, interview: { ...s.interview, ...patch } })),
      logInterview: (questionId, score) => {
        const rec: InterviewLog = { id: uid('log'), questionId, score, ts: Date.now(), updatedAt: nowIso(), syncStatus: 'local' };
        commit((s) => ({ ...s, interviewLog: [...s.interviewLog, rec] }));
      },
      refreshJobs,
      resetAll: () => {
        try {
          localStorage.removeItem('aivance.state.v1');
          localStorage.removeItem('aivance.jobs.v1');
        } catch { /* noop */ }
        resetSyncStatus();
        clearLocalQuota();
        void db.clearAllDb().catch(() => {});
        setQuota(computeQuotaDisplay(loadLocalQuota()));
        const fresh = createInitialState();
        stateRef.current = fresh;
        setState(fresh);
      },
      notify,
      signInGoogle: () => authSignInWithGoogle(),
      sendMagicLink: (email: string) => authSendMagicLink(email),
      verifyOtp: async (email: string, token: string) => {
        const res = await authVerifyOtp(email, token);
        if (res.user) setAuthUser(res.user);
        return { error: res.error };
      },
      signOut: async () => {
        await authSignOut();
        setAuthUser(null);
        resetSyncStatus();
      },
      loadSampleProfile: (field?: CareerField) => {
        const sample = createSampleState(field ?? 'business');
        setState(sample);
      },
      addCapturedApplication: (draft: CaptureDraft, stage: 'Discovery' | 'Applied' = 'Discovery') => {
        const resumeName = activeResumeRef.current.name;
        const candidate = {
          ...(draft.jobId ? { jobId: draft.jobId } : {}),
          ...(draft.url ? { jobUrl: draft.url } : {}),
          company: draft.company || 'Unknown company',
          role: draft.role || 'Untitled role',
          location: draft.location || '',
          comp: draft.salary || 'Not listed',
          stage,
          source: draft.source || 'Shared link',
          resumeName: resumeName === 'Blank Resume' ? '' : resumeName,
          nextStep: stage === 'Applied' ? 'Wait for recruiter reply' : 'Saved — apply when ready',
        };
        const existing = findDuplicateApplication(stateRef.current.pipeline, candidate);
        if (existing) return existing.id;
        const id = uid('app');
        const now = nowIso();
        const rec: PipelineApplication = { ...candidate, id, createdAt: now, updatedAt: now, syncStatus: 'pending' };
        setState((s) => ({ ...s, pipeline: [rec, ...s.pipeline] }));
        void enqueueMutation('applications', rec as unknown as Record<string, unknown>).catch(() => {});
        return id;
      },
      tailorResumeForJob: async (job: Job): Promise<TailorResult> => {
        const base = activeResumeRef.current;
        const jd = jobText(job);
        const match = matchForJob(base, job);
        let summary = optimizeSummary(base, jd, stateRef.current.profile.experienceYears, job.title);
        let usedManagedAI = false;
        let error: string | undefined;
        const appKey = `${job.id}::tailor`;
        const managed = await askManagedAI(
          'resume_summary',
          'You are an ATS resume writer. Return only a 2-sentence professional summary, no markdown.',
          `Rewrite this resume summary for the role "${job.title}" at ${job.company}.\nCurrent summary: ${base.summary}\nJob description: ${jd}\nInclude missing keywords: ${match.missing.join(', ') || 'none'}.\nCandidate: ${stateRef.current.profile.experienceYears}+ years, skills: ${base.skills.join(', ')}.`,
          appKey,
        );
        if (managed.text) {
          summary = managed.text;
          usedManagedAI = true;
          refreshQuota();
        } else {
          error = managed.error;
        }
        const resumeId = addResume({
          name: `${job.company.split(' ')[0]} — Tailored`,
          role: job.title,
          summary,
          skills: Array.from(new Set([...base.skills, ...match.missing])),
          experience: base.experience.map((e) => ({ ...e, bullets: [...e.bullets] })),
          education: base.education,
        });
        return { resumeId, usedManagedAI, error };
      },
      refreshQuota,
    };
  }, [ready, authUser, syncStatusLocal, quota, upgradeModalOpen, notify, refreshJobs]);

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
