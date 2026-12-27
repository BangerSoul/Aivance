import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AppState, ChatMessage, InterviewState, Job, PipelineApplication, Profile, ResumeVersion, SavedLetter, Settings, Stage, AuthUser, SyncState, QuotaInfo, CaptureDraft, SavedSearch,
} from '../types';
import { createInitialState, createSampleState } from '../data/seed';
import { fetchLiveJobs, jobsTtlMs, readJobsCache, writeJobsCache, type JobsSnapshot, type SourceResult } from './liveJobs';
import { filterJobs } from './engine';
import * as db from './db';
import { getSessionUser, onAuthStateChange, signOut as authSignOut } from './auth';
import { getSupabase } from './supabase';
import { enqueueMutation, onSyncStatus, scheduleFlush } from './sync';
import { loadLocalQuota, saveLocalQuota, computeQuotaDisplay, canUseManagedAI, consumeManagedAI } from './entitlements';
import { registerDeepLinkHandler, handleOAuthCallback } from './auth';
import { isNativeApp, showWebSavedSearchNotification, showNativeSavedSearchNotification } from './notifications';

const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const nowIso = () => new Date().toISOString();

function migrateLegacyState(raw: string): AppState {
  try {
    const saved = JSON.parse(raw) as any;
    const base = createInitialState();
    // map track -> careerField
    const trackMap: Record<string, any> = { mobile: 'tech', frontend: 'tech', ai: 'tech', product: 'business' };
    const profile = { ...base.profile, ...(saved.profile ?? {}) };
    if (saved.profile?.careerField) profile.careerField = trackMap[saved.profile.careerField] ?? profile.careerField ?? 'business';
    if (!profile.careerStage) profile.careerStage = 'early';
    if (!profile.targetLocations) profile.targetLocations = [];
    if (!profile.workModes) profile.workModes = ['Remote'];
    if (!profile.portfolioUrl) profile.portfolioUrl = saved.profile?.portfolioUrl ?? '';
    const settings = { ...base.settings, ...(saved.settings ?? {}) };
    if (!settings.resumeTemplate) settings.resumeTemplate = 'Corporate';
    if (settings.advancedAiEnabled === undefined) settings.advancedAiEnabled = false;
    if (settings.savedSearchNotifications === undefined) settings.savedSearchNotifications = false;
    // migrate resumes ids to ensure strings
    const resumes = (saved.resumes?.length ? saved.resumes : base.resumes).map((r: any) => ({ ...r, id: r.id || uid('res'), updatedAt: r.updatedAt || nowIso(), syncStatus: 'local' }));
    const pipeline = (saved.pipeline ?? base.pipeline).map((p: any) => ({ ...p, id: p.id || uid('app'), createdAt: p.createdAt || nowIso(), updatedAt: p.updatedAt || nowIso(), syncStatus: 'local' }));
    const letters = (saved.letters ?? base.letters).map((l: any) => ({ ...l, id: l.id || uid('letter'), updatedAt: l.updatedAt || nowIso(), syncStatus: 'local' }));
    const chat = (saved.chat?.length ? saved.chat : base.chat).map((c: any) => ({ ...c, id: c.id || uid('chat'), updatedAt: nowIso(), syncStatus: 'local' }));
    const interview = { ...base.interview, ...(saved.interview ?? {}) };
    if (interview.focus === 'System Design' || interview.focus === 'Kotlin & Compose') interview.focus = 'Core Role Skills';
    const starStories = (interview.starStories ?? []).map((s: any) => ({ ...s, id: s.id || uid('star'), updatedAt: s.updatedAt || nowIso(), syncStatus: 'local' }));
    const savedAnswers = (interview.savedAnswers ?? []).map((a: any) => ({ ...a, id: a.id || uid('ans'), updatedAt: a.updatedAt || nowIso(), syncStatus: 'local' }));
    interview.starStories = starStories;
    interview.savedAnswers = savedAnswers;
    return {
      profile,
      settings,
      savedJobIds: saved.savedJobIds ?? base.savedJobIds,
      savedSearches: saved.savedSearches ?? base.savedSearches ?? [],
      pipeline,
      resumes,
      activeResumeId: saved.activeResumeId || (resumes[0]?.id ?? ''),
      roadmapDone: saved.roadmapDone ?? base.roadmapDone,
      letters,
      chat,
      interview,
      interviewLog: (saved.interviewLog ?? base.interviewLog).map((l: any) => ({ ...l, id: l.id || uid('log'), syncStatus: 'local', updatedAt: nowIso() })),
    };
  } catch {
    return createInitialState();
  }
}

