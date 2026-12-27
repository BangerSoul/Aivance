import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { coverLetter } from '../lib/engine';
import { askRemoteAI, isRemoteConfigured, providerInfo } from '../lib/ai';
import { Brand } from '../components/Logo';
import { copyToClipboard, escapeHtml, openPrintWindow } from '../components/ui';
import type { SavedLetter, Tone } from '../types';

const TONES: Array<{ id: Tone; label: string }> = [
  { id: 'executive', label: 'Executive & Concise' },
  { id: 'technical', label: 'Technical Deep-Dive' },
  { id: 'warm', label: 'Warm & Founder-Direct' },
];

export default function CoverLetter() {
  const { state, activeResume, saveLetter, removeLetter, notify, jobs, jobById, jobsLoading } = useStore();
  const [params] = useSearchParams();
  const paramJobId = params.get('job') ?? undefined;
  const [jobId, setJobId] = useState('');
  const [tone, setTone] = useState<Tone>('executive');
  const [draft, setDraft] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [letterId, setLetterId] = useState<string | undefined>(undefined);

  const job = jobById(jobId) ?? jobById(paramJobId) ?? jobById(state.savedJobIds[0]) ?? jobs[0];

  if (!job) {
    return (
      <div className="card empty">
        <span className="ms">{jobsLoading ? 'sync' : 'work_off'}</span>
        <b>{jobsLoading ? 'Loading live roles…' : 'No live role loaded yet'}</b>
        <span className="small">Cover letters are tailored to a live role. Sync live job sources, then pick a role here.</span>
        <Link to="/jobs" className="btn btn-primary btn-sm mt-8">Open Jobs</Link>
      </div>
    );
  }

  const currentDraft = draft ?? coverLetter(state.profile, job, tone, activeResume);

  const regenerate = (nextJobId: string, nextTone: Tone) => {
    const nextJob = jobById(nextJobId) ?? job;
    setJobId(nextJob.id);
    setTone(nextTone);
    setDraft(coverLetter(state.profile, nextJob, nextTone, activeResume));
    setLetterId(undefined);
    setEditing(false);
  };

  const streamFresh = async () => {
    setGenerating(true);
    let next = coverLetter(state.profile, job, tone, activeResume);
    let note = 'Fresh draft generated with the local engine';
    if (isRemoteConfigured(state.settings)) {
      const remote = await askRemoteAI(
        state.settings,
        'You are an expert career writer. Write a concise, specific cover letter in plain text, no markdown, no placeholders.',
        `Write a ${tone} cover letter for ${state.profile.name} applying to ${job.title} at ${job.company} (${job.city}).\nCandidate: ${state.profile.experienceYears}+ years, skills: ${activeResume.skills.join(', ')}.\nSummary: ${activeResume.summary}\nExperience: ${activeResume.experience.map((e) => `${e.role} at ${e.company}: ${e.bullets.join(' ')}`).join(' | ')}\nRole: ${job.summary}\n${job.description}\nSign with name, email and phone: ${state.profile.email}, ${state.profile.phone}.`,
      );
      if (remote) {
        next = remote;
        note = 'Fresh draft streamed from cloud AI';
      } else {
        note = 'Cloud AI unavailable — used the local engine';
      }
    }
    setDraft(next);
    setEditing(false);
    setLetterId(undefined);
    setGenerating(false);
    notify(note);
  };

  const copyDraft = async () => {
    const ok = await copyToClipboard(currentDraft);
    notify(ok ? 'Copied to clipboard.' : 'Allow clipboard access to copy');
  };

  const saveDraft = () => {
    const id = saveLetter({ id: letterId, jobId: job.id, company: job.company, role: job.title, tone, content: currentDraft });
    setLetterId(id);
    notify('Draft saved locally');
  };

  const download = () => {
    const html = currentDraft.split('\n').map((line) => escapeHtml(line)).join('<br>');
    const ok = openPrintWindow(`Cover Letter — ${job.company}`, `<div style="font-family:Georgia,serif;line-height:1.65">${html}</div>`);
    notify(ok ? 'Print dialog open — choose “Save as PDF”' : 'Allow pop-ups to download the letter');
  };

  const loadLetter = (l: SavedLetter) => {
    const nextJob = jobById(l.jobId) ?? job;
    setJobId(nextJob.id);
    setTone(l.tone);
    setDraft(l.content);
    setLetterId(l.id);
    setEditing(false);
    notify('Saved letter loaded');
  };

  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="stack-lg">
      <div className="row wrap">
        <Link to="/jobs" className="btn btn-outline btn-sm"><span className="ms sm">arrow_back</span> Back to Jobs</Link>
        <Link to={`/jobs/${job.id}`} className="btn btn-ghost btn-sm">View role <span className="ms sm">arrow_forward</span></Link>
        <span className="grow" />
        <span className="chip outline sm">AI engine: {isRemoteConfigured(state.settings) ? providerInfo(state.settings.aiProvider).label : 'Built-in local engine'}</span>
      </div>

      <div className="split">
        <div className="stack">
          <section className="card">
            <div className="row between wrap">
              <span className={`tag ${letterId ? 'emerald' : 'mint'}`}>{letterId ? 'Saved draft' : 'Tailored for AI Draft'}</span>
              <span className="small muted">Auto-saved locally</span>
            </div>
            <h2 className="h2 mt-12">{job.title} • {job.company}</h2>
            <div className="small muted mt-4">{job.city}, {job.country} • {job.salaryLabel} / yr</div>

            <label className="mt-16" style={{ display: 'block' }}>
              <span className="field-label">Target Role</span>
              <select className="field" value={job.id} onChange={(e) => regenerate(e.target.value, tone)}>
                {jobs.map((j) => <option key={j.id} value={j.id}>{j.title} — {j.company}</option>)}
              </select>
            </label>

            <button className="btn btn-primary btn-block mt-12" onClick={streamFresh} disabled={generating}>
              <span className="ms sm">refresh</span> {generating ? 'Generating…' : 'Stream Fresh Draft'}
            </button>

            <div className="mt-16">
              <span className="field-label">Cover Letter &amp; Outreach Tone</span>
              <div className="seg" style={{ width: '100%' }}>
                {TONES.map((t) => (
                  <button key={t.id} className={tone === t.id ? 'active' : ''} onClick={() => regenerate(job.id, t.id)} style={{ flex: 1, justifyContent: 'center' }}>
                    {t.label}
                  </button>
                ))}
              </div>
              <p className="tiny muted mt-8">Applies to streamed cover letters and recruiter outreach drafts.</p>
            </div>

            <div className="notice mt-16">
              <span className="ms sm">description</span>
              <span>Letters use your Profile letterhead and active resume details. Edit them in Profile, Resume or the editor on the right.</span>
            </div>

            <div className="row wrap mt-16">
              <Link to="/profile" className="btn btn-outline btn-sm">Edit Profile</Link>
              <Link to="/resume" className="btn btn-outline btn-sm">Open ATS Optimizer</Link>
            </div>
          </section>

          {state.letters.length ? (
            <section className="card tight">
              <div className="card-head"><span className="h3">Saved Letters</span><span className="chip outline sm">{state.letters.length}</span></div>
              <div className="stack-sm mt-12">
                {state.letters.map((l) => (
                  <div key={l.id} className="row between" style={{ gap: 8 }}>
                    <button className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start', overflow: 'hidden' }} onClick={() => loadLetter(l)}>
                      <span className="ms sm">draft</span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.role} • {l.company}</span>
                    </button>
                    <span className="row" style={{ gap: 4 }}>
                      <span className="tiny muted">{TONES.find((t) => t.id === l.tone)?.label.split(' ')[0]}</span>
                      <button className="icon-btn" aria-label="Delete saved letter" onClick={() => { removeLetter(l.id); if (letterId === l.id) setLetterId(undefined); notify('Saved letter deleted'); }}>
                        <span className="ms sm">delete</span>
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <div className="stack">
          <div className="row between wrap">
            <div className="row" style={{ gap: 6 }}>
              <span className="tag teal"><span className="dot" /> {editing ? 'Editing draft' : 'Live preview'}</span>
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <button className="btn btn-outline btn-sm" onClick={() => setEditing((v) => !v)}><span className="ms sm">edit</span> {editing ? 'Preview' : 'Edit'}</button>
              <button className="btn btn-outline btn-sm" onClick={copyDraft}><span className="ms sm">content_copy</span> Copy</button>
              <button className="btn btn-primary btn-sm" onClick={saveDraft}><span className="ms sm">bookmark_added</span> Save Draft</button>
              <button className="btn btn-outline btn-sm" onClick={download}><span className="ms sm">download</span> PDF</button>
            </div>
          </div>

          <section className="card flush" style={{ padding: 14 }}>
            <div className="letter-paper">
              <div className="lp-head">
                <div>
                  <div className="row" style={{ gap: 8 }}>
                    <span style={{ color: '#111317' }}><Brand sub="" size={22} /></span>
                    <span className="tag" style={{ background: '#111317', color: '#F4F7F6' }}>AI VANCE</span>
                  </div>
                  <div className="lp-name mt-12">{state.profile.name}</div>
                  <div className="lp-meta">{state.profile.targetRole} • {state.profile.location}</div>
                </div>
                <div className="lp-meta" style={{ textAlign: 'end' }}>
                  <div>{today}</div>
                  <div>{job.company}</div>
                </div>
              </div>
              {editing ? (
                <textarea
                  className="field"
                  style={{ minHeight: 430, background: '#fff', color: '#111317', borderColor: 'rgba(17,19,23,0.18)' }}
                  value={currentDraft}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label="Cover letter content"
                />
              ) : (
                <div className="lp-body">{currentDraft}</div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
