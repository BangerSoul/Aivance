import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { COUNTRIES, ROADMAPS, countryByCode } from '../data/seed';
import { matchForJob } from '../lib/engine';
import { daysAgo } from '../lib/liveJobs';
import { dueFollowUpReminders } from '../lib/followUp';
import { copyToClipboard, Ring } from '../components/ui';
import type { Job, Stage } from '../types';

export default function Home() {
  const { state, activeResume: resume, updateSettings, updateApplication, notify, jobs, jobById, jobSources, jobsLoading, jobsError } = useStore();
  const navigate = useNavigate();
  const { profile, settings, pipeline, savedJobIds, roadmapDone } = state;
  const country = countryByCode(settings.countryCode);

  const marketJobs = jobs.filter((j) => j.countryCode === settings.countryCode || j.countryCode === 'WW');
  const featuredJobs = marketJobs.length ? marketJobs : jobs;
  const pipelineJob = jobById(pipeline.find((p) => p.stage !== 'Discovery' && !p.closed)?.jobId);
  const targetJob = pipelineJob
    ?? [...featuredJobs].sort((a, b) => matchForJob(resume, b).score - matchForJob(resume, a).score)[0];
  const activeMatch = targetJob ? matchForJob(resume, targetJob) : null;
  const atsScore = activeMatch?.score ?? 0;
  const careerScore = Math.min(100, Math.round(atsScore * 0.86 + 6));
  const missing = activeMatch?.missing ?? [];
  const nextStep = targetJob && activeMatch
    ? (missing.length
      ? `Next step: Add ${missing[0]} to ${resume?.name?.split(' (')[0] ?? 'your resume'} (+${Math.round(100 / Math.max(1, activeMatch.keywords.length))}% ATS).`
      : `Next step: Your resume covers every keyword for ${targetJob.title}. Tailor a cover letter.`)
    : jobsLoading ? 'Syncing live job sources for your market…' : 'Open Jobs to refresh live job sources for your market.';

  const savedJobs = savedJobIds.map((id) => jobById(id)).filter((j): j is Job => Boolean(j));
  const scoredJobs = savedJobs.length ? savedJobs : featuredJobs.slice(0, 3);
  const avgAts = scoredJobs.length
    ? Math.round(scoredJobs.reduce((sum, j) => sum + matchForJob(resume, j).score, 0) / scoredJobs.length)
    : 0;
  const appliedCount = pipeline.filter((p) => p.stage !== 'Discovery' && !p.closed).length;
  const savedCount = savedJobs.length;

  const reminders = dueFollowUpReminders(pipeline, settings.followUpDays);
  const silent = reminders.map((reminder) => reminder.application);
  const pending = pipeline.filter((p) => p.stage === 'Discovery' && !p.closed);
  const followUps = reminders.length;
  const topCompanies = Array.from(new Set(featuredJobs.map((j) => j.company))).slice(0, 3);
  const track = ROADMAPS[profile.careerField];
  const liveSources = jobSources.filter((s) => s.ok);
  const sourceNames = liveSources.map((s) => s.name).join(', ') || 'live job feeds';

  const confirmPending = (id: string, company: string) => {
    updateApplication(id, { stage: 'Applied' as Stage, nextStep: 'Wait for recruiter reply' });
    notify(`${company} moved to Applied`);
  };

  const draftFollowUp = async (company: string, role: string) => {
    const text = `Hi,\n\nI applied for the ${role} role at ${company} and wanted to follow up on my application. I remain very interested and would be glad to share any additional details.\n\nBest regards,\n${profile.name}\n${profile.email}`;
    const ok = await copyToClipboard(text);
    notify(ok ? 'Follow-up copied to clipboard' : 'Follow-up ready — allow clipboard access to copy');
  };

  const kFinishedCount = track.milestones.filter((m) => roadmapDone.includes(m.id)).length;
  const activityTotal = appliedCount + savedCount + roadmapDone.length + state.interviewLog.length;
  const donutC = 2 * Math.PI * 35;
  const donutSegments = [
    { key: 'career', value: Math.max(0, careerScore), color: 'var(--emerald)' },
    { key: 'ats', value: Math.max(0, atsScore), color: 'var(--peri)' },
    { key: 'applied', value: Math.max(0, appliedCount), color: 'var(--donut-mint)' },
    { key: 'saved', value: Math.max(0, savedCount), color: 'var(--warning)' },
  ];
  const donutTotal = donutSegments.reduce((sum, s) => sum + s.value, 0);
  let donutOffset = 0;

  return (
    <div className="stack-lg">
      <div className="home-top">
        <section className="card c-teal hero">
          <div className="hero-main">
            <div className="grow">
              <span className="tag mint">CAREER SCORE</span>
              <h2>{profile.targetRole || 'Career'} Readiness</h2>
              <p>{profile.skills.slice(0, 2).join(' & ') || 'Your skills'} base. One targeted ATS tweak unlocks higher-tier matches across {country.name} &amp; Remote.</p>
            </div>
            <Ring value={careerScore} size={104} />
          </div>
          <div className="hero-foot">
            <div className="next">
              <span className="ms">tips_and_updates</span>
              <span>{nextStep}</span>
            </div>
            <button className="btn btn-teal btn-sm" onClick={() => navigate(targetJob ? '/resume' : '/jobs')}>{targetJob ? 'Optimize' : 'Open Jobs'}</button>
          </div>
        </section>

        <div className="stack" style={{ gap: 14 }}>
          <div className="grid g3 keep" style={{ gap: 12 }}>
            <div className="c-mint stat-card">
              <span className="label">ATS AVG</span>
              <span className="metric">{avgAts}%</span>
            </div>
            <div className="c-peri stat-card">
              <span className="label">APPLIED</span>
              <span className="metric">{appliedCount}</span>
            </div>
            <div className="c-emerald stat-card">
              <span className="label">SAVED</span>
              <span className="metric">{savedCount}</span>
            </div>
          </div>

          <div className="card tight">
            <div className="row between">
              <span className="h3">Career Breakdown</span>
              <span className="tag teal">THIS WEEK</span>
            </div>
            <div className="row mt-12" style={{ gap: 16 }}>
              <div
                className="donut-wrap"
                role="img"
                aria-label={`Activity breakdown: ${activityTotal} total. Career Score ${careerScore}, ATS Score ${atsScore}, Applied ${appliedCount}, Saved ${savedCount}.`}
              >
                <svg className="donut-svg" viewBox="0 0 86 86" aria-hidden="true">
                  <circle cx="43" cy="43" r="35" fill="none" stroke="var(--bar-track)" strokeWidth="9" />
                  {donutTotal > 0 ? donutSegments.map((seg) => {
                    const len = (seg.value / donutTotal) * donutC;
                    const dashOffset = -donutOffset;
                    donutOffset += len;
                    if (seg.value <= 0) return null;
                    return (
                      <circle
                        key={seg.key}
                        cx="43"
                        cy="43"
                        r="35"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="9"
                        strokeDasharray={`${len} ${donutC}`}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  }) : null}
                </svg>
                <div className="donut-center">
                  <b>{activityTotal}</b>
                  <small>Activity</small>
                </div>
              </div>
              <div className="grow">
                <div className="signal-row"><span className="dot" /> Career Score <span className="mono">{careerScore}</span></div>
                <div className="signal-row"><span className="dot peri" /> ATS Score <span className="mono">{atsScore}</span></div>
                <div className="signal-row"><span className="dot" style={{ background: 'var(--donut-mint)' }} /> Applied <span className="mono">{appliedCount}</span></div>
                <div className="signal-row"><span className="dot warn" /> Saved Jobs <span className="mono">{savedCount}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="card tight">
        <div className="card-head">
          <h2><span className="ms accent-emerald">public</span> Market &amp; Salary Defaults</h2>
          <div className="row">
            <select
              className="field sm"
              aria-label="Market"
              value={settings.countryCode}
              onChange={(e) => updateSettings({ countryCode: e.target.value })}
            >
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
            <Link to="/jobs" className="link small" style={{ whiteSpace: 'nowrap' }}>View roles →</Link>
          </div>
        </div>
        <div className="compartments">
          <div>
            <div className="label muted">Target Comp Band</div>
            <div className="display accent-emerald" style={{ fontSize: 26, marginTop: 4 }}>{country.band}</div>
            <div className="tiny muted mono" style={{ marginTop: 4 }}>{country.currency} • Annual</div>
          </div>
          <div>
            <div className="label muted">Active Hubs</div>
            <div className="strong mt-4">{country.hub.replace(' / ', ' • ')}</div>
            <div className="small mono" style={{ color: 'var(--peri)', marginTop: 4 }}>Hybrid / Remote</div>
          </div>
          <div>
            <div className="label muted">Top Hiring Matches</div>
            <div className="row wrap mt-8" style={{ gap: 6 }}>
              {topCompanies.map((c) => <span key={c} className="chip teal sm">{c}</span>)}
              {topCompanies.length === 0 ? <span className="tiny muted">No live roles synced yet</span> : null}
            </div>
          </div>
        </div>
      </section>

      <section className="card flush">
        <div className="card-head" style={{ padding: '18px 20px 0' }}>
          <h2><span className="ms accent-emerald">radar</span> Live Job Feeds &amp; Follow-Ups</h2>
          <div className="row wrap">
            <span className="tag teal"><span className="dot" /> {liveSources.length} sources • Refresh {settings.portalSync === 'Manual' ? 'Manual' : settings.portalSync === 'Daily' ? 'Daily' : `Every ${settings.portalSync}`}</span>
            <Link to="/settings" className="link small" style={{ whiteSpace: 'nowrap' }}>Sync Settings</Link>
          </div>
        </div>
        <div className="compartments" style={{ marginInline: 20 }}>
          <div>
            <div className="row between"><span className="label muted">Live Roles Synced</span><span className="tag teal">Live Feed</span></div>
            <div className="display accent-emerald" style={{ fontSize: 26, marginTop: 6 }}>{jobs.length}</div>
          </div>
          <div>
            <div className="row between"><span className="label muted">Pending Applies</span><span className="tag peri">Needs Confirm</span></div>
            <div className="display" style={{ fontSize: 26, marginTop: 6, color: 'var(--peri)' }}>{pending.length}</div>
          </div>
          <div>
            <div className="row between"><span className="label muted">Follow-Up Nudges</span><span className="chip warn sm">{settings.followUpDays}d+ Closed</span></div>
            <div className="display" style={{ fontSize: 26, marginTop: 6, color: 'var(--warning)' }}>{followUps}</div>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          {silent.map((p) => {
            const job = jobById(p.jobId);
            return (
              <div className="timeline-row" key={p.id}>
                <span className="timeline-icon warn"><span className="ms">notification_important</span></span>
                <div className="grow">
                  <div className="title">{p.company} • {p.role}</div>
                  <div className="sub">No reply after {settings.followUpDays}d • Req #{job?.reqId ?? 'NA'} • {p.comp}</div>
                </div>
                <button className="chip btn-like warn sm" onClick={() => draftFollowUp(p.company, p.role)}>
                  Draft Follow-Up <span className="ms sm">arrow_forward</span>
                </button>
              </div>
            );
          })}
          {pending.map((p) => (
            <div className="timeline-row" key={p.id}>
              <span className="timeline-icon peri"><span className="ms">pending_actions</span></span>
              <div className="grow">
                <div className="title">Pending Apply: {p.company} • {p.role}</div>
                <div className="sub">{p.nextStep ?? 'Confirm submission to move to Applied'}</div>
              </div>
              <button className="chip btn-like peri sm" onClick={() => confirmPending(p.id, p.company)}>
                Confirm Apply <span className="ms sm">arrow_forward</span>
              </button>
            </div>
          ))}
          <div className="timeline-row">
            <span className="timeline-icon teal"><span className="ms">sync</span></span>
            <div className="grow">
              <div className="title">Live Job Sources</div>
              <div className="sub">
                {jobsError
                  ? jobsError
                  : `${jobs.length} live roles from ${sourceNames} • ${country.name} market: ${marketJobs.length} role${marketJobs.length === 1 ? '' : 's'} (${country.band})`}
              </div>
            </div>
            <Link to="/jobs" className="chip emerald sm">Browse</Link>
          </div>
        </div>
      </section>

      <div className="home-bottom">
        <section className="stack">
          <h2 className="h2">Quick Actions</h2>
          <div className="grid g2 keep" style={{ gap: 12 }}>
            <Link to="/resume" className="c-peri quick-tile clickable">
              <div className="top"><span className="label">ATS CHECK</span><span className="ms sm">fact_check</span></div>
              <div><div className="name">Resume Optimizer</div><div className="sub">Check ATS match</div></div>
            </Link>
            <Link to="/jobs" className="c-mint quick-tile clickable">
              <div className="top"><span className="label">{jobs.length} LIVE</span><span className="ms sm">search</span></div>
              <div><div className="name">Job Search</div><div className="sub">{profile.targetRole.split(' ').slice(-1)[0]} roles</div></div>
            </Link>
            <Link to="/roadmap" className="c-teal quick-tile clickable">
              <div className="top"><span className="label">{kFinishedCount} / {track.milestones.length} DONE</span><span className="ms sm">route</span></div>
              <div><div className="name">Career Roadmap</div><div className="sub">{profile.targetRole.split(' ')[0]} milestone path</div></div>
            </Link>
            <Link to="/interview" className="c-emerald quick-tile clickable">
              <div className="top"><span className="label">PRACTICE</span><span className="ms sm">record_voice_over</span></div>
              <div><div className="name">Interview Coach</div><div className="sub">Voice &amp; text prep</div></div>
            </Link>
          </div>
          <Link to="/pipeline" className="card tight clickable row between" style={{ borderRadius: 16 }}>
            <span className="row"><span className="ms accent-emerald">view_kanban</span> <b>Open Applications</b></span>
            <span className="chip teal sm">{pipeline.filter((p) => !p.closed).length} active</span>
          </Link>
        </section>

        <section className="card flush">
          <div className="card-head" style={{ padding: '18px 20px 12px' }}>
            <h2>Resume Where You Left Off</h2>
            <span className="small muted">Recent</span>
          </div>
          {targetJob ? (
            <Link className="timeline-row clickable" to={`/jobs/${targetJob.id}`}>
              <span className="timeline-icon teal"><span className="ms">work</span></span>
              <div className="grow">
                <div className="title break">{targetJob.title} • {targetJob.company}</div>
                <div className="sub">{atsScore}% ATS match • {daysAgo(targetJob.postedAt)}d ago • {targetJob.source}</div>
              </div>
              <span className="tag mint">Resume</span>
            </Link>
          ) : (
            <Link className="timeline-row clickable" to="/jobs">
              <span className="timeline-icon teal"><span className="ms">work</span></span>
              <div className="grow">
                <div className="title">Live roles not loaded yet</div>
                <div className="sub">{jobsLoading ? 'Syncing job sources…' : 'Open Jobs to refresh live roles'}</div>
              </div>
              <span className="tag mint">Jobs</span>
            </Link>
          )}
          <Link className="timeline-row clickable" to="/cover-letter">
            <span className="timeline-icon peri"><span className="ms">edit_document</span></span>
            <div className="grow">
              <div className="title">Cover letter draft ready</div>
              <div className="sub">{targetJob ? `${targetJob.company} • Needs final review` : 'Pick a live role to tailor a draft'}</div>
            </div>
            <span className="tag peri">Review</span>
          </Link>
          <Link className="timeline-row clickable" to="/interview">
            <span className="timeline-icon emerald"><span className="ms">record_voice_over</span></span>
            <div className="grow">
              <div className="title">Interview prep: {pipeline.find((p) => p.stage === 'Interview')?.company ?? targetJob?.company ?? 'Interview Coach'}</div>
              <div className="sub">Due tomorrow • {state.interviewLog.length ? `${state.interviewLog.length} mocks logged` : '2 prompts left'}</div>
            </div>
            <span className="tag emerald">Practice</span>
          </Link>
        </section>
      </div>


    </div>
  );
}