const EMPTY_SNAPSHOT: JobsSnapshot = { fetchedAt: 0, jobs: [], sources: [] };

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
  // new
  ready: boolean;
  authUser: AuthUser | null;
  syncStatus: SyncState['status'];
  quota: QuotaInfo;
  signInGoogle: () => Promise<void>;
  sendMagicLink: (email: string) => Promise<{ error?: string }>;
  verifyOtp: (email: string, token: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  loadSampleProfile: (field?: any) => void;
  addCapturedApplication: (draft: CaptureDraft, stage?: 'Discovery' | 'Applied') => string;
  refreshQuota: () => void;
  canUseManagedAI: (applicationKey: string) => boolean;
  consumeManagedAI: (applicationKey: string) => void;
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
  const [state, setState] = useState<AppState>(createInitialState());
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [jobSnapshot, setJobSnapshot] = useState<JobsSnapshot>(() => readJobsCache() ?? EMPTY_SNAPSHOT);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const jobsInFlight = useRef(false);
  const autoSyncStarted = useRef(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [syncStatusLocal, setSyncStatusLocal] = useState<SyncState['status']>('guest');
  const [quota, setQuota] = useState<QuotaInfo>(() => computeQuotaDisplay(loadLocalQuota()));
  const stateRef = useRef(state);
  stateRef.current = state;

  // Hydrate from IndexedDB
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await db.migrateLegacyIfNeeded();
        const stored = await db.getAppState<AppState>();
        if (stored) {
          setState(stored);
        } else {
          const legacy = await db.getLegacyRaw();
          if (legacy.state) {
            const migrated = migrateLegacyState(legacy.state);
            setState(migrated);
            await db.setAppState(migrated);
          }
        }
        const jobs = await db.getJobsCache<JobsSnapshot>();
        if (jobs) setJobSnapshot(jobs);
      } catch {
        /* keep default */
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Persist state to IndexedDB on change
  useEffect(() => {
    if (!ready) return;
    db.setAppState(state).catch(() => {});
  }, [state, ready]);

  // Auth listener
  useEffect(() => {
    registerDeepLinkHandler((url) => { void handleOAuthCallback(url); });
    getSessionUser().then((u) => setAuthUser(u));
    const unsub = onAuthStateChange((u) => {
      setAuthUser(u);
      if (u) {
        // merge guest -> account
        void (async () => {
          await db.setAppState(stateRef.current);
          const { flush } = await import('./sync');
          await flush();
        })();
      }
    });
    const unsubSync = onSyncStatus((s) => setSyncStatusLocal(s));
    return () => { unsub(); unsubSync(); };
  }, []);

  // Sync status initial guest
  useEffect(() => {
    if (!authUser) setSyncStatusLocal('guest');
  }, [authUser]);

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
    if (!ready) return;
    if (autoSyncStarted.current) return;
    autoSyncStarted.current = true;
    const { fetchedAt } = jobSnapshot;
    if (!fetchedAt || Date.now() - fetchedAt > jobsTtlMs(state.settings.portalSync)) void refreshJobs();
  }, [ready]);

  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const persist = useCallback((next: AppState) => {
    setState(next);
    enqueueMutation('profiles', { id: 'profile', ...next.profile }).catch(() => {});
    scheduleFlush();
  }, []);

  const actions = useMemo<StoreActions>(() => ({
    ready,
    authUser,
    syncStatus: authUser ? syncStatusLocal : 'guest',
    quota,
    updateProfile: (patch) => setState((s) => {
      const next = { ...s, profile: { ...s.profile, ...patch } };
      persist(next);
      return next;
    }),
    updateSettings: (patch) => setState((s) => {
      const next = { ...s, settings: { ...s.settings, ...patch } };
      persist(next);
      return next;
    }),
    toggleSaved: (jobId) => setState((s) => {
      const next = { ...s, savedJobIds: s.savedJobIds.includes(jobId) ? s.savedJobIds.filter((id) => id !== jobId) : [...s.savedJobIds, jobId] };
      persist(next);
      return next;
    }),
    saveSearch: (search) => setState((s) => {
      const id = uid('search');
      const rec: SavedSearch = { id, createdAt: nowIso(), lastSeenIds: [], ...search };
      const next = { ...s, savedSearches: [rec, ...s.savedSearches] };
      persist(next);
      void (async () => {
        const sb = getSupabase(); const user = await getSessionUser();
        if (sb && user) await sb.from('saved_searches').upsert({
          id: rec.id, user_id: user.id, query: rec.query, country_code: rec.countryCode,
          workplace: rec.workplace, type: rec.type, min_ats: rec.minAts, direct_only: rec.directOnly,
          last_seen_ids: rec.lastSeenIds, updated_at: nowIso(),
        }, { onConflict: 'id' });
      })();
      return next;
    }),
    removeSearch: (id) => setState((s) => {
      const next = { ...s, savedSearches: s.savedSearches.filter((x) => x.id !== id) };
      persist(next);
      void (async () => {
        const sb = getSupabase(); const user = await getSessionUser();
        if (sb && user) await sb.from('saved_searches').delete().eq('id', id).eq('user_id', user.id);
      })();
      return next;
    }),
    addApplication: (app) => {
      const id = uid('app');
      const now = nowIso();
      const rec: PipelineApplication = { ...app, id, createdAt: now, updatedAt: now, syncStatus: 'pending' };
      setState((s) => {
        const next = { ...s, pipeline: [rec, ...s.pipeline] };
        persist(next);
        return next;
      });
      enqueueMutation('applications', rec).catch(() => {});
      return id;
    },
    updateApplication: (id, patch) => setState((s) => {
      const next = { ...s, pipeline: s.pipeline.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: nowIso(), syncStatus: 'pending' as const } : p)) };
      const rec = next.pipeline.find((p) => p.id === id);
      if (rec) enqueueMutation('applications', rec).catch(() => {});
      persist(next);
      return next;
    }),
    patchApplicationReminder: (id, patch) => setState((s) => {
      const next = { ...s, pipeline: s.pipeline.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
      persist(next);
      return next;
    }),
    removeApplication: (id) => setState((s) => {
      const next = { ...s, pipeline: s.pipeline.filter((p) => p.id !== id) };
      enqueueMutation('applications', { id, deletedAt: nowIso() }).catch(() => {});
      persist(next);
      return next;
    }),
    saveResume: (resume) => setState((s) => {
      const next = { ...s, resumes: s.resumes.map((r) => (r.id === resume.id ? { ...resume, updatedAt: nowIso(), syncStatus: 'pending' as const } : r)) };
      const rec = next.resumes.find((r) => r.id === resume.id);
      if (rec) enqueueMutation('resumes', rec).catch(() => {});
      persist(next);
      return next;
    }),
    addResume: (resume) => {
      const id = uid('res');
      const now = nowIso();
      const rec: ResumeVersion = { ...resume, id, updatedAt: now, syncStatus: 'pending' };
      setState((s) => {
        const next = { ...s, resumes: [...s.resumes, rec], activeResumeId: id };
        persist(next);
        return next;
      });
      enqueueMutation('resumes', rec).catch(() => {});
      return id;
    },
    setActiveResume: (id) => setState((s) => {
      const next = { ...s, activeResumeId: id };
      persist(next);
      return next;
    }),
    toggleMilestone: (id) => setState((s) => {
      const next = { ...s, roadmapDone: s.roadmapDone.includes(id) ? s.roadmapDone.filter((m) => m !== id) : [...s.roadmapDone, id] };
      persist(next);
      return next;
    }),
    saveLetter: (letter) => {
      const id = letter.id ?? uid('letter');
      const now = nowIso();
      const rec: SavedLetter = { ...letter, id, updatedAt: now, syncStatus: 'pending' };
      setState((s) => {
        const exists = s.letters.some((l) => l.id === id);
        const next = { ...s, letters: exists ? s.letters.map((l) => (l.id === id ? rec : l)) : [rec, ...s.letters] };
        persist(next);
        return next;
      });
      enqueueMutation('cover_letters', rec).catch(() => {});
      return id;
    },
    removeLetter: (id) => setState((s) => {
      const next = { ...s, letters: s.letters.filter((l) => l.id !== id) };
      enqueueMutation('cover_letters', { id, deletedAt: nowIso() }).catch(() => {});
      persist(next);
      return next;
    }),
    addChat: (msg) => setState((s) => {
      const rec: ChatMessage = { ...msg, id: uid('chat'), ts: Date.now(), updatedAt: nowIso(), syncStatus: 'local' };
      const next = { ...s, chat: [...s.chat, rec] };
      persist(next);
      return next;
    }),
    clearChat: () => setState((s) => {
      const next = { ...s, chat: createInitialState().chat };
      persist(next);
      return next;
    }),
    patchInterview: (patch) => setState((s) => {
      const next = { ...s, interview: { ...s.interview, ...patch } };
      persist(next);
      return next;
    }),
    logInterview: (questionId, score) => setState((s) => {
      const rec = { id: uid('log'), questionId, score, ts: Date.now(), updatedAt: nowIso(), syncStatus: 'local' } as any;
      const next = { ...s, interviewLog: [...s.interviewLog, rec] };
      persist(next);
      return next;
    }),
    refreshJobs,
    resetAll: () => {
      try { localStorage.removeItem('aivance.state.v1'); localStorage.removeItem('aivance.jobs.v1'); } catch { /* noop */ }
      setState(createInitialState());
    },
    notify,
    signInGoogle: async () => {
      const { signInWithGoogle } = await import('./auth');
      await signInWithGoogle();
    },
    sendMagicLink: async (email: string) => {
      const { sendMagicLink } = await import('./auth');
      return sendMagicLink(email);
    },
    verifyOtp: async (email: string, token: string) => {
      const { verifyOtp } = await import('./auth');
      const res = await verifyOtp(email, token);
      if (res.user) setAuthUser(res.user);
      return { error: res.error };
    },
    signOut: async () => {
      await authSignOut();
      setAuthUser(null);
    },
    loadSampleProfile: (field?: any) => {
      const sample = createSampleState(field ?? 'business');
      setState(sample);
      db.setAppState(sample).catch(() => {});
    },
    addCapturedApplication: (draft: CaptureDraft, stage: 'Discovery' | 'Applied' = 'Discovery') => {
      // Prevent duplicate pipeline cards from repeated capture calls.
      const norm = (v?: string) => (v ?? '').trim().toLowerCase();
      const urlKey = norm(draft.url).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      const existing = state.pipeline.find((p) => {
        const pUrl = norm(p.jobUrl).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
        if (urlKey && pUrl && urlKey === pUrl) return true;
        return norm(p.company) === norm(draft.company || 'Unknown company') && norm(p.role) === norm(draft.role || 'Untitled role');
      });
      if (existing) return existing.id;
      const id = uid('app');
      const now = nowIso();
      const rec: PipelineApplication = {
        id,
        company: draft.company || 'Unknown company',
        role: draft.role || 'Untitled role',
        location: draft.location || '',
        comp: draft.salary || '',
        stage,
        source: draft.source || 'Shared link',
        resumeName: '',
        jobUrl: draft.url,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'pending',
      };
      setState((s) => {
        const next = { ...s, pipeline: [rec, ...s.pipeline] };
        persist(next);
        return next;
      });
      enqueueMutation('applications', rec).catch(() => {});
      return id;
    },
    refreshQuota: () => setQuota(computeQuotaDisplay(loadLocalQuota())),
    canUseManagedAI: (applicationKey: string) => canUseManagedAI(loadLocalQuota(), applicationKey),
    consumeManagedAI: (applicationKey: string) => {
      const q = consumeManagedAI(loadLocalQuota(), applicationKey);
      saveLocalQuota(q);
      setQuota(computeQuotaDisplay(q));
    },
  }), [ready, authUser, syncStatusLocal, quota, notify, refreshJobs, persist]);

  const activeResume = useMemo(
    () => state.resumes.find((r) => r.id === state.activeResumeId) ?? state.resumes[0] ?? ({
      id: 'res-blank', name: 'Blank Resume', role: state.profile.targetRole || 'Professional',
      summary: '', skills: [], experience: [], education: '', updatedAt: nowIso(), syncStatus: 'local',
    } as any),
    [state.resumes, state.activeResumeId, state.profile.targetRole],
  );

  const jobById = useCallback(
    (id?: string) => (id ? jobSnapshot.jobs.find((j) => j.id === id) : undefined),
    [jobSnapshot.jobs],
  );

  // Saved search alerts: notify when new jobs match a saved search.
  useEffect(() => {
    if (!ready || !jobSnapshot.jobs.length || !state.savedSearches.length) return;
    let totalNew = 0;
    const updated = state.savedSearches.map((search) => {
      const matches = filterJobs(
        jobSnapshot.jobs,
        { query: search.query, countryCode: search.countryCode, workplace: search.workplace, type: search.type, minAts: search.minAts, directOnly: search.directOnly, savedOnly: false, savedIdSet: new Set() },
        activeResume,
      ).map((r) => r.job.id);
      // First time we see this search: seed baseline, no alert.
      if (!search.lastSeenIds || search.lastSeenIds.length === 0) {
        return { ...search, lastSeenIds: Array.from(new Set(matches)) };
      }
      const newIds = matches.filter((id) => !search.lastSeenIds.includes(id));
      totalNew += newIds.length;
      return { ...search, lastSeenIds: Array.from(new Set([...search.lastSeenIds, ...matches])) };
    });
    if (totalNew > 0) {
      notify(`${totalNew} new job${totalNew === 1 ? '' : 's'} match your saved searches`);
      if (state.settings.savedSearchNotifications) {
        if (isNativeApp()) void showNativeSavedSearchNotification(totalNew);
        else void showWebSavedSearchNotification(totalNew);
      }
    }
    if (updated.some((s, i) => s.lastSeenIds.length !== state.savedSearches[i].lastSeenIds.length)) {
      setState((prev) => ({ ...prev, savedSearches: updated }));
    }
  }, [jobSnapshot.fetchedAt]);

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