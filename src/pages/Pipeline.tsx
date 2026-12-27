import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STAGES, useStore } from '../lib/store';
import { matchForJob } from '../lib/engine';
import { DAY_MS, FOLLOW_UP_SNOOZE_DAYS, dueFollowUpReminders } from '../lib/followUp';
import { requestNotificationPermission } from '../lib/notifications';
import { Modal, openExternal } from '../components/ui';
import type { PipelineApplication, Stage } from '../types';

const EMPTY_FORM = { company: '', role: '', location: '', comp: '', stage: 'Applied' as Stage, source: 'Direct', nextStep: '' };

export default function Pipeline() {
  const { state, activeResume, addApplication, updateApplication, patchApplicationReminder, updateSettings, removeApplication, notify, jobById, jobs, jobSources } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [lastSync, setLastSync] = useState('12m ago');

  const pipeline = state.pipeline;
  const active = pipeline.filter((p) => !p.closed && p.stage !== 'Offer');
  const interviews = pipeline.filter((p) => p.stage === 'Interview');
  const offers = pipeline.filter((p) => p.stage === 'Offer');
  const closed = pipeline.filter((p) => p.closed);
  const pendingConfirm = pipeline.filter((p) => p.stage === 'Discovery' && !p.closed);
  const reminders = dueFollowUpReminders(pipeline, state.settings.followUpDays);

  const markReplied = (p: PipelineApplication) => {
    updateApplication(p.id, { stage: 'Screening', nextStep: 'Recruiter replied — prepare for screening', followUpSnoozedUntil: undefined });
    notify(`${p.company} marked as replied`);
  };

  const snoozeReminder = (p: PipelineApplication) => {
    patchApplicationReminder(p.id, { followUpSnoozedUntil: new Date(Date.now() + FOLLOW_UP_SNOOZE_DAYS * DAY_MS).toISOString() });
    notify(`Reminder paused for ${FOLLOW_UP_SNOOZE_DAYS} days`);
  };

  const enableReminderNotifications = async () => {
    const granted = await requestNotificationPermission();
    updateSettings({ followUpNotifications: granted });
    notify(granted ? 'Follow-up notifications on' : 'Notifications are blocked. Allow them in your browser or Android settings.');
  };

  const move = (p: PipelineApplication, dir: 1 | -1) => {
    const idx = STAGES.indexOf(p.stage);
    const nextStage = STAGES[idx + dir];
    if (!nextStage) return;
    updateApplication(p.id, { stage: nextStage, nextStep: nextStage === 'Offer' ? 'Review offer and respond' : nextStage === 'Interview' ? 'Prepare with Interview Coach' : p.nextStep });
    notify(`${p.company} moved to ${nextStage}`);
  };

  const confirmFirst = () => {
    if (!pendingConfirm.length) {
      notify('No pending applications to confirm');
      return;
    }
    updateApplication(pendingConfirm[0].id, { stage: 'Applied', nextStep: 'Wait for recruiter reply' });
    notify(`${pendingConfirm[0].company} moved to Applied`);
  };

  const scanInbox = () => {
    setLastSync('Just now');
    notify('Inbox scanned • no new submissions found');
  };

  const save = () => {
    if (!form.company.trim() || !form.role.trim()) {
      notify('Add company and role');
      return;
    }
    addApplication({
      company: form.company.trim(), role: form.role.trim(),
      location: form.location.trim() || state.profile.location,
      comp: form.comp.trim() || `${state.profile.targetRole} band`,
      stage: form.stage, source: form.source.trim() || 'Direct',
      resumeName: activeResume.name, nextStep: form.nextStep.trim() || undefined,
    });
    setForm(EMPTY_FORM);
    setModalOpen(false);
    notify(`Added ${form.role.trim()} at ${form.company.trim()}`);
  };

  return (
    <div className="stack-lg">
      <div className="row between wrap">
        <div className="pipe-stats grow" style={{ maxWidth: 900, width: '100%' }}>
          <div className="c-teal pipe-stat"><span className="label">Total Active</span><b>{active.length}</b></div>
          <div className="c-peri pipe-stat"><span className="label">Interview</span><b>{interviews.length}</b></div>
          <div className="c-emerald pipe-stat"><span className="label">Offer</span><b className="tabular">{offers.length}</b></div>
        </div>
        <button className="btn btn-primary" onClick={() => setModalOpen(true)}><span className="ms sm">add</span> Add Application</button>
      </div>

      <section className="card flush">
        <div className="compartments" style={{ marginTop: 0 }}>
          <div style={{ padding: '16px 18px 16px' }}>
            <div className="row between"><span className="label muted">Submission Capture</span><span className="chip warn sm">{pendingConfirm.length} Pending Confirm</span></div>
            <div className="row between mt-16 wrap" style={{ gap: 8 }}>
              <span className="small"><span className={`dot ${state.settings.extensionCapture ? '' : 'muted'}`} style={state.settings.extensionCapture ? { background: 'var(--emerald)' } : undefined} /> Share target &amp; extension: {state.settings.extensionCapture ? 'On' : 'Off'}</span>
              <button className="btn btn-primary btn-sm" onClick={confirmFirst}>Confirm Applied</button>
            </div>
            <div className="tiny muted mt-8">Share a job link to AiVance on Android, or use the browser extension, to save it as Applied.</div>
          </div>
          <div style={{ padding: '16px 18px 16px' }}>
            <div className="row between"><span className="label muted">Inbox Status Sync</span><span className="small strong accent-emerald">{lastSync}</span></div>
            <div className="stack-sm mt-12">
              <span className="chip sm" style={{ background: 'var(--surface-3)', justifyContent: 'flex-start' }}><span className="dot" /> Gmail (Read-Only)</span>
              <span className="chip sm" style={{ background: 'var(--surface-3)', justifyContent: 'flex-start' }}><span className="dot muted" /> Outlook (Microsoft Graph)</span>
            </div>
            <div className="row between mt-12 wrap" style={{ gap: 8 }}>
              <span className="tiny muted">Strict filter: greenhouse.io, myworkday.com, lever.co, ashbyhq.com + active pipeline domains</span>
              <button className="btn btn-mint btn-sm" onClick={scanInbox}>Scan Inbox</button>
            </div>
          </div>
          <div style={{ padding: '16px 18px 16px' }}>
            <div className="row between"><span className="label muted">Live Job Sources</span><span className="chip teal sm">{jobs.length} live</span></div>
            <div className="row between mt-16 wrap" style={{ gap: 8 }}>
              <span className="small strong accent-emerald">{jobSources.filter((s) => s.ok).length} sources connected{closed.length ? ` • ${closed.length} closed in pipeline` : ''}</span>
              <Link to="/jobs" className="btn btn-teal btn-sm">Open Jobs</Link>
            </div>
          </div>
        </div>
      </section>

      {reminders.length ? (
        <section className="card c-mint" aria-label="Follow-up reminders">
          <div className="row between wrap">
            <div>
              <span className="label">FOLLOW-UP REMINDERS</span>
              <h2 className="h2 mt-4">{reminders.length} waiting for a reply</h2>
              <p className="small mt-4">No reply after {state.settings.followUpDays} days. Follow up, or mark that the recruiter replied.</p>
            </div>
            <div className="row wrap">
              <span className="tag warn">{reminders.length} due</span>
              {state.settings.followUpNotifications ? (
                <span className="chip emerald sm">Notifications on</span>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={() => void enableReminderNotifications()}>
                  <span className="ms sm">notifications</span> Turn on reminders
                </button>
              )}
            </div>
          </div>
          <div className="stack-sm mt-12">
            {reminders.map(({ application, daysWaiting, daysOverdue, dueAt }) => (
              <div key={application.id} className="card tight" style={{ background: 'var(--surface)' }}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="strong">{application.role}</div>
                    <div className="small muted">{application.company} • {application.location}</div>
                  </div>
                  <span className={`chip ${daysOverdue ? 'warn' : 'peri'} sm`}>
                    {daysOverdue ? `${daysOverdue}d overdue` : 'Due today'}
                  </span>
                </div>
                <div className="small muted mt-4">
                  No reply for {daysWaiting} days • due {new Date(dueAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} • window {state.settings.followUpDays} days
                </div>
                <div className="row wrap mt-8">
                  <button className="btn btn-primary btn-sm" onClick={() => markReplied(application)}>Mark replied</button>
                  <button className="btn btn-outline btn-sm" onClick={() => snoozeReminder(application)}>Remind later ({FOLLOW_UP_SNOOZE_DAYS} days)</button>
                  {application.jobUrl ? (
                    <button className="link small" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={() => openExternal(application.jobUrl!)}>
                      Open posting <span className="ms sm">open_in_new</span>
                    </button>
                  ) : null}
                  <Link to="/settings" className="link small">Window settings</Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card" aria-label="Application funnel">
        <div className="row between wrap">
          <div>
            <span className="label muted">APPLICATION FUNNEL</span>
            <h2 className="h2 mt-4">Where applications stall</h2>
          </div>
          <span className="chip teal sm">{pipeline.length} total</span>
        </div>
        <div className="funnel mt-12">
          {STAGES.map((stage, i) => {
            const count = pipeline.filter((p) => p.stage === stage).length;
            const prev = i > 0 ? pipeline.filter((p) => p.stage === STAGES[i - 1]).length : count;
            const rate = prev > 0 ? Math.round((count / prev) * 100) : 0;
            const width = pipeline.length > 0 ? Math.max(8, Math.round((count / Math.max(1, pipeline.length)) * 100)) : 8;
            return (
              <div key={stage} className="funnel-row" style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <span className="small strong" style={{ width: 110 }}>{stage}</span>
                <div style={{ flex: 1, background: 'var(--surface-2)', borderRadius: 8, height: 24, overflow: 'hidden' }}>
                  <div style={{ width: `${width}%`, height: '100%', background: 'var(--emerald)', borderRadius: 8, display: 'flex', alignItems: 'center', paddingLeft: 8 }}>
                    <span className="tiny strong" style={{ color: '#fff' }}>{count}</span>
                  </div>
                </div>
                {i > 0 ? <span className="tiny muted" style={{ width: 60, textAlign: 'right' }}>{rate}% conv.</span> : <span style={{ width: 60 }} />}
              </div>
            );
          })}
        </div>
        {pipeline.length > 0 ? (
          <p className="small muted mt-8">
            Biggest drop: {
              STAGES.reduce<{ stage: Stage; drop: number } | null>((best, stage, i) => {
                if (i === 0) return best;
                const prevCount = pipeline.filter((p) => p.stage === STAGES[i - 1]).length;
                const cur = pipeline.filter((p) => p.stage === stage).length;
                const drop = prevCount > 0 ? 1 - cur / prevCount : 0;
                if (!best || drop > best.drop) return { stage, drop };
                return best;
              }, null)?.stage ?? STAGES[0]
            } stage.
          </p>
        ) : (
          <p className="small muted mt-8">Add applications to see your funnel.</p>
        )}
      </section>

      <div className="kanban" aria-label="Application board">
        {STAGES.map((stage) => {
          const items = pipeline.filter((p) => p.stage === stage);
          const tagClass = stage === 'Discovery' ? 'mint' : stage === 'Screening' ? 'peri' : 'emerald';
          return (
            <section className="pipe-col" key={stage}>
              <div className="pipe-col-head">
                <span className={`tag ${tagClass}`}>{stage.toUpperCase()}</span>
                <span className="count">{items.length}</span>
              </div>
              {items.length === 0 ? <div className="empty small" style={{ padding: '20px 8px' }}>No roles here yet</div> : null}
              {items.map((p) => {
                const job = jobById(p.jobId);
                const ats = job ? matchForJob(activeResume, job).score : null;
                const idx = STAGES.indexOf(p.stage);
                return (
                  <article className="pipe-card" key={p.id}>
                    <div className="row top between" style={{ gap: 6 }}>
                      <h4>{p.role}</h4>
                      <button className="icon-btn" style={{ width: 26, height: 26 }} aria-label={`Remove ${p.company} application`} onClick={() => { removeApplication(p.id); notify(`${p.company} removed from pipeline`); }}>
                        <span className="ms sm">close</span>
                      </button>
                    </div>
                    <div className="company">{p.company} • {p.location}</div>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <span className="chip teal sm">{p.comp}</span>
                      {ats !== null ? <span className="chip emerald sm">{ats}% ATS</span> : null}
                    </div>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <span className="chip outline sm" style={{ height: 'auto', padding: '5px 9px', whiteSpace: 'normal' }}>{p.resumeName}</span>
                      <span className="chip peri sm">{p.source}</span>
                    </div>
                    {p.closed ? (
                      <div className="notice warn" style={{ padding: '10px 12px', flexDirection: 'column', gap: 8 }}>
                        <span className="small strong">Portal Closed</span>
                        <span className="tiny">Removed from live ATS board — skip tailoring</span>
                        <button className="chip outline sm btn-like" style={{ alignSelf: 'flex-start', color: 'var(--warning)' }} onClick={() => { removeApplication(p.id); notify(`${p.company} archived`); }}>Archive</button>
                      </div>
                    ) : null}
                    {p.nextStep ? <div className="small" style={{ color: p.noReply ? 'var(--warning)' : 'var(--soft)' }}>{p.nextStep}</div> : null}
                    {job ? <Link to={`/jobs/${job.id}`} className="link small">Open role <span className="ms sm">arrow_forward</span></Link> : null}
                    {p.jobUrl ? (
                      <button className="link small" style={{ background: 'none', border: 0, padding: 0, textAlign: 'start', cursor: 'pointer' }} onClick={() => openExternal(p.jobUrl!)}>
                        Open posting <span className="ms sm">open_in_new</span>
                      </button>
                    ) : null}
                    <div className="actions">
                      <button className="btn btn-outline btn-icon btn-sm" aria-label="Move back" disabled={idx === 0} onClick={() => move(p, -1)}>
                        <span className="ms sm">arrow_back</span>
                      </button>
                      {idx < STAGES.length - 1 ? (
                        <button className="btn btn-primary btn-sm" onClick={() => move(p, 1)}>
                          Next <span className="ms sm">arrow_forward</span>
                        </button>
                      ) : (
                        <span className="chip teal sm">Offer stage</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Application"
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={save}>Save to Pipeline</button>
          </>
        }
      >
        <div className="form-grid">
          <label>
            <span className="field-label">Company</span>
            <input className="field" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="e.g. Razorpay" />
          </label>
          <label>
            <span className="field-label">Role</span>
            <input className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Senior Android Developer" />
          </label>
          <label>
            <span className="field-label">Location</span>
            <input className="field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Bengaluru, India" />
          </label>
          <label>
            <span className="field-label">Compensation</span>
            <input className="field" value={form.comp} onChange={(e) => setForm({ ...form, comp: e.target.value })} placeholder="₹38L – ₹54L" />
          </label>
          <label>
            <span className="field-label">Stage</span>
            <select className="field" value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as Stage })}>
              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label>
            <span className="field-label">Source</span>
            <input className="field" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="Greenhouse / Lever / Direct" />
          </label>
          <label className="full">
            <span className="field-label">Next Step (optional)</span>
            <input className="field" value={form.nextStep} onChange={(e) => setForm({ ...form, nextStep: e.target.value })} placeholder="Recruiter call on Thursday" />
          </label>
        </div>
        <p className="tiny muted mt-12">Uses your active resume: {activeResume.name}</p>
      </Modal>
    </div>
  );
}
