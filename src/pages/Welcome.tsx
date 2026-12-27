import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brand } from '../components/Logo';
import { useStore } from '../lib/store';
import { LANGS } from '../lib/i18n';
import { APP_VERSION, COUNTRIES } from '../data/seed';
import { CAREER_FIELDS, FIELD_ROLE_PRESETS } from '../lib/careers';
import { PROVIDERS, providerInfo } from '../lib/ai';
import type { AIProvider, CareerField } from '../types';

const TRACKS: Array<{ id: CareerField; label: string; desc: string }> = CAREER_FIELDS;

const STEPS = ['1. Region & Language', '2. Target Profile', '3. Ready'];

export default function Welcome() {
  const { state, updateProfile, updateSettings, notify } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState(state.settings.lang);
  const [countryCode, setCountryCode] = useState(state.settings.countryCode);
  const [name, setName] = useState(state.profile.name);
  const [targetRole, setTargetRole] = useState(state.profile.targetRole);
  const [track, setTrack] = useState<CareerField>(state.profile.careerField);
  const pickTrack = (id: CareerField) => {
    setTrack(id);
    if (!targetRole.trim()) setTargetRole(FIELD_ROLE_PRESETS[id][0]);
  };
  const [skills, setSkills] = useState(state.profile.skills.join(', '));
  const [provider, setProvider] = useState<AIProvider>(state.settings.aiProvider);
  const [key, setKey] = useState(state.settings.aiKey);
  const [model, setModel] = useState(state.settings.aiModel);
  const [baseUrl, setBaseUrl] = useState(state.settings.aiBaseUrl);

  const info = providerInfo(provider);

  const finish = (skip = false) => {
    if (skip) {
      updateSettings({ onboarded: true });
      navigate('/');
      return;
    }
    if (!name.trim() || !targetRole.trim()) {
      setStep(1);
      notify('Add your name and target role to continue');
      return;
    }
    updateProfile({
      name: name.trim(),
      targetRole: targetRole.trim(),
      careerField: track,
      skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
    });
    updateSettings({
      onboarded: true,
      lang,
      countryCode,
      aiProvider: provider,
      aiKey: key,
      aiModel: model,
      aiBaseUrl: baseUrl,
    });
    navigate('/');
  };

  const next = () => {
    if (step === 1 && (!name.trim() || !targetRole.trim())) {
      notify('Add your name and target role to continue');
      return;
    }
    setStep((s) => Math.min(2, s + 1));
  };

  return (
    <div className="welcome-wrap">
      <header className="welcome-top">
        <Brand sub="Career Companion" />
        <div className="row">
          <label className="chip outline" style={{ gap: 4 }}>
            <span className="ms sm">translate</span>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label="Language"
              style={{ background: 'transparent', border: 0, outline: 0, fontWeight: 600, fontSize: 12 }}
            >
              {LANGS.map((l) => <option key={l.code} value={l.code} style={{ background: '#1a1c20' }}>{l.label}</option>)}
            </select>
          </label>
          <button className="btn btn-outline btn-sm" onClick={() => finish(true)}>Skip for now</button>
        </div>
      </header>

      <div className="welcome-grid">
        <div className="stack">
          <div className="card c-teal welcome-hero">
            <div className="row between">
              <span className="tag mint"><span className="dot" /> FIRST-RUN SETUP</span>
              <span className="mono small" style={{ color: 'var(--on-teal)' }}>v{APP_VERSION} • Web</span>
            </div>
            <h2>Your Career Companion, ready in 30 seconds.</h2>
            <p>Tailor every resume to the exact JD, rehearse answers out loud, and track every recruiter conversation in one calm workspace.</p>
          </div>

          <div className="welcome-tiles">
            <div className="welcome-tile c-emerald">
              <div className="row between">
                <span className="ms">analytics</span>
                <span className="label">ATS</span>
              </div>
              <div className="big">94%</div>
              <div className="small strong">Live ATS &amp; Job Matching</div>
            </div>
            <div className="welcome-tile c-peri">
              <div className="row between">
                <span className="ms">record_voice_over</span>
                <span className="label">15 LANGS</span>
              </div>
              <div className="big">STAR</div>
              <div className="small strong">Voice Coach &amp; Outreach</div>
            </div>
          </div>

          <div className="card tight">
            <div className="row between">
              <span className="label muted">Unified Workspace Sync</span>
              <span className="small strong accent-emerald">Local-First</span>
            </div>
            <div className="grid g3" style={{ marginTop: 12, gap: 10 }}>
              {[['work', 'Jobs'], ['description', 'Resume'], ['view_kanban', 'Pipeline']].map(([icon, label]) => (
                <button key={label} className="card tight clickable" style={{ borderRadius: 14, textAlign: 'center', alignItems: 'center', display: 'flex', flexDirection: 'column', gap: 8 }} onClick={() => finish(true)}>
                  <span className="ms" style={{ color: 'var(--emerald)' }}>{icon}</span>
                  <span className="small strong">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="row" style={{ gap: 8 }}>
            {STEPS.map((s, i) => (
              <button key={s} className={`welcome-step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`} onClick={() => { if (i <= step) setStep(i); }}>
                {i < step ? <span className="ms sm">check</span> : null}
                {s}
              </button>
            ))}
          </div>

          <div className="card welcome-card">
            {step === 0 ? (
              <>
                <h3>Select your market &amp; language</h3>
                <p className="muted small">Tailors local job boards, salary currency, and UI copy across all 13 web tools.</p>
                <div className="form-grid mt-16">
                  <label>
                    <span className="field-label">Country / Region</span>
                    <select className="field" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
                      {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.currency} • {c.hub})</option>)}
                    </select>
                  </label>
                  <label>
                    <span className="field-label">App Language</span>
                    <select className="field" value={lang} onChange={(e) => setLang(e.target.value)}>
                      {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label} ({l.native})</option>)}
                    </select>
                  </label>
                </div>
                <div className="row between mt-24">
                  <span className="inline-note">You can change both later in Settings.</span>
                  <button className="btn btn-primary" onClick={next}>Continue <span className="ms sm">arrow_forward</span></button>
                </div>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <h3>Tell AiVance what you’re targeting</h3>
                <p className="muted small">Pick a quick-start track or customize your target role and skills.</p>
                <div className="form-grid mt-16">
                  <label>
                    <span className="field-label">Your Name</span>
                    <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Maya Patel" />
                  </label>
                  <label>
                    <span className="field-label">Target Role</span>
                    <input className="field" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. Marketing Associate" />
                  </label>
                </div>
                <div className="mt-16">
                  <span className="field-label">Quick-Start Track</span>
                  <div className="grid g2" style={{ gap: 10 }}>
                    {TRACKS.map((tr) => (
                      <button key={tr.id} className={`track-tile ${track === tr.id ? 'active' : ''}`} onClick={() => pickTrack(tr.id)}>
                        <b>{tr.label}</b>
                        <span>{tr.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <label className="mt-16" style={{ display: 'block' }}>
                  <span className="field-label">Core Skills</span>
                  <input className="field" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Communication, Excel, Project Management" />
                </label>
                <div className="row between mt-24">
                  <button className="btn btn-outline" onClick={() => setStep(0)}>Back</button>
                  <button className="btn btn-primary" onClick={next}>Continue <span className="ms sm">arrow_forward</span></button>
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <h3>You’re ready to go</h3>
                <p className="muted small">AiVance works right out of the box with no setup or API keys required.</p>
                <div className="notice mt-16">
                  <span className="ms sm">shield</span>
                  <span>Resume matching, drafting, and interview prep all work immediately. Sign in anytime from Settings to sync across phone and laptop.</span>
                </div>
                <details className="mt-16">
                  <summary className="small strong" style={{ cursor: 'pointer' }}>Advanced: use a custom AI provider key</summary>
                  <div className="stack-sm mt-12">
                    {PROVIDERS.map((p) => (
                      <button key={p.id} className={`track-tile ${provider === p.id ? 'active' : ''}`} onClick={() => setProvider(p.id)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <span>
                          <b style={{ display: 'block' }}>{p.label}</b>
                          <span>{p.hint}</span>
                        </span>
                        {provider === p.id ? <span className="ms sm">check_circle</span> : null}
                      </button>
                    ))}
                  </div>
                  {info.needsKey ? (
                    <div className="form-grid mt-12">
                      <label>
                        <span className="field-label">API Key (stored locally)</span>
                        <input className="field" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste your API key" autoComplete="off" />
                      </label>
                      <label>
                        <span className="field-label">Model</span>
                        <input className="field" value={model} onChange={(e) => setModel(e.target.value)} placeholder={info.model} />
                      </label>
                    </div>
                  ) : null}
                  {provider === 'ollama' ? (
                    <div className="form-grid mt-12">
                      <label>
                        <span className="field-label">Base Endpoint</span>
                        <input className="field" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder={info.baseUrl} />
                      </label>
                      <label>
                        <span className="field-label">Fallback Model</span>
                        <input className="field" value={model} onChange={(e) => setModel(e.target.value)} placeholder={info.model} />
                      </label>
                    </div>
                  ) : null}
                </details>
                <div className="row between mt-24">
                  <button className="btn btn-outline" onClick={() => setStep(1)}>Back</button>
                  <button className="btn btn-primary btn-lg" onClick={() => finish(false)}>Get Started <span className="ms">arrow_forward</span></button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
