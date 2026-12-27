import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { APP_VERSION, COUNTRIES, countryByCode } from '../data/seed';
import { LANGS } from '../lib/i18n';
import { PROVIDERS, askRemoteAI, isRemoteConfigured, providerInfo } from '../lib/ai';
import { syncedAgo } from '../lib/liveJobs';
import { requestNotificationPermission } from '../lib/notifications';
import { isPushSupported, subscribeToPush, unsubscribeFromPush } from '../lib/push';
import { IS_FOSS, IS_PLAY, IS_PAID_EDITION, getSelfHostedSupabase, setSelfHostedSupabase } from '../lib/edition';
import { resetSupabaseClient } from '../lib/supabase';
import { checkForAppUpdate } from '../lib/updater';
import { isNativeApp } from '../lib/notifications';
import { Modal, openExternal } from '../components/ui';
import AuthModal from '../components/AuthModal';
import type { AIProvider, ThemeMode } from '../types';

type Section = 'general' | 'ai' | 'tracking' | 'portals' | 'privacy';

const SECTIONS: Array<{ id: Section; label: string; icon: string }> = [
  { id: 'general', label: 'General & Market', icon: 'tune' },
  { id: 'ai', label: 'AI Engines', icon: 'neurology' },
  { id: 'tracking', label: 'Tracking & Sync', icon: 'sync' },
  { id: 'portals', label: 'Portals & Outreach', icon: 'travel_explore' },
  { id: 'privacy', label: 'Privacy & Data', icon: 'shield' },
];

