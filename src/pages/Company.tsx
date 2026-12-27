import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { companyFromJobs } from '../lib/liveJobs';
import { matchForJob, recruiterOutreach } from '../lib/engine';
import { copyToClipboard, openExternal } from '../components/ui';

export default function Company() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, activeResume, jobs, jobsLoading, notify } = useStore();
  const company = companyFromJobs(jobs, id ?? '');
  const roles = company ? jobs.filter((j) => j.companyId === company.id) : [];
  const [roleId, setRoleId] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const role = roles.find((r) => r.id === roleId) ?? roles[0];
  const currentNote = note ?? (role ? recruiterOutreach(state.profile, company?.name ?? '', role.title, '', role.source) : '');

  if (!company || !role) {
    return (
      <div className="card empty">
        <span className="ms">{jobsLoading ? 'sync' : 'work_off'}</span>
        <b>{jobsLoading ? 'Loading company roles…' : 'This company is not in the live feed'}</b>
        <span className="small">{jobsLoading ? 'Fetching live job details.' : 'Roles change often. Refresh live jobs to see current openings.'}</span>
        <Link to="/jobs" className="btn btn-primary btn-sm mt-8">Back to Jobs</Link>
      </div>
    );
  }

  const selectRole = (nextId: string) => {
    const next = roles.find((r) => r.id === nextId) ?? role;
    setRoleId(next.id);
    setNote(recruiterOutreach(state.profile, company.name, next.title, '', next.source));
  };

  const copyNote = async () => {
    const ok = await copyToClipboard(currentNote);
    notify(ok ? 'Outreach note copied' : 'Allow clipboard access to copy');
  };

  const openMail = () => {
    const subject = `Interest in ${role.title} at ${company.name}`;
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(currentNote)}`;
  };

  const initials = company.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="stack-lg">
      <div className="row wrap">
        <button className="btn btn-outline btn-sm" onClick={() => navigate(-1)}><span className="ms sm">arrow_back</span> Back</button>
        <Link to="/jobs" className="btn btn-ghost btn-sm">All jobs</Link>
      </div>

      <section className="card">
        <div className="company-banner">
          <div className="row top" style={{ gap: 16 }}>
            <div className="logo-badge">{initials}</div>
            <div className="grow">
              <div className="row wrap" style={{ gap: 6 }}>
                <span className="tag peri">{company.sourceType} source</span>
                {company.sources.map((s) => <span key={s} className="tag ghost">{s}</span>)}
                <span className="tag teal">{roles.length} live role{roles.length === 1 ? '' : 's'}</span>
              </div>
              <h1 className="h1 mt-8">{company.name}</h1>
              <div className="small muted mt-4">{company.hq}</div>
              <p className="soft mt-12" style={{ lineHeight: 1.65, maxWidth: 680 }}>{company.about}</p>
            </div>
          </div>
          <div className="stack-sm" style={{ alignItems: 'stretch', minWidth: 190 }}>
            <button className="btn btn-primary" onClick={() => navigate(`/jobs/${role.id}`)}>View open role <span className="ms sm">arrow_forward</span></button>
            <button className="btn btn-outline" onClick={() => { setSaved(true); notify('Company saved locally'); }}>{saved ? 'Saved locally' : 'Save company'}</button>
            <span className="tiny muted center">Profile auto-fills outreach drafts</span>
          </div>
        </div>
      </section>

      <div className="split" style={{ gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 1fr)' }}>
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>Outreach Note</h2>
              <span className="tag emerald">Ready</span>
            </div>
            <div className="notice mt-12">
              <span className="ms sm">info</span>
              <span>Live job boards do not publish recruiter emails. Copy this note for LinkedIn or email, or open your mail app and add the address.</span>
            </div>
            <label className="mt-12" style={{ display: 'block' }}>
              <span className="field-label">Role</span>
              <select className="field" value={role.id} onChange={(e) => selectRole(e.target.value)}>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.title} — {r.city}</option>)}
              </select>
            </label>
            <textarea className="field mt-12" style={{ minHeight: 260 }} value={currentNote} onChange={(e) => setNote(e.target.value)} aria-label="Outreach note" />
            <div className="row wrap mt-12">
              <button className="btn btn-primary btn-sm" onClick={copyNote}><span className="ms sm">content_copy</span> Copy Note</button>
              <button className="btn btn-teal btn-sm" onClick={openMail}><span className="ms sm">mail</span> Open in Mail</button>
              <Link to="/settings" className="btn btn-ghost btn-sm">Outreach settings</Link>
            </div>
            <p className="tiny muted mt-8">“Open in Mail” opens your default mail app with Subject and Body filled. Nothing is sent automatically.</p>
          </section>

          <section className="card c-mint tight">
            <div className="label">Follow-Up Tip</div>
            <p className="small mt-8">Keep notes short: one line on fit, one metric, one clear ask. Reference role ID #{role.reqId} and the original posting on {role.source}.</p>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>Open Roles</h2>
              <span className="chip outline sm">{roles.length}</span>
            </div>
            <div className="mt-12">
              {roles.map((r) => {
                const ats = matchForJob(activeResume, r).score;
                return (
                  <div className="kit-row clickable" key={r.id} onClick={() => navigate(`/jobs/${r.id}`)}>
                    <span className="timeline-icon teal"><span className="ms sm">work</span></span>
                    <div className="grow">
                      <div className="small strong">{r.title}</div>
                      <div className="tiny muted">{r.city}, {r.country} • {r.workplace} • {r.salaryLabel} • {r.source}</div>
                    </div>
                    <span className="chip emerald sm">{ats}% ATS</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Source Snapshot</h3><span className="tag ghost">{company.sourceType}</span></div>
            <div className="kv-row"><span className="small muted">Listing type</span><span className="small strong">{company.sourceType === 'Direct' ? 'Employer job board' : 'Job portal'}</span></div>
            <div className="kv-row"><span className="small muted">Sources</span><span className="small strong">{company.sources.join(', ')}</span></div>
            <div className="kv-row"><span className="small muted">Locations</span><span className="small strong">{company.hq}</span></div>
            <div className="kv-row"><span className="small muted">Open roles</span><span className="small strong">{roles.length}</span></div>
            <div className="row wrap mt-12">
              <button className="btn btn-outline btn-sm" onClick={() => { void copyToClipboard(role.applyUrl); notify('Apply link copied'); }}><span className="ms sm">link</span> Copy apply link</button>
              <button className="btn btn-teal btn-sm" onClick={() => openExternal(role.applyUrl)}><span className="ms sm">open_in_new</span> Open on {role.source}</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
