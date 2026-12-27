import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { COUNTRIES, ROADMAPS, countryByCode } from '../data/seed';
import { dueFollowUpReminders } from '../lib/followUp';
import { Brand } from '../components/Logo';
import type { CareerField } from '../types';

export default function Profile() {
  const { state, updateProfile } = useStore();
  const p = state.profile;
  const country = countryByCode(p.countryCode);
  const track = ROADMAPS[p.careerField];

  const fields = [p.name, p.email, p.phone, p.targetRole, p.location, p.skills.join(','), p.portfolioUrl, p.linkedin, p.noticePeriod, p.workAuth, String(p.experienceYears)];
  const complete = Math.round((fields.filter((f) => f && f.trim() && f !== '0').length / fields.length) * 100);
  const silent = dueFollowUpReminders(state.pipeline, state.settings.followUpDays).map((r) => r.application);
  const pending = state.pipeline.filter((x) => x.stage === 'Discovery' && !x.closed);

  const setSkills = (value: string) => updateProfile({ skills: value.split(',').map((s) => s.trim()).filter(Boolean) });

  return (
    <div className="stack-lg">
      <div className="profile-grid">
        <section className="card">
          <div className="card-head wrap">
            <div>
              <h2>Candidate Profile &amp; Target Role</h2>
              <p className="small muted mt-4">Synced across Career HQ, ATS scoring, Roadmap, Resume &amp; Cover Letter.</p>
            </div>
            <div className="row">
              <span className="chip outline sm">{complete}% Complete</span>
              <span className="small strong accent-emerald">Auto-saved</span>
            </div>
          </div>
          <div className="bar mt-12"><span style={{ width: `${complete}%` }} /></div>

          <div className="form-grid mt-16">
            <label>
              <span className="field-label">Full Name</span>
              <input className="field" value={p.name} onChange={(e) => updateProfile({ name: e.target.value })} />
            </label>
            <label>
              <span className="field-label">Target Role</span>
              <input className="field" value={p.targetRole} onChange={(e) => updateProfile({ targetRole: e.target.value })} />
            </label>
            <label>
              <span className="field-label">Email</span>
              <input className="field" value={p.email} onChange={(e) => updateProfile({ email: e.target.value })} />
            </label>
            <label>
              <span className="field-label">Phone</span>
              <input className="field" value={p.phone} onChange={(e) => updateProfile({ phone: e.target.value })} />
            </label>
            <label>
              <span className="field-label">Years of Experience</span>
              <input className="field" type="number" min={0} max={40} value={p.experienceYears} onChange={(e) => updateProfile({ experienceYears: Math.max(0, Number(e.target.value) || 0) })} />
            </label>
            <label>
              <span className="field-label">Career Field</span>
              <select className="field" value={p.careerField} onChange={(e) => updateProfile({ careerField: e.target.value as CareerField })}>
                {(Object.keys(ROADMAPS) as CareerField[]).map((k) => <option key={k} value={k}>{ROADMAPS[k].label}</option>)}
              </select>
            </label>
            <label>
              <span className="field-label">Preferred Location</span>
              <input className="field" value={p.location} onChange={(e) => updateProfile({ location: e.target.value })} />
            </label>
            <label>
              <span className="field-label">Target Country / Market</span>
              <select className="field" value={p.countryCode} onChange={(e) => updateProfile({ countryCode: e.target.value })}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.currency})</option>)}
              </select>
            </label>
            <label className="full">
              <span className="field-label">Core Skills (Comma-Separated)</span>
              <input className="field" value={p.skills.join(', ')} onChange={(e) => setSkills(e.target.value)} />
            </label>
            <label>
              <span className="field-label">Portfolio / Website</span>
              <input className="field" value={p.portfolioUrl} onChange={(e) => updateProfile({ portfolioUrl: e.target.value })} />
            </label>
            <label>
              <span className="field-label">LinkedIn Profile</span>
              <input className="field" value={p.linkedin} onChange={(e) => updateProfile({ linkedin: e.target.value })} />
            </label>
            <label>
              <span className="field-label">Notice Period</span>
              <select className="field" value={p.noticePeriod} onChange={(e) => updateProfile({ noticePeriod: e.target.value })}>
                {['Immediate', '30 days', '60 days', '90 days'].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label>
              <span className="field-label">Availability</span>
              <select className="field" value={p.availability} onChange={(e) => updateProfile({ availability: e.target.value })}>
                {['Immediate', '2 weeks', '1 month'].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="full">
              <span className="field-label">Work Authorization</span>
              <input className="field" value={p.workAuth} onChange={(e) => updateProfile({ workAuth: e.target.value })} />
            </label>
          </div>
          <p className="tiny muted mt-16">All changes save as you type on this device.</p>
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head"><h3>Live Letterhead Preview</h3><span className="tag teal">Resume &amp; Cover Letter</span></div>
            <div className="letter-paper mt-12">
              <div className="lp-head">
                <div>
                  <div style={{ color: '#111317' }}><Brand sub="" size={22} /></div>
                  <div className="tag mt-12" style={{ background: 'rgba(17,19,23,0.08)', color: '#111317' }}>VERIFIED PROFILE</div>
                  <div className="lp-name mt-8">{p.name || 'Your Name'}</div>
                  <div className="lp-meta">{p.targetRole || 'Target Role'}</div>
                </div>
                <div className="lp-meta" style={{ textAlign: 'end' }}>{p.experienceYears}+ yrs</div>
              </div>
              <div className="lp-meta">{p.email} • {p.phone} • {p.portfolioUrl}</div>
              <div className="row wrap mt-12" style={{ gap: 6 }}>
                {p.skills.slice(0, 6).map((s) => <span key={s} className="chip sm" style={{ background: 'rgba(17,19,23,0.07)', color: '#111317' }}>{s}</span>)}
              </div>
            </div>
          </section>

          <section className="card tight">
            <div className="card-head">
              <span className="h3">Tracking &amp; Market Sync</span>
              <span className="tag teal"><span className="dot" /> {state.settings.portalSync === 'Manual' ? 'Manual' : `Every ${state.settings.portalSync}`}</span>
            </div>
            <div className="kv-row mt-8">
              <span className="small muted">Active Market Target</span>
              <span className="small strong">{country.name} • {country.currency} ({country.band} / yr)</span>
            </div>
            <div className="kv-row">
              <span className="small muted">Follow-Up: {silent[0]?.company ?? 'None'}</span>
              <span className="chip warn sm">{silent.length} Due</span>
            </div>
            <div className="kv-row">
              <span className="small muted">Pending Apply: {pending[0]?.company ?? 'None'}</span>
              <span className="chip peri sm">{pending.length} Pending</span>
            </div>
            <div className="row wrap mt-12">
              <span className="chip outline sm">Roadmap: {track.label}</span>
              <span className="chip outline sm">{p.workAuth}</span>
              <span className="chip outline sm">Notice: {p.noticePeriod}</span>
            </div>
          </section>

          <section className="card tight">
            <div className="h3">Connected Outputs</div>
            <p className="small muted mt-4">Your profile fields populate resumes, outreach drafts and AI coaching automatically.</p>
            <div className="stack-sm mt-12">
              <Link to="/resume" className="btn btn-primary btn-sm btn-block">Open Resume &amp; ATS Optimizer</Link>
              <Link to="/cover-letter" className="btn btn-outline btn-sm btn-block">Open Cover Letter Generator</Link>
              <Link to="/settings" className="btn btn-ghost btn-sm btn-block">Configure AI &amp; Outreach Providers</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