export default function Settings() {
  const { state, updateSettings, resetAll, notify, jobs, jobSources, jobsFetchedAt, jobsLoading, jobsError, refreshJobs, authUser, signOut, setUpgradeModalOpen } = useStore();
  const navigate = useNavigate();
  const s = state.settings;
  const [section, setSection] = useState<Section>('general');
  const [testing, setTesting] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [sbUrl, setSbUrl] = useState(() => getSelfHostedSupabase().url);
  const [sbKey, setSbKey] = useState(() => getSelfHostedSupabase().anonKey);
  const country = countryByCode(s.countryCode);
  const info = providerInfo(s.aiProvider);

  const pickProvider = (id: AIProvider) => {
    const p = providerInfo(id);
    updateSettings({ aiProvider: id, aiModel: '', aiBaseUrl: id === 'ollama' ? (s.aiBaseUrl || p.baseUrl) : '' });
  };

  const testAI = async () => {
    if (s.aiProvider === 'local') {
      notify('Built-in local engine is active — no key needed');
      return;
    }
    setTesting(true);
    const reply = await askRemoteAI(s, 'You are a connectivity test. Reply with OK only.', 'Test connection');
    setTesting(false);
    if (reply) notify(`Connected: ${providerInfo(s.aiProvider).label}`);
    else notify('Provider unreachable — the local engine will be used as fallback');
  };

  const toggleFollowUpNotifications = async (enabled: boolean) => {
    if (!enabled) {
      updateSettings({ followUpNotifications: false });
      notify('Follow-up notifications off');
      return;
    }
    const granted = await requestNotificationPermission();
    updateSettings({ followUpNotifications: granted });
    notify(granted ? 'Follow-up notifications on' : 'Notifications are blocked. Allow them in your browser or Android settings.');
  };

  const toggleSavedSearchNotifications = async (enabled: boolean) => {
    if (!enabled) {
      updateSettings({ savedSearchNotifications: false });
      notify('Job alert notifications off');
      return;
    }
    const granted = await requestNotificationPermission();
    updateSettings({ savedSearchNotifications: granted });
    notify(granted ? 'Job alert notifications on' : 'Notifications are blocked. Allow them in your browser or Android settings.');
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aivance-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Data exported as JSON');
  };

  const doReset = () => {
    resetAll();
    setResetOpen(false);
    navigate('/welcome');
  };

  return (
    <div className="stack">
      <div className="row between wrap">
        <div className="settings-nav" style={{ marginBottom: 0 }}>
          {SECTIONS.map((sec) => (
            <button key={sec.id} className={section === sec.id ? 'active' : ''} onClick={() => setSection(sec.id)}>
              <span className="ms sm">{sec.icon}</span> {sec.label}
            </button>
          ))}
        </div>
        <div className="row">
          <span className="chip outline sm">v{APP_VERSION}</span>
          <span className="chip teal sm">{isRemoteConfigured(s) ? providerInfo(s.aiProvider).label : 'Local engine'}</span>
          <span className="small strong accent-emerald">Auto-saved</span>
        </div>
      </div>

      {section === 'general' ? (
        <div className="split">
          <section className="card">
            <h2 className="h2">App Language &amp; Region</h2>
            <p className="small muted mt-4">{LANGS.length} languages. Applies across Career HQ, Jobs, Resume and Assistant. Automatically calibrates salary currency and local portals.</p>
            <div className="form-grid mt-16">
              <label>
                <span className="field-label">Country</span>
                <select className="field" value={s.countryCode} onChange={(e) => updateSettings({ countryCode: e.target.value })}>
                  {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </label>
              <label>
                <span className="field-label">Language</span>
                <select className="field" value={s.lang} onChange={(e) => updateSettings({ lang: e.target.value })}>
                  {LANGS.map((l) => <option key={l.code} value={l.code}>{l.native} — {l.label}</option>)}
                </select>
              </label>
              <label>
                <span className="field-label">Target Compensation Band</span>
                <input className="field" value={country.band} readOnly />
              </label>
              <label>
                <span className="field-label">Currency / Hub</span>
                <input className="field" value={`${country.currency} • ${country.hub}`} readOnly />
              </label>
              <label className="full">
                <span className="field-label">Appearance</span>
                <div className="seg" role="group" aria-label="Theme preference">
                  {([
                    { id: 'system', label: 'System' },
                    { id: 'light', label: 'Light' },
                    { id: 'dark', label: 'Dark' },
                  ] as Array<{ id: ThemeMode; label: string }>).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={(s.theme ?? 'system') === opt.id ? 'active' : ''}
                      aria-pressed={(s.theme ?? 'system') === opt.id}
                      onClick={() => updateSettings({ theme: opt.id })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </label>
            </div>
            <div className="notice mt-16">
              <span className="ms sm">translate</span>
              <span>Navigation and page titles follow your language. Job descriptions, letters and profile content stay in the language you write them in.</span>
            </div>
          </section>
          <div className="stack">
            <section className="card c-mint">
              <div className="label">Live UI Copy Preview</div>
              <div className="strong mt-8">Today: {state.profile.name || 'Welcome'} • {state.profile.targetRole || 'Career Companion'}</div>
              <div className="small mt-8">Assistant: Ask about your resume, jobs, or interview prep…</div>
            </section>
            <section className="card tight">
              <div className="h3">Candidate Identity</div>
              <p className="small muted mt-4">Name, target role, core skills, work authorization and letterhead live in Profile.</p>
              <Link to="/profile" className="btn btn-primary btn-sm mt-12">Open Profile <span className="ms sm">arrow_forward</span></Link>
            </section>
            <section className="card tight">
              <div className="h3">About AiVance</div>
              <p className="small muted mt-4">v{APP_VERSION} ({IS_FOSS ? 'FOSS' : IS_PLAY ? 'Play' : 'Pro'}) • Cross-platform career companion for Web &amp; Android. Local-first IndexedDB storage with optional Supabase cloud sync.</p>
              <div className="row wrap mt-8" style={{ gap: 8 }}>
                {!IS_PLAY ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={checkingUpdate}
                    onClick={async () => {
                      setCheckingUpdate(true);
                      const info = await checkForAppUpdate({ force: true });
                      setCheckingUpdate(false);
                      if (!info) notify(isNativeApp() ? 'No update info available yet' : 'Web updates install automatically');
                      else if (!info.available) notify(`You are on the latest version (v${APP_VERSION})`);
                      else {
                        notify(`Update v${info.latestVersion} available`);
                        openExternal(info.apkUrl);
                      }
                    }}
                  >
                    <span className="ms sm" aria-hidden="true">system_update</span>
                    {checkingUpdate ? 'Checking…' : 'Check for updates'}
                  </button>
                ) : null}
                <a className="link small break" href="https://github.com/BangerSoul/Aivance" target="_blank" rel="noopener noreferrer">github.com/BangerSoul/Aivance</a>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {section === 'ai' ? (
        <div className="split">
          <section className="card">
            <div className="card-head">
              <h2>Cloud &amp; Local AI Providers</h2>
              <span className="tag teal">Keys stay local</span>
            </div>
            <p className="small muted mt-4">Select the engine for Assistant, Cover Letter drafting and Summary optimization. If a cloud call fails, AiVance falls back to the built-in local engine automatically.</p>
            <div className="stack-sm mt-16">
              {PROVIDERS.map((p) => (
                <button key={p.id} className={`track-tile ${s.aiProvider === p.id ? 'active' : ''}`} onClick={() => pickProvider(p.id)}>
                  <div className="row between" style={{ width: '100%' }}>
                    <b>{p.label}</b>
                    {s.aiProvider === p.id ? <span className="ms sm">check_circle</span> : null}
                  </div>
                  <span>{p.hint}</span>
                </button>
              ))}
            </div>
            {s.aiProvider !== 'local' ? (
              <div className="form-grid mt-16">
                {info.needsKey ? (
                  <label>
                    <span className="field-label">API Key</span>
                    <input className="field" type="password" value={s.aiKey} onChange={(e) => updateSettings({ aiKey: e.target.value })} placeholder={`Paste your ${info.label} key`} autoComplete="off" />
                  </label>
                ) : null}
                <label>
                  <span className="field-label">Model</span>
                  <input className="field" value={s.aiModel} onChange={(e) => updateSettings({ aiModel: e.target.value })} placeholder={info.model} />
                </label>
                {s.aiProvider === 'ollama' ? (
                  <label className="full">
                    <span className="field-label">Base Endpoint</span>
                    <input className="field" value={s.aiBaseUrl} onChange={(e) => updateSettings({ aiBaseUrl: e.target.value })} placeholder={info.baseUrl} />
                  </label>
                ) : null}
              </div>
            ) : null}
            <div className="row wrap mt-16">
              <button className="btn btn-primary btn-sm" onClick={testAI} disabled={testing}>
                <span className="ms sm">wifi_talking</span> {testing ? 'Testing…' : 'Verify Active Gateway'}
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => { updateSettings({ aiProvider: 'local', aiKey: '' }); notify('Switched to built-in local engine'); }}>Use Local Engine</button>
            </div>
            <p className="tiny muted mt-8">Keys are stored in localStorage on this device. Calls go directly from the app to the provider you choose.</p>
          </section>
          <div className="stack">
            <section className="card c-teal">
              <div className="label">Runtime</div>
              <h2 className="h2 mt-8">{info.label}</h2>
              <div className="small mt-8" style={{ color: 'rgba(255,255,255,0.82)' }}>{info.hint}</div>
              <div className="compartment">
                <div className="row between small"><span style={{ color: 'var(--on-teal)' }}>Default model</span><span className="mono">{s.aiModel || info.model}</span></div>
                <div className="row between small mt-8"><span style={{ color: 'var(--on-teal)' }}>Fallback</span><span>Built-in local engine</span></div>
                <div className="row between small mt-8"><span style={{ color: 'var(--on-teal)' }}>Key needed</span><span>{info.needsKey ? (s.aiKey ? 'Provided' : 'Missing') : 'No'}</span></div>
              </div>
            </section>
            <section className="card tight">
              <div className="h3">Where the engine is used</div>
              <ul className="bullet-list mt-8">
                <li>Career Assistant replies</li>
                <li>Cover letter fresh drafts</li>
                <li>Resume summary optimization</li>
              </ul>
              <p className="tiny muted mt-8">ATS scoring, roadmap progress and pipeline tracking always run on-device.</p>
            </section>
          </div>
        </div>
      ) : null}

      {section === 'tracking' ? (
        <div className="split">
          <section className="card">
            <h2 className="h2">Automated Application Tracking</h2>
            <p className="small muted mt-4">Read-only inbox sync, live portal diffing schedule and direct apply capture.</p>
            <div className="kv-row mt-12">
              <div>
                <div className="small strong">Share Target &amp; Extension Capture</div>
                <div className="tiny muted">Save a job as Applied from the Android share sheet or the browser extension.</div>
              </div>
              <label className="switch">
                <input type="checkbox" checked={s.extensionCapture} onChange={(e) => updateSettings({ extensionCapture: e.target.checked })} />
                <span />
              </label>
            </div>
            <div className="kv-row">
              <div>
                <div className="small strong">Live Portal Diffing Schedule</div>
                <div className="tiny muted">How often live job feeds refresh automatically when you open the app.</div>
              </div>
              <div className="seg">
                {(['6h', 'Daily', 'Manual'] as const).map((v) => (
                  <button key={v} className={s.portalSync === v ? 'active' : ''} onClick={() => updateSettings({ portalSync: v })}>{v === '6h' ? 'Every 6h' : v}</button>
                ))}
              </div>
            </div>
            <div className="kv-row">
              <div>
                <div className="small strong">Flag Silent Applications</div>
                <div className="tiny muted">Mark Applied roles with no reply after this many days.</div>
              </div>
              <input className="field" type="number" min={3} max={60} style={{ width: 92 }} value={s.followUpDays} onChange={(e) => updateSettings({ followUpDays: Math.max(3, Math.min(60, Number(e.target.value) || 14)) })} aria-label="Follow up days" />
            </div>
            <div className="kv-row">
              <div>
                <div className="small strong">Follow-Up Notifications</div>
                <div className="tiny muted">Alert this device when an Applied role has no reply after the window. Android uses local notifications. Web shows a browser notification while AiVance is open.</div>
              </div>
              <label className="switch">
                <input type="checkbox" checked={s.followUpNotifications} onChange={(e) => void toggleFollowUpNotifications(e.target.checked)} />
                <span />
              </label>
            </div>
            <div className="kv-row">
              <div>
                <div className="small strong">Saved Search Job Alerts</div>
                <div className="tiny muted">Alert this device when new jobs match a saved search. Android uses local notifications. On web, alerts only run while AiVance is open.</div>
              </div>
              <label className="switch">
                <input type="checkbox" checked={s.savedSearchNotifications} onChange={(e) => void toggleSavedSearchNotifications(e.target.checked)} />
                <span />
              </label>
            </div>
            {isPushSupported() ? (
              <div className="kv-row">
                <div>
                  <div className="small strong">Push alerts (works when closed)</div>
                  <div className="tiny muted">Subscribe this browser to backend push so saved-search alerts reach you even when AiVance is closed. Requires sign-in and a deployed backend.</div>
                </div>
                <div className="row wrap" style={{ gap: 6 }}>
                  <button className="btn btn-primary btn-sm" onClick={async () => {
                    const res = await subscribeToPush();
                    notify(res.ok ? 'Push alerts enabled' : (res.error ?? 'Push subscribe failed'));
                  }}>Enable push</button>
                  <button className="btn btn-outline btn-sm" onClick={async () => {
                    await unsubscribeFromPush();
                    notify('Push alerts disabled');
                  }}>Disable</button>
                </div>
              </div>
            ) : null}
            <section className="card tight mt-12">
              <div className="h3">Account &amp; Cloud Sync</div>
              <p className="small muted mt-4">{authUser ? `Signed in as ${authUser.email}` : 'Guest mode — data stays on this device.'}</p>
              <div className="row wrap mt-8">
                {authUser ? (
                  <button className="btn btn-outline btn-sm" onClick={() => { void signOut(); notify('Signed out'); }}>Sign out</button>
                ) : (
                  <button className="btn btn-primary btn-sm" onClick={() => setAuthOpen(true)}>Sign in</button>
                )}
                {IS_PAID_EDITION ? (
                  <button className="btn btn-outline btn-sm" onClick={() => setUpgradeModalOpen(true)}>Plan &amp; Billing</button>
                ) : null}
              </div>
              {IS_FOSS ? (
                <details className="mt-12">
                  <summary className="small strong" style={{ cursor: 'pointer' }}>Self-hosted Supabase (optional)</summary>
                  <div className="form-grid mt-8">
                    <label className="full">
                      <span className="field-label">Supabase URL</span>
                      <input className="field" value={sbUrl} onChange={(e) => setSbUrl(e.target.value)} placeholder="https://your-project.supabase.co" />
                    </label>
                    <label className="full">
                      <span className="field-label">Anon Key</span>
                      <input className="field" value={sbKey} onChange={(e) => setSbKey(e.target.value)} placeholder="eyJ..." />
                    </label>
                  </div>
                  <div className="row wrap mt-8">
                    <button className="btn btn-outline btn-sm" onClick={() => {
                      const res = setSelfHostedSupabase(sbUrl, sbKey);
                      if (!res.ok) {
                        notify(res.error ?? 'Could not save server settings');
                        return;
                      }
                      resetSupabaseClient();
                      notify(sbUrl.trim() ? 'Self-hosted Supabase saved' : 'Self-hosted Supabase cleared');
                    }}>Save server</button>
                  </div>
                </details>
              ) : null}
            </section>
          </section>
          <div className="stack">
            <section className="card tight">
              <div className="h3">Share Target &amp; Browser Extension</div>
              <p className="small muted mt-4">On Android, open a job in any app and tap Share → AiVance to review and save it. On desktop, load the extension from the <code>extension</code> folder, open a job page, and click “Save to AiVance”.</p>
            </section>
          </div>
        </div>
      ) : null}

      {section === 'portals' ? (
        <div className="split">
          <section className="card">
            <h2 className="h2">Live Job Feeds</h2>
            <p className="small muted mt-4">Roles are fetched directly in your browser from public job boards.</p>
          </section>
          <div className="stack">
            <section className="card tight">
              <div className="card-head"><span className="h3">Live Job Feeds</span><span className="tag teal">{jobs.length} live roles</span></div>
              <div className="mt-8">
                {jobSources.map((f) => (
                  <div className="kv-row" key={f.id}>
                    <div>
                      <div className="small strong">{f.name}</div>
                      <div className="tiny muted">{f.detail}{f.ok ? '' : ` • ${f.error ?? 'Unavailable'}`}</div>
                    </div>
                    <span className={`tag ${f.ok ? 'teal' : 'warn'}`}>{f.ok ? `${f.count} roles` : 'Failed'}</span>
                  </div>
                ))}
                {jobSources.length === 0 ? <p className="small muted">No sync results yet. Press Refresh Live Jobs to fetch roles.</p> : null}
              </div>
              {jobsError ? <div className="notice warn mt-12"><span className="ms sm">info</span><span>{jobsError}</span></div> : null}
              <div className="row wrap mt-12">
                <button className="btn btn-primary btn-sm" onClick={() => void refreshJobs()} disabled={jobsLoading}>
                  <span className="ms sm">sync</span> {jobsLoading ? 'Syncing…' : 'Refresh Live Jobs'}
                </button>
                <span className="tiny muted">Synced {syncedAgo(jobsFetchedAt)}</span>
              </div>
              <p className="tiny muted mt-8">Roles are fetched directly in your browser from public company boards (Greenhouse, Lever, SmartRecruiters) and remote job APIs (Jobicy, Remotive, Arbeitnow).</p>
            </section>
          </div>
        </div>
      ) : null}

      {section === 'privacy' ? (
        <div className="split">
          <section className="card">
            <h2 className="h2">Privacy &amp; Device Data</h2>
            <p className="small muted mt-4">Your profile, resumes, applications, letters, and chats are cached locally in IndexedDB and sync to Supabase only if you sign in.</p>
            <div className="kv-row mt-12"><span className="small muted">Resume versions</span><span className="small strong mono">{state.resumes.length}</span></div>
            <div className="kv-row"><span className="small muted">Tracked applications</span><span className="small strong mono">{state.pipeline.length}</span></div>
            <div className="kv-row"><span className="small muted">Saved letters</span><span className="small strong mono">{state.letters.length}</span></div>
            <div className="kv-row"><span className="small muted">Chat messages</span><span className="small strong mono">{state.chat.length}</span></div>
            <div className="row wrap mt-16">
              <button className="btn btn-primary btn-sm" onClick={exportData}><span className="ms sm">download</span> Export My Data</button>
              <button className="btn btn-danger btn-sm" onClick={() => setResetOpen(true)}><span className="ms sm">restart_alt</span> Reset All Data</button>
            </div>
            <p className="tiny muted mt-8">Export downloads a JSON file with your full local state. Reset clears local storage and returns to first-run setup.</p>
          </section>
          <div className="stack">
            <section className="card c-mint">
              <div className="label">On-Device Matching</div>
              <p className="small mt-8">ATS keyword matching, resume scoring and roadmap progress always run locally. Resume text is never shared with ad placements.</p>
            </section>
            <section className="card tight">
              <div className="h3">AI Key Handling</div>
              <p className="small muted mt-4">Cloud AI keys are stored locally. When you trigger an AI feature, only that prompt is sent directly to your selected provider.</p>
              <button className="btn btn-outline btn-sm mt-12" onClick={() => setSection('ai')}>Review AI Engines</button>
            </section>
          </div>
        </div>
      ) : null}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset all local data?"
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setResetOpen(false)}>Cancel</button>
            <button className="btn btn-danger btn-sm" onClick={doReset}>Reset &amp; Start Over</button>
          </>
        }
      >
        <p className="small muted">This deletes your profile, saved jobs, pipeline, resumes, roadmap progress, letters and chat from this device. It cannot be undone.</p>
      </Modal>
    </div>
  );
}
