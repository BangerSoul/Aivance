import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { ROADMAPS, countryByCode } from '../data/seed';
import { skillGapFromJobs } from '../lib/engine';
import { getLearningResources } from '../lib/learning';
import { openExternal } from '../components/ui';

export default function Roadmap() {
  const { state, toggleMilestone, notify, jobById } = useStore();
  const { profile, roadmapDone, savedJobIds, activeResumeId } = state;
  const activeResume = state.resumes.find((r) => r.id === activeResumeId) ?? state.resumes[0];
  const savedJobs = savedJobIds.map((id) => jobById(id)).filter((j): j is any => Boolean(j));
  const gaps = skillGapFromJobs(activeResume, savedJobs);
  const track = ROADMAPS[profile.careerField];
  const country = countryByCode(profile.countryCode);
  const doneCount = track.milestones.filter((m) => roadmapDone.includes(m.id)).length;
  const pct = Math.round((doneCount / track.milestones.length) * 100);
  const next = track.milestones.find((m) => !roadmapDone.includes(m.id));
  const [activeId, setActiveId] = useState<string | null>(next?.id ?? null);
  const currentActive = activeId ?? next?.id ?? null;

  const start = (id: string) => {
    setActiveId(id);
    notify('Milestone started');
  };

  return (
    <div className="stack-lg">
      <div className="split">
        <section className="card c-teal">
          <div className="row between">
            <div>
              <span className="tag mint">{track.label.toUpperCase()} PATH</span>
              <h2 className="h1" style={{ marginTop: 12 }}>{profile.targetRole}</h2>
              <div className="small mt-8" style={{ color: 'rgba(255,255,255,0.8)' }}>{profile.location} • {country.band}</div>
            </div>
            <div style={{ textAlign: 'end' }}>
              <div className="display" style={{ fontSize: 34, lineHeight: 1 }}>{pct}%</div>
              <div className="small" style={{ color: 'var(--on-teal)' }}>Done</div>
            </div>
          </div>
          <div className="bar mt-16" style={{ background: 'rgba(117,230,184,0.2)' }}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="row between mt-8">
            <span className="small" style={{ color: 'var(--on-teal)' }}>{doneCount} of {track.milestones.length} milestones complete</span>
            <span className="small mono" style={{ color: 'rgba(255,255,255,0.75)' }}>{pct}%</span>
          </div>
          <div className="compartment">
            <div className="label" style={{ color: 'var(--on-teal)' }}>Current Skills</div>
            <div className="row wrap mt-8" style={{ gap: 6 }}>
              {profile.skills.map((s) => <span key={s} className="chip sm" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff' }}>{s}</span>)}
            </div>
          </div>
        </section>

        <section className="card c-mint">
          <div className="row between">
            <span className="label">Next Recommended Action</span>
            {next ? <span className="chip sm" style={{ background: 'rgba(13,61,56,0.12)' }}>{next.duration}</span> : <span className="tag emerald">Complete</span>}
          </div>
          {next ? (
            <>
              <h2 className="h2" style={{ marginTop: 10 }}>{next.title}</h2>
              <p className="small mt-8" style={{ lineHeight: 1.55 }}>{next.detail}</p>
              {next.project ? <p className="small mt-8 strong">Project: {next.project}</p> : null}
              <div className="row wrap mt-16">
                <button className="btn btn-teal btn-sm" onClick={() => start(next.id)}><span className="ms sm">play_arrow</span> Start</button>
                <button className="btn btn-outline btn-sm" onClick={() => { toggleMilestone(next.id); notify('Milestone completed'); }}>Mark Complete</button>
              </div>
            </>
          ) : (
            <>
              <h2 className="h2" style={{ marginTop: 10 }}>Roadmap complete</h2>
              <p className="small mt-8">You finished every milestone in the {track.label} path. Adjust your track in Profile to keep growing.</p>
              <Link to="/profile" className="btn btn-teal btn-sm mt-12">Update target track</Link>
            </>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head wrap">
          <h2>Milestones</h2>
          <div className="row wrap">
            <span className="chip teal sm">{doneCount} done</span>
            <Link to="/interview" className="btn btn-outline btn-sm"><span className="ms sm">record_voice_over</span> Practice interview answers</Link>
          </div>
        </div>
        <div className="mt-12">
          {track.milestones.map((m, i) => {
            const done = roadmapDone.includes(m.id);
            const isActive = !done && m.id === currentActive;
            return (
              <div key={m.id} className={`milestone ${done ? 'done' : ''} ${isActive ? 'active-step' : ''}`}>
                <div className="step">
                  {done ? <span className="ms sm fill">check_circle</span> : i + 1}
                </div>
                <div className="grow">
                  <div className="row between wrap" style={{ gap: 8 }}>
                    <h4>{m.title}</h4>
                    <span className={`tag ${done ? 'emerald' : isActive ? 'mint' : 'ghost'}`}>
                      {done ? 'Completed' : isActive ? 'In Progress' : 'Up next'}
                    </span>
                  </div>
                  <div className="small muted mt-4">{done ? `Completed • ${m.project ?? m.detail}` : m.id === next?.id ? `Skills to build: ${m.skills.join(', ')}` : m.detail}</div>
                  <div className="row wrap mt-8" style={{ gap: 6 }}>
                    {m.skills.map((s) => <span key={s} className={`chip sm ${isActive ? 'mint' : 'muted'}`}>{s}</span>)}
                    <span className="chip outline sm"><span className="ms sm">schedule</span> {m.duration}</span>
                  </div>
                  {!done && m.project ? <div className="small soft mt-8">Project: {m.project}</div> : null}
                  <div className="row wrap mt-12">
                    {done ? (
                      <button className="btn btn-outline btn-sm" onClick={() => toggleMilestone(m.id)}><span className="ms sm">replay</span> Reopen</button>
                    ) : isActive ? (
                      <button className="btn btn-primary btn-sm" onClick={() => { toggleMilestone(m.id); setActiveId(next?.id ?? null); notify(`${m.title} completed`); }}>
                        <span className="ms sm">check_circle</span> Mark Done
                      </button>
                    ) : (
                      <button className="btn btn-outline btn-sm" onClick={() => start(m.id)}><span className="ms sm">play_arrow</span> Start</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="card-head wrap">
          <h2>Skill gaps from saved jobs</h2>
          <span className="chip teal sm">{savedJobs.length} saved</span>
        </div>
        {savedJobs.length === 0 ? (
          <p className="small muted mt-8">Save roles on the Jobs page to see the skills you should learn next.</p>
        ) : gaps.length === 0 ? (
          <p className="small muted mt-8">Your active resume already covers every detected skill in your saved roles. Great match!</p>
        ) : (
          <div className="stack-sm mt-12">
            {gaps.slice(0, 12).map((g) => {
              const resources = getLearningResources(g.skill);
              return (
                <div key={g.skill} className="stack-sm" style={{ paddingBottom: 10, borderBottom: '1px solid var(--surface-3)' }}>
                  <div className="row between wrap" style={{ gap: 8 }}>
                    <div className="grow">
                      <div className="small strong">{g.skill}</div>
                      <div className="tiny muted">Needed in {g.jobCount} of {g.totalJobs} saved role{g.totalJobs === 1 ? '' : 's'}</div>
                    </div>
                    <span className="chip mint sm">Learn next</span>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {resources.map((r) => (
                      <button
                        key={r.url}
                        className="chip outline sm btn-like"
                        onClick={() => openExternal(r.url)}
                        title={r.kind}
                      >
                        <span className="ms sm">{r.kind === 'Docs' ? 'menu_book' : r.kind === 'Free' ? 'school' : 'paid'}</span> {r.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            <p className="tiny muted mt-8">Add these skills to your resume or pick a milestone above to close the gaps.</p>
          </div>
        )}
      </section>

      <div className="grid g2">
        <section className="card tight">
          <div className="row between">
            <span className="h3">Interview prep for this track</span>
            <span className="tag teal">Mock practice</span>
          </div>
          <p className="small muted mt-8">Book a mock interview based on your target role. Voice or written answers get instant structured feedback.</p>
          <Link to="/interview" className="btn btn-primary btn-sm mt-12">Open Interview Coach <span className="ms sm">arrow_forward</span></Link>
        </section>
        <section className="card tight">
          <div className="row between">
            <span className="h3">Want a different path?</span>
            <span className="tag peri">Profile</span>
          </div>
          <p className="small muted mt-8">Your roadmap adapts to the career field in your profile across Business, Healthcare, Marketing, Finance, Design, Tech, Education, and Retail &amp; Hospitality.</p>
          <Link to="/profile" className="btn btn-outline btn-sm mt-12">Change track <span className="ms sm">arrow_forward</span></Link>
        </section>
      </div>
    </div>
  );
}
