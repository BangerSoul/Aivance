import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { analyzeMatch, jobText, optimizeResumeWithKeywords, optimizeSummary } from '../lib/engine';
import { askRemoteAI, isRemoteConfigured, askManagedAI } from '../lib/ai';
import { IS_PAID_EDITION } from '../lib/edition';
import { diffResumes } from '../lib/resumeDiff';
import { importResumeFile } from '../lib/resumeImport';
import { printResume } from '../components/ui';
import AuthModal from '../components/AuthModal';
import QuotaPill from '../components/QuotaPill';
import type { ResumeVersion } from '../types';

type Tab = 'ats' | 'versions' | 'compare' | 'editor';

export default function Resume() {
  const { state, activeResume, saveResume, addResume, setActiveResume, updateProfile, notify, jobs, jobById, jobsLoading, refreshQuota, authUser, setUpgradeModalOpen } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('ats');
  const [jobId, setJobId] = useState('');
  const [customJd, setCustomJd] = useState<string | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [draft, setDraft] = useState<ResumeVersion>(activeResume);
  const [authOpen, setAuthOpen] = useState(false);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(activeResume);
  }, [activeResume.id, activeResume.updatedAt]);

  const importFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const parsed = await importResumeFile(file, state.profile.targetRole);
      addResume(parsed.resume);
      updateProfile({
        ...parsed.profile,
        ...(parsed.resume.skills.length ? { skills: parsed.resume.skills } : {}),
      });
      setTab('editor');
      notify(`Imported ${parsed.resume.name} as your active resume. Review the fields in the editor.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not read this resume file.');
    } finally {
      setImporting(false);
    }
  };

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      style={{ display: 'none' }}
      onChange={importFile}
      aria-label="Import resume file"
    />
  );

  const importButton = (
    <button className="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()} disabled={importing}>
      <span className="ms sm">{importing ? 'hourglass_top' : 'upload_file'}</span> {importing ? 'Reading resume…' : 'Import Resume'}
    </button>
  );

  const job = jobById(jobId) ?? jobById(state.savedJobIds[0]) ?? jobs[0];

  if (!job) {
    return (
      <div className="stack-lg">
        <div className="row between wrap">
          <p className="muted small">Import an existing PDF or DOCX resume to fill the structured editor.</p>
          {importButton}
        </div>
        {fileInput}
        <div className="card empty">
          <span className="ms">{jobsLoading ? 'sync' : 'work_off'}</span>
          <b>{jobsLoading ? 'Loading live roles…' : 'No live role loaded yet'}</b>
          <span className="small">Resume scoring needs a live job description. Refresh job sources, then pick a role here.</span>
          <Link to="/jobs" className="btn btn-primary btn-sm mt-8">Open Jobs</Link>
        </div>
      </div>
    );
  }

  const jd = customJd ?? jobText(job);
  const match = analyzeMatch(activeResume, jd);
  const edited = jd !== jobText(job);

  const selectJob = (id: string) => {
    setJobId(id);
    setCustomJd(null);
  };

  const addKeyword = (kw: string) => {
    saveResume(optimizeResumeWithKeywords(activeResume, [kw]));
    notify(`Added “${kw}” to ${activeResume.name}`);
  };

  const runOptimize = async () => {
    setOptimizing(true);
    let summary = optimizeSummary(activeResume, jd, state.profile.experienceYears, job.title);
    let note = 'Summary optimized with local engine';
    const appKey = `${job.id}::summary`;
    if (IS_PAID_EDITION) {
      const managed = await askManagedAI(
        'resume_summary',
        'You are an ATS resume writer. Return only a 2-sentence professional summary, no markdown.',
        `Rewrite this resume summary for the role "${job.title}" at ${job.company}.\nCurrent summary: ${activeResume.summary}\nJob description: ${jd}\nInclude missing keywords: ${match.missing.join(', ') || 'none'}.\nCandidate: ${state.profile.experienceYears}+ years, skills: ${activeResume.skills.join(', ')}.`,
        appKey,
      );
      if (managed.text) {
        summary = managed.text;
        refreshQuota();
        note = 'Summary optimized with managed AI';
      } else if (managed.error === 'QUOTA_EXCEEDED') {
        note = 'Free quota reached — using local engine';
        setUpgradeModalOpen(true);
      } else if (managed.error === 'AUTH_REQUIRED' && !authUser) {
        setAuthOpen(true);
      }
    }
    if (note === 'Summary optimized with local engine' && isRemoteConfigured(state.settings)) {
      const remote = await askRemoteAI(
        state.settings,
        'You are an ATS resume writer. Return only a 2-sentence professional summary, no markdown.',
        `Rewrite this resume summary for the role "${job.title}" at ${job.company}.\nCurrent summary: ${activeResume.summary}\nJob description: ${jd}\nInclude missing keywords: ${match.missing.join(', ') || 'none'}.\nCandidate: ${state.profile.experienceYears}+ years, skills: ${activeResume.skills.join(', ')}.`,
      );
      if (remote) {
        summary = remote;
        note = 'Summary optimized with custom AI';
      }
    }
    saveResume({
      ...activeResume,
      summary,
      skills: Array.from(new Set([...activeResume.skills, ...match.missing])),
    });
    setOptimizing(false);
    notify(note);
  };

  const duplicateVersion = () => {
    const name = `${job.company.split(' ')[0]} — v${state.resumes.length + 1}`;
    addResume({
      name,
      role: activeResume.role,
      summary: activeResume.summary,
      skills: [...activeResume.skills],
      experience: activeResume.experience.map((e) => ({ ...e, bullets: [...e.bullets] })),
      education: activeResume.education,
    });
    notify(`Created ${name}`);
  };

  const saveDraft = () => {
    saveResume(draft);
    notify('Resume saved');
  };

  const downloadResume = () => {
    const ok = printResume(activeResume, state.profile);
    notify(ok ? 'Print dialog open — choose “Save as PDF”' : 'Allow pop-ups to download the PDF');
  };

  return (
    <>
    <div className="stack-lg">
      <div className="row between wrap">
        <div className="tabs">
          <div className="seg">
            <button className={tab === 'ats' ? 'active' : ''} onClick={() => setTab('ats')}><span className="ms sm">fact_check</span> ATS Optimizer</button>
            <button className={tab === 'versions' ? 'active' : ''} onClick={() => setTab('versions')}>Versions ({state.resumes.length})</button>
            {state.resumes.length >= 2 ? (
              <button className={tab === 'compare' ? 'active' : ''} onClick={() => setTab('compare')}>Compare</button>
            ) : null}
            <button className={tab === 'editor' ? 'active' : ''} onClick={() => setTab('editor')}>Editor</button>
          </div>
        </div>
        <div className="row wrap">
          <span className="chip outline sm">Active: {activeResume.name}</span>
          {importButton}
          <button className="btn btn-outline btn-sm" onClick={downloadResume}><span className="ms sm">download</span> Download PDF</button>
        </div>
      </div>
      {fileInput}

      {tab === 'ats' ? (
        <div className="resume-grid">
          <div className="stack">
            <section className="card c-peri">
              <div className="card-head">
                <span className="label">Target Job Description</span>
                <span className="small strong">Live reactive</span>
              </div>
              <select className="field mt-12" value={job.id} onChange={(e) => selectJob(e.target.value)} aria-label="Target job">
                {jobs.map((j) => <option key={j.id} value={j.id} style={{ background: '#1a1a40' }}>{j.title} — {j.company}</option>)}
              </select>
              <textarea
                className="field mt-12"
                style={{ minHeight: 170 }}
                value={jd}
                onChange={(e) => setCustomJd(e.target.value)}
                aria-label="Job description"
              />
              <div className="mono small mt-8" style={{ fontWeight: 600 }}>{job.city} / {job.country} • {job.salaryLabel} / yr</div>
              <div className="small mt-8" style={{ opacity: 0.78 }}>Editing the job description recalculates ATS keyword match automatically.</div>
            </section>

            <section className="card tight">
              <div className="card-head">
                <span className="label muted">Baseline Resume Default</span>
                <span className="small strong accent-emerald">Auto-saved</span>
              </div>
              <select className="field mt-12" value={activeResume.id} onChange={(e) => setActiveResume(e.target.value)} aria-label="Baseline resume">
                {state.resumes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <p className="small muted mt-8">Used as the starting baseline for new ATS checks and tailored versions. Switching here updates every ATS score in the app.</p>
            </section>
          </div>

          <div className="stack">
            <section className="card c-teal flush">
              <div className="row between" style={{ padding: '20px 20px 16px', alignItems: 'center' }}>
                <div>
                  <span className="tag mint">ATS MATCH</span>
                  <h2 className="h2" style={{ marginTop: 10 }}>ATS Match Score</h2>
                  <div className="small" style={{ color: 'rgba(255,255,255,0.78)', marginTop: 4 }}>
                    Analysis complete • {match.matched.length} of {match.keywords.length} keywords matched
                  </div>
                  <div className="small" style={{ color: 'var(--on-teal)', marginTop: 8 }}>{edited ? 'Custom JD (edited)' : `${job.title} — ${job.company}`}</div>
                </div>
                <div className="ats-score">{match.score}%</div>
              </div>
              <div style={{ background: 'var(--surface)', color: 'var(--text)', borderEndStartRadius: 20, borderEndEndRadius: 20, padding: 20 }}>
                <div className="grid g2" style={{ gap: 18 }}>
                  <div>
                    <div className="label muted">Matched Keywords</div>
                    <div className="row wrap mt-8" style={{ gap: 6 }}>
                      {match.matched.map((k) => <span key={k} className="chip emerald sm">{k}</span>)}
                      {match.matched.length === 0 ? <span className="small muted">None yet</span> : null}
                    </div>
                  </div>
                  <div>
                    <div className="label muted">Missing Keywords (click to include)</div>
                    <div className="row wrap mt-8" style={{ gap: 6 }}>
                      {match.missing.map((k) => (
                        <button key={k} className="chip mint btn-like sm skill-chip" onClick={() => addKeyword(k)}>+ {k}</button>
                      ))}
                      {match.missing.length === 0 ? <span className="chip emerald sm">All keywords covered <span className="ms sm">check</span></span> : null}
                    </div>
                  </div>
                </div>
                <hr className="divider" />
                <div className="row between wrap">
                  <span className="strong">Summary Optimization</span>
                  <QuotaPill />
                  <button className="btn btn-primary btn-sm" onClick={runOptimize} disabled={optimizing}>
                    <span className="ms sm">auto_fix_high</span> {optimizing ? 'Optimizing…' : 'Optimize Summary Section'}
                  </button>
                </div>
                <div className="card c-mint tight mt-12" style={{ borderRadius: 16 }}>
                  <div className="row between">
                    <span className="label">AI-Optimized Summary</span>
                    <span className="small strong">Ready</span>
                  </div>
                  <p className="mt-8" style={{ lineHeight: 1.6, fontSize: 13.5 }}>{optimizeSummary(activeResume, jd, state.profile.experienceYears, job.title)}</p>
                </div>
                <div className="row wrap mt-16">
                  <button className="btn btn-outline btn-sm" onClick={() => navigate('/cover-letter')}><span className="ms sm">edit_document</span> Generate Matching Cover Letter</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/jobs/${job.id}`)}>View this role <span className="ms sm">arrow_forward</span></button>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {tab === 'versions' ? (
        <div className="stack">
          <div className="row between wrap">
            <p className="muted small">Every version is scored against the current target job description. Import a PDF or DOCX to add your real resume.</p>
            <div className="row wrap">
              {importButton}
              <button className="btn btn-outline btn-sm" onClick={duplicateVersion}><span className="ms sm">add</span> New Version</button>
            </div>
          </div>
          <div className="grid g2">
            {state.resumes.map((r) => {
              const m = analyzeMatch(r, jd);
              const isActive = r.id === activeResume.id;
              return (
                <article className={`card ${isActive ? 'c-teal' : ''}`} key={r.id}>
                  <div className="row between">
                    <span className={`tag ${isActive ? 'mint' : 'ghost'}`}>{isActive ? 'Active baseline' : 'Version'}</span>
                    <span className="mono small" style={{ color: isActive ? 'var(--on-teal)' : 'var(--emerald)' }}>{m.score}% ATS</span>
                  </div>
                  <h3 className="h3 mt-12">{r.name}</h3>
                  <div className="small muted mt-4">{r.role} • Updated {new Date(r.updatedAt ?? Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                  <p className="small mt-8" style={{ opacity: 0.85, lineHeight: 1.55 }}>{r.summary}</p>
                  <div className="row wrap mt-12" style={{ gap: 6 }}>
                    {r.skills.slice(0, 6).map((s) => <span key={s} className={`chip sm ${isActive ? 'mint' : 'muted'}`}>{s}</span>)}
                  </div>
                  <div className="row wrap mt-16">
                    <button className="btn btn-sm btn-primary" disabled={isActive} onClick={() => { setActiveResume(r.id); notify(`${r.name} set as baseline`); }}>
                      {isActive ? 'Current baseline' : 'Use as baseline'}
                    </button>
                    <button className="btn btn-sm btn-outline" onClick={() => { setActiveResume(r.id); setTab('editor'); }}>Edit</button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {tab === 'compare' && state.resumes.length >= 2 ? (() => {
        const resA = state.resumes.find((r) => r.id === compareA) ?? state.resumes[0];
        const resB = state.resumes.find((r) => r.id === compareB) ?? state.resumes[1] ?? state.resumes[0];
        const diff = diffResumes(resA, resB, jd);
        return (
          <section className="card">
            <div className="card-head wrap">
              <h2>Compare Resume Versions</h2>
              {diff.atsDelta !== null ? (
                <span className={`chip sm ${diff.atsDelta > 0 ? 'emerald' : diff.atsDelta < 0 ? 'warn' : 'outline'}`}>
                  ATS: {diff.atsA}% → {diff.atsB}% ({diff.atsDelta > 0 ? '+' : ''}{diff.atsDelta}%)
                </span>
              ) : null}
            </div>
            <div className="form-grid mt-12">
              <label>
                <span className="field-label">Baseline (A)</span>
                <select className="field" value={resA.id} onChange={(e) => setCompareA(e.target.value)}>
                  {state.resumes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </label>
              <label>
                <span className="field-label">Compared (B)</span>
                <select className="field" value={resB.id} onChange={(e) => setCompareB(e.target.value)}>
                  {state.resumes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </label>
            </div>
            <div className="grid g2 mt-16" style={{ gap: 16 }}>
              <div className="card tight" style={{ background: 'var(--surface-2)' }}>
                <div className="label muted">Summary (A)</div>
                <p className="small soft mt-8">{diff.summaryA || 'Empty'}</p>
              </div>
              <div className="card tight" style={{ background: 'var(--surface-2)' }}>
                <div className="label muted">Summary (B) {diff.summaryChanged ? '• Changed' : '• Identical'}</div>
                <p className="small soft mt-8">{diff.summaryB || 'Empty'}</p>
              </div>
            </div>
            <div className="grid g2 mt-16" style={{ gap: 16 }}>
              <div>
                <div className="label muted">Skills added in B</div>
                <div className="row wrap mt-8" style={{ gap: 6 }}>
                  {diff.skillsAdded.map((s) => <span key={s} className="chip emerald sm">+ {s}</span>)}
                  {diff.skillsAdded.length === 0 ? <span className="small muted">None</span> : null}
                </div>
              </div>
              <div>
                <div className="label muted">Skills removed from A</div>
                <div className="row wrap mt-8" style={{ gap: 6 }}>
                  {diff.skillsRemoved.map((s) => <span key={s} className="chip warn sm">− {s}</span>)}
                  {diff.skillsRemoved.length === 0 ? <span className="small muted">None</span> : null}
                </div>
              </div>
            </div>
            {(diff.bulletsAdded.length || diff.bulletsRemoved.length) ? (
              <div className="grid g2 mt-16" style={{ gap: 16 }}>
                <div>
                  <div className="label muted">Bullets added in B</div>
                  <ul className="bullet-list mt-8 small">
                    {diff.bulletsAdded.map((b, i) => <li key={i}>+ {b}</li>)}
                  </ul>
                </div>
                <div>
                  <div className="label muted">Bullets removed from A</div>
                  <ul className="bullet-list mt-8 small">
                    {diff.bulletsRemoved.map((b, i) => <li key={i}>− {b}</li>)}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="small muted mt-16">Experience bullets are identical across these two versions.</p>
            )}
          </section>
        );
      })() : null}

      {tab === 'editor' ? (
        <div className="resume-grid">
          <section className="card">
            <div className="card-head"><h2>Resume Letterhead</h2><span className="tag mint">Auto-saved</span></div>
            <div className="row mt-16">
              <div className="timeline-icon teal"><span className="ms">description</span></div>
              <div>
                <div className="strong">{state.profile.name}</div>
                <div className="small muted">{draft.role} • {state.profile.location}</div>
              </div>
            </div>
            <hr className="divider" />
            <div className="stack-sm">
              <div className="label muted">Professional Summary</div>
              <p className="small soft" style={{ lineHeight: 1.6 }}>{draft.summary}</p>
              <div className="label muted mt-8">Core Skills</div>
              <div className="row wrap" style={{ gap: 6 }}>{draft.skills.map((s) => <span key={s} className="chip teal sm">{s}</span>)}</div>
              <div className="label muted mt-8">Latest Experience</div>
              {draft.experience.map((e, i) => (
                <div key={`${e.company}-${i}`} className="small soft">
                  <b className="strong" style={{ color: 'var(--text)' }}>{e.role}</b> at {e.company} ({e.period})
                </div>
              ))}
            </div>
            <hr className="divider" />
            <div className="label muted">Editor Tips</div>
            <p className="small muted mt-4">Offline-ready. Your structured resume syncs with the ATS Optimizer and Cover Letter Generator automatically.</p>
            <button className="btn btn-primary btn-block mt-12" onClick={() => navigate('/cover-letter')}><span className="ms sm">edit_document</span> Generate Matching Cover Letter</button>
          </section>

          <section className="card">
            <div className="card-head"><h2>Structured Resume Editor</h2><button className="btn btn-primary btn-sm" onClick={saveDraft}>Save Changes</button></div>
            <div className="form-grid mt-16">
              <label className="full">
                <span className="field-label">Version Name</span>
                <input className="field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </label>
              <label>
                <span className="field-label">Target Role</span>
                <input className="field" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} />
              </label>
              <label>
                <span className="field-label">Education</span>
                <input className="field" value={draft.education} onChange={(e) => setDraft({ ...draft, education: e.target.value })} />
              </label>
              <label className="full">
                <span className="field-label">Professional Summary</span>
                <textarea className="field" value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
              </label>
              <label className="full">
                <span className="field-label">Core Skills (comma separated)</span>
                <input className="field" value={draft.skills.join(', ')} onChange={(e) => setDraft({ ...draft, skills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
              </label>
            </div>
            <hr className="divider" />
            <div className="label muted">Experience</div>
            <div className="stack mt-12">
              {draft.experience.map((exp, i) => (
                <div key={i} className="card tight" style={{ background: 'var(--surface-2)' }}>
                  <div className="form-grid">
                    <label>
                      <span className="field-label">Role</span>
                      <input className="field" value={exp.role} onChange={(e) => {
                        const next = [...draft.experience];
                        next[i] = { ...exp, role: e.target.value };
                        setDraft({ ...draft, experience: next });
                      }} />
                    </label>
                    <label>
                      <span className="field-label">Company</span>
                      <input className="field" value={exp.company} onChange={(e) => {
                        const next = [...draft.experience];
                        next[i] = { ...exp, company: e.target.value };
                        setDraft({ ...draft, experience: next });
                      }} />
                    </label>
                    <label>
                      <span className="field-label">Period</span>
                      <input className="field" value={exp.period} onChange={(e) => {
                        const next = [...draft.experience];
                        next[i] = { ...exp, period: e.target.value };
                        setDraft({ ...draft, experience: next });
                      }} />
                    </label>
                    <label className="full">
                      <span className="field-label">Bullets (one per line)</span>
                      <textarea className="field" value={exp.bullets.join('\n')} onChange={(e) => {
                        const next = [...draft.experience];
                        next[i] = { ...exp, bullets: e.target.value.split('\n').filter((b) => b.trim()) };
                        setDraft({ ...draft, experience: next });
                      }} />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </div>
    <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}
