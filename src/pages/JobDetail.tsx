import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { companyFromJobs, daysAgo } from '../lib/liveJobs';
import { matchForJob, coverLetter, jobText, optimizeSummary } from '../lib/engine';
import { askManagedAI } from '../lib/ai';
import { Modal, copyToClipboard, openExternal, printResume } from '../components/ui';
import type { PipelineApplication } from '../types';

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, activeResume, toggleSaved, addApplication, updateApplication, notify, jobs, jobById, jobsLoading, addResume, setActiveResume, canUseManagedAI, consumeManagedAI } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [tailoring, setTailoring] = useState(false);

  const tailorResume = async () => {
    if (!job) return;
    setTailoring(true);
    const jd = jobText(job);
    const match = matchForJob(activeResume, job);
    let summary = optimizeSummary(activeResume, jd, state.profile.experienceYears, job.title);
    const appKey = `${job.id}::tailor`;
    if (canUseManagedAI(appKey)) {
      const managed = await askManagedAI(
        'resume_summary',
        'You are an ATS resume writer. Return only a 2-sentence professional summary, no markdown.',
        `Rewrite this resume summary for the role "${job.title}" at ${job.company}.\nCurrent summary: ${activeResume.summary}\nJob description: ${jd}\nInclude missing keywords: ${match.missing.join(', ') || 'none'}.\nCandidate: ${state.profile.experienceYears}+ years, skills: ${activeResume.skills.join(', ')}.`,
        appKey,
      );
      if (managed.text) {
        summary = managed.text;
        consumeManagedAI(appKey);
      }
    }
    const newId = addResume({
      name: `${job.company.split(' ')[0]} — Tailored`,
      role: job.title,
      summary,
      skills: Array.from(new Set([...activeResume.skills, ...match.missing])),
      experience: activeResume.experience.map((e) => ({ ...e, bullets: [...e.bullets] })),
      education: activeResume.education,
    });
    setActiveResume(newId);
    setTailoring(false);
    notify(`Tailored resume created for ${job.title}`);
    navigate('/resume');
  };

  const job = jobById(id);
  const company = job ? companyFromJobs(jobs, job.companyId) : undefined;
  if (!job || !company) {
    return (
      <div className="card empty">
        <span className="ms">{jobsLoading ? 'sync' : 'work_off'}</span>
        <b>{jobsLoading ? 'Loading role…' : 'This role is no longer available'}</b>
        <span className="small">{jobsLoading ? 'Fetching live job details.' : 'Live roles change often. Refresh job sources to see current openings.'}</span>
        <Link to="/jobs" className="btn btn-primary btn-sm mt-8">Back to Jobs</Link>
      </div>
    );
  }
  const match = matchForJob(activeResume, job);
  const saved = state.savedJobIds.includes(job.id);
  const existing = state.pipeline.find((p) => p.jobId === job.id);
  const letter = coverLetter(state.profile, job, 'executive', activeResume);
  const reqId = job.reqId;

  const upsert = (stage: PipelineApplication['stage'], nextStep: string) => {
    if (existing) updateApplication(existing.id, { stage, nextStep });
    else addApplication({
      jobId: job.id, company: job.company, role: job.title, location: `${job.city}, ${job.country}`, comp: job.salaryLabel,
      stage, source: job.source, resumeName: activeResume.name, nextStep,
    });
  };

  const openPortal = () => {
    openExternal(job.applyUrl);
  };

  const confirmApplied = () => {
    openPortal();
    upsert('Applied', 'Submitted — await recruiter reply');
    setModalOpen(false);
    notify(`Application at ${job.company} confirmed & logged`);
  };
  const keepPending = () => {
    upsert('Discovery', `Redirected to ${job.source} • Confirm submission to move to Applied`);
    setModalOpen(false);
    notify('Application kept pending in Discovery');
  };
  const saveDiscovery = () => {
    upsert('Discovery', 'Saved — apply when ready');
    if (!saved) toggleSaved(job.id);
    setModalOpen(false);
    notify('Saved in Discovery');
  };

  const copy = async (text: string, label: string) => {
    const ok = await copyToClipboard(text);
    notify(ok ? `${label} copied to clipboard` : 'Copy failed — select and copy manually');
  };

  const downloadResume = () => {
    const ok = printResume(activeResume, state.profile);
    notify(ok ? 'Print dialog open — choose “Save as PDF”' : 'Allow pop-ups to download the PDF');
  };

  return (
    <div className="stack">
      <div className="row between wrap">
        <button className="btn btn-outline btn-sm" onClick={() => navigate(-1)}><span className="ms sm">arrow_back</span> Back</button>
        <div className="row wrap">
          <span className="chip outline sm">{job.sourceType} • {job.source} <span className="ms sm" style={{ color: 'var(--emerald)' }}>verified</span></span>
          <span className="tiny muted mono">ID #{reqId}</span>
          <button className={`chip btn-like sm ${saved ? 'emerald' : 'outline'}`} onClick={() => toggleSaved(job.id)}>
            <span className={`ms sm ${saved ? 'fill' : ''}`}>bookmark</span> {saved ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <section className="card">
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="chip emerald sm">{match.score}% ATS</span>
              <span className="tag emerald"><span className="dot" style={{ background: 'var(--on-emerald)' }} /> Live</span>
              <span className="tag ghost">{job.source} • {daysAgo(job.postedAt)}d ago</span>
              {existing ? <span className="tag mint">In pipeline: {existing.stage}</span> : null}
            </div>
            <h1 className="h1 mt-12">{job.title}</h1>
            <div className="row wrap mt-8">
              <span className="strong">{job.company}</span>
              <span className="muted">•</span>
              <span className="muted">{job.city}, {job.country}</span>
              <span className="chip sm">{job.workplace}</span>
              <span className="chip peri sm">{job.type}</span>
              <span className="chip teal sm">{job.salaryLabel}</span>
            </div>
            {existing?.stage === 'Applied' ? (
              <div className="notice mt-12"><span className="ms sm">check_circle</span><span>Confirmed &amp; logged to Universal Pipeline ({existing.stage}). <Link to="/pipeline" className="link">View Pipeline</Link></span></div>
            ) : null}
            <hr className="divider" />
            <h3 className="h3">About the Role</h3>
            <p className="soft mt-8" style={{ lineHeight: 1.65, whiteSpace: 'pre-line' }}>{job.description || job.summary}</p>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Take Action</h2>
              <span className="tag teal"><span className="dot" /> {existing?.stage === 'Applied' ? 'Applied' : 'Pending Apply'}</span>
            </div>
            <p className="muted small mt-8">Confirm after you submit on the employer portal. AiVance logs the application to your pipeline automatically.</p>
            <div className="row wrap mt-12">
              <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <span className="ms sm">hourglass_top</span> {existing?.stage === 'Applied' ? 'Update Application' : 'Confirm Apply'}
              </button>
              <button className="btn btn-outline" onClick={openPortal}>
                Open on {job.source} <span className="ms sm">open_in_new</span>
              </button>
            </div>
            <div className="tiny muted mt-8">Opens the original posting on {job.source} in a new tab • Apply Kit stays ready below.</div>
          </section>
        </div>

        <div className="stack">
          <section className="card c-teal">
            <div className="row between">
              <span className="tag mint">ATS MATCH</span>
              <span className="mono small" style={{ color: 'var(--on-teal)' }}>ID #{reqId}</span>
            </div>
            <div className="row between" style={{ marginTop: 10, alignItems: 'flex-end' }}>
              <div>
                <div className="h2">Resume fit score</div>
                <div className="small" style={{ color: 'rgba(255,255,255,0.78)' }}>{match.matched.length} of {match.keywords.length} keywords matched</div>
              </div>
              <div className="display" style={{ fontSize: 48, lineHeight: 1 }}>{match.score}%</div>
            </div>
            <div className="compartment">
              <div className="label">Matched</div>
              <div className="row wrap mt-8" style={{ gap: 6 }}>
                {match.matched.map((k) => <span key={k} className="chip emerald sm">{k}</span>)}
                {match.matched.length === 0 ? <span className="small">No keywords matched yet.</span> : null}
              </div>
              {match.missing.length ? (
                <>
                  <div className="label mt-12">Missing</div>
                  <div className="row wrap mt-8" style={{ gap: 6 }}>
                    {match.missing.map((k) => <span key={k} className="chip outline sm">+ {k}</span>)}
                  </div>
                </>
              ) : null}
            </div>
            <button className="btn btn-mint btn-block mt-16" onClick={() => navigate('/resume')}>
              <span className="ms sm">fact_check</span> Check ATS Match
            </button>
          </section>

          <section className="card">
            <div className="card-head"><h3>Apply Kit</h3><span className="tag teal">Ready to Paste</span></div>
            <div className="mt-12">
              <div className="kit-row">
                <span className="timeline-icon teal"><span className="ms sm">description</span></span>
                <div className="grow">
                  <div className="small strong">Tailored Resume</div>
                  <div className="tiny muted break">{activeResume.name}</div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={downloadResume}><span className="ms sm">download</span> PDF</button>
              </div>
              <div className="kit-row">
                <span className="timeline-icon peri"><span className="ms sm">edit_document</span></span>
                <div className="grow">
                  <div className="small strong">Tailored Cover Letter</div>
                  <div className="tiny muted">Executive &amp; Concise draft ready</div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => copy(letter, 'Cover letter')}>Copy</button>
                <button className="btn btn-outline btn-sm" onClick={() => navigate(`/cover-letter?job=${job.id}`)}>Edit</button>
              </div>
              <div className="kit-row">
                <span className="timeline-icon emerald"><span className="ms sm">payments</span></span>
                <div className="grow">
                  <div className="small strong">Expected CTC</div>
                  <div className="tiny muted">{job.salaryLabel} ({job.country})</div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => copy(`${job.salaryLabel === 'Salary not listed' ? 'Market-aligned' : job.salaryLabel} expected · ${state.profile.noticePeriod || '30 days'} notice · ${job.city}`, 'Screening answer')}>Copy</button>
              </div>
              <div className="kit-row">
                <span className="timeline-icon teal"><span className="ms sm">tips_and_updates</span></span>
                <div className="grow">
                  <div className="small strong">Why this role?</div>
                  <div className="tiny muted">{state.profile.experienceYears}+ yrs Android matching {job.company}</div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => copy(`I bring ${state.profile.experienceYears}+ years of Android experience with ${match.matched.slice(0, 3).join(', ') || 'Kotlin and Compose'}, directly relevant to ${job.title} at ${job.company}.`, 'Answer')}>Copy</button>
              </div>
            </div>
            <hr className="divider" />
            <div className="row wrap">
              <button className="btn btn-primary btn-sm" onClick={() => void tailorResume()} disabled={tailoring}><span className="ms sm">auto_fix_high</span> {tailoring ? 'Tailoring…' : 'Tailor resume'}</button>
              <button className="btn btn-teal btn-sm" onClick={() => navigate('/resume')}><span className="ms sm">fact_check</span> Check ATS Match</button>
              <button className="btn btn-primary btn-sm" onClick={() => navigate(`/cover-letter?job=${job.id}`)}><span className="ms sm">edit_document</span> Generate Cover Letter</button>
              <button className="btn btn-outline btn-sm" onClick={() => navigate(`/company/${company.id}`)}><span className="ms sm">group</span> Company &amp; Outreach</button>
            </div>
          </section>

          <section className="card clickable" onClick={() => navigate(`/company/${company.id}`)}>
            <div className="card-head"><h3>Company Snapshot</h3><span className="ms sm muted">arrow_forward</span></div>
            <div className="row mt-12">
              <div className="logo-badge">{company.name.slice(0, 2).toUpperCase()}</div>
              <div>
                <div className="strong">{company.name}</div>
                <div className="small muted">{company.hq}</div>
              </div>
            </div>
            <div className="small soft mt-12" style={{ lineHeight: 1.6 }}>{company.about}</div>
          </section>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Submission Capture"
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setModalOpen(false)}>Close</button>
            <span className="tiny muted">Share target &amp; extension: {state.settings.extensionCapture ? 'On' : 'Off'}</span>
          </>
        }
      >
        <p className="muted small">Did you submit your application at {job.company}?</p>
        <div className="row wrap mt-8">
          <span className="chip teal sm">{activeResume.name.split(' (')[0]}</span>
          <span className="chip peri sm">CL_{job.company.split(' ')[0]}</span>
          <span className="chip outline sm">ID #{reqId}</span>
        </div>
        <div className="notice mt-12">
          <span className="ms sm">extension</span>
          <span>Already submitted? Share this job to AiVance on Android or use the browser extension. It saves the role to Pipeline as Applied.</span>
        </div>
        <div className="stack-sm mt-16">
          <button className="btn btn-primary btn-block" onClick={confirmApplied}><span className="ms sm">check_circle</span> Yes — Confirm Applied</button>
          <button className="btn btn-outline btn-block" onClick={keepPending}><span className="ms sm">hourglass_top</span> Still Applying (Keep Pending)</button>
          <button className="btn btn-ghost btn-block" onClick={saveDiscovery}><span className="ms sm">bookmark</span> Not Yet — Save in Discovery</button>
        </div>
      </Modal>
    </div>
  );
}
