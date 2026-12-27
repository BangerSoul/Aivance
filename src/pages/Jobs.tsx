import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import { COUNTRIES, countryByCode } from '../data/seed';
import { filterJobs, matchForJob, jobText, optimizeSummary } from '../lib/engine';
import { askManagedAI } from '../lib/ai';
import { requestNotificationPermission } from '../lib/notifications';
import { daysAgo, syncedAgo } from '../lib/liveJobs';
import type { Job } from '../types';

export default function Jobs() {
  const {
    state, activeResume, toggleSaved, updateSettings, notify,
    jobs, jobById, jobSources, jobsFetchedAt, jobsLoading, jobsError, refreshJobs,
    saveSearch, removeSearch, addResume, setActiveResume, canUseManagedAI, consumeManagedAI,
  } = useStore();
  const [tailoringId, setTailoringId] = useState<string | null>(null);

  const tailorForJob = async (job: Job) => {
    setTailoringId(job.id);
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
    const id = addResume({
      name: `${job.company.split(' ')[0]} — Tailored`,
      role: job.title,
      summary,
      skills: Array.from(new Set([...activeResume.skills, ...match.missing])),
      experience: activeResume.experience.map((e) => ({ ...e, bullets: [...e.bullets] })),
      education: activeResume.education,
    });
    setActiveResume(id);
    setTailoringId(null);
    notify(`Tailored resume created for ${job.title}`);
  };
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [workplace, setWorkplace] = useState('All');
  const [type, setType] = useState('All');
  const [minAts, setMinAts] = useState(0);
  const [directOnly, setDirectOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedSaved, setSelectedSaved] = useState<string | null>(null);

  const savedSet = useMemo(() => new Set(state.savedJobIds), [state.savedJobIds]);
  const market = countryByCode(state.settings.countryCode);
  const results = useMemo(
    () => filterJobs(jobs, { query, countryCode: countryCode || null, workplace, type, minAts, directOnly, savedOnly, savedIdSet: savedSet }, activeResume),
    [jobs, query, countryCode, workplace, type, minAts, directOnly, savedOnly, savedSet, activeResume],
  );
  const savedJobs = state.savedJobIds.map((id) => jobById(id)).filter((j): j is Job => Boolean(j));
  const selected = savedJobs.find((j) => j.id === selectedSaved) ?? savedJobs[0];
  const liveSources = jobSources.filter((s) => s.ok).length;

  const resetAll = () => {
    setQuery(''); setWorkplace('All'); setType('All'); setMinAts(0); setDirectOnly(false); setSavedOnly(false); setCountryCode('');
  };

  return (
    <div className="stack-lg">
      <div className="search-bar">
        <div className="search-input grow">
          <span className="ms">search</span>
          <input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search role, company, skill or city…" aria-label="Search jobs" />
        </div>
        <button className="btn btn-primary" style={{ height: 48 }} onClick={() => notify(`${results.length} matching live roles`)}>Search</button>
      </div>

      <div className="filter-bar">
        <label className="chip outline" style={{ gap: 6 }}>
          <span className="ms sm">public</span>
          <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} aria-label="Country" style={{ background: 'transparent', border: 0, outline: 0, fontWeight: 600, fontSize: 12 }}>
            <option value="">All countries</option>
            <option value="WW" style={{ background: '#1a1c20' }}>Remote (Worldwide)</option>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code} style={{ background: '#1a1c20' }}>{c.name}</option>)}
          </select>
        </label>
        {workplace !== 'All' ? <button className="chip" onClick={() => setWorkplace('All')}>{workplace} <span className="ms sm">close</span></button> : null}
        {type !== 'All' ? <button className="chip" onClick={() => setType('All')}>{type} <span className="ms sm">close</span></button> : null}
        {savedOnly ? <button className="chip" onClick={() => setSavedOnly(false)}>Saved only <span className="ms sm">close</span></button> : null}
        {minAts > 0 ? <button className="chip" onClick={() => setMinAts(0)}>{minAts}%+ ATS <span className="ms sm">close</span></button> : null}
        <span className="grow" />
        <button className={`chip btn-like ${directOnly ? 'emerald' : 'outline'}`} onClick={() => setDirectOnly((v) => !v)}>
          <span className="ms sm">verified</span> Direct Sources Only
        </button>
        <button className="btn btn-ghost btn-sm" onClick={resetAll}>Reset all</button>
      </div>

      <section className="card tight">
        <div className="row between wrap">
          <div className="row">
            <span className="h3">Saved Jobs Deck</span>
            <span className="chip outline sm">{savedJobs.length} saved</span>
          </div>
          {selected ? (
            <div className="row hide-mobile">
              <div style={{ textAlign: 'end' }}>
                <div className="label muted">Selected saved role</div>
                <div className="small strong">{selected.title} • {selected.company}</div>
                <div className="tiny muted">{selected.city}, {selected.country} • {selected.workplace}</div>
              </div>
              <button className="chip emerald" onClick={() => navigate(`/jobs/${selected.id}`)}>Open</button>
              <button className="btn btn-primary btn-sm" onClick={() => void tailorForJob(selected)} disabled={tailoringId === selected.id}>
                <span className="ms sm">auto_fix_high</span> {tailoringId === selected.id ? 'Tailoring…' : 'Tailor resume'}
              </button>
            </div>
          ) : null}
        </div>
        {savedJobs.length ? (
          <div className="saved-deck mt-12">
            {savedJobs.map((j) => (
              <button
                key={j.id}
                className="saved-mini"
                style={{ textAlign: 'start', border: selected?.id === j.id ? '1px solid var(--on-teal)' : '1px solid transparent' }}
                onClick={() => setSelectedSaved(j.id)}
              >
                <div className="row between">
                  <span className="ats">{matchForJob(activeResume, j).score}% ATS</span>
                  <span className="ms sm">{selected?.id === j.id ? 'check_circle' : 'bookmark'}</span>
                </div>
                <b style={{ marginTop: 12 }}>{j.title}</b>
                <span className="small" style={{ opacity: 0.78 }}>{j.company}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted small mt-8">Bookmark live roles with the bookmark icon to build your deck.</p>
        )}
      </section>

      <section className="card tight">
        <div className="row between wrap">
          <div>
            <span className="label muted">SAVED SEARCH ALERTS</span>
            <h3 className="h3 mt-4">Get notified on new matches</h3>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            {state.settings.savedSearchNotifications ? (
              <span className="chip emerald sm">Job alerts on</span>
            ) : (
              <button
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  const granted = await requestNotificationPermission();
                  updateSettings({ savedSearchNotifications: granted });
                  notify(granted ? 'Job alert notifications on' : 'Notifications are blocked. Allow them in your browser or Android settings.');
                }}
              >
                <span className="ms sm">notifications</span> Enable job alerts
              </button>
            )}
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                saveSearch({ query, countryCode: countryCode || null, workplace, type, minAts, directOnly });
                notify('Saved search alert added');
              }}
            >
              <span className="ms sm">notifications_active</span> Save current search
            </button>
          </div>
        </div>
        {state.savedSearches.length ? (
          <div className="stack-sm mt-12">
            {state.savedSearches.map((s) => (
              <div key={s.id} className="row between wrap" style={{ gap: 8 }}>
                <span className="small">
                  {s.query || 'All roles'} • {s.workplace} • {s.type} • {s.minAts}%+ {s.directOnly ? '• direct' : ''}
                </span>
                <button className="btn btn-ghost btn-sm" onClick={() => { removeSearch(s.id); notify('Saved search removed'); }}>
                  <span className="ms sm">delete</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="small muted mt-8">Save a search to get alerts when new jobs match.</p>
        )}
      </section>

      <section className="card tight">
        <div className="card-head">
          <span className="label muted">Job Search &amp; Pipeline Inputs</span>
          <span className="small strong accent-emerald">Auto-saved</span>
        </div>
        <div className="filter-panel mt-12">
          <label>
            <span className="field-label">Min ATS Match Alert %</span>
            <input className="field" type="number" min={0} max={100} value={minAts} onChange={(e) => setMinAts(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
          </label>
          <label>
            <span className="field-label">Workplace Filter</span>
            <select className="field" value={workplace} onChange={(e) => setWorkplace(e.target.value)}>
              <option value="All">All workplaces</option>
              <option value="Remote">Remote Only</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </label>
          <label>
            <span className="field-label">Market</span>
            <input className="field" value={market.name} readOnly />
          </label>
          <label>
            <span className="field-label">Expected CTC / Rate</span>
            <input className="field" value={market.band} readOnly />
          </label>
        </div>
        <div className="row wrap mt-12">
          <label className="chip outline" style={{ gap: 6 }}>
            <span className="ms sm">work</span>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Employment type" style={{ background: 'transparent', border: 0, outline: 0, fontWeight: 600, fontSize: 12 }}>
              <option value="All">All types</option>
              {['Full-time', 'Part-time', 'Contract', 'Internship'].map((t) => <option key={t} value={t} style={{ background: '#1a1c20' }}>{t}</option>)}
            </select>
          </label>
          <button className={`chip btn-like ${savedOnly ? 'mint' : 'outline'}`} onClick={() => setSavedOnly((v) => !v)}>
            <span className="ms sm">bookmark</span> Saved Jobs Only
          </button>
          <button className="chip btn-like outline" onClick={() => updateSettings({ countryCode: countryCode || state.settings.countryCode })}>
            <span className="ms sm">public</span> Use {market.name} as default market
          </button>
        </div>
      </section>

      <section className="card tight">
        <div className="card-head wrap">
          <div className="row wrap">
            <span className="label muted">Live Job Sources</span>
            <span className="tag teal">{liveSources} of {jobSources.length || 4} sources live</span>
          </div>
          <div className="row wrap">
            <span className="tiny muted">Synced {syncedAgo(jobsFetchedAt)}</span>
            <button className="btn btn-primary btn-sm" onClick={() => void refreshJobs()} disabled={jobsLoading}>
              <span className="ms sm">sync</span> {jobsLoading ? 'Syncing…' : 'Refresh Live Jobs'}
            </button>
          </div>
        </div>
        {jobSources.length ? (
          <div className="row wrap mt-12" style={{ gap: 6 }}>
            {jobSources.map((s) => (
              <span key={s.id} className="chip outline sm">
                {s.name} • {s.count} role{s.count === 1 ? '' : 's'}
                <span className="ms sm" style={{ color: s.ok ? 'var(--emerald)' : 'var(--warning)' }}>{s.ok ? 'check' : 'error'}</span>
              </span>
            ))}
          </div>
        ) : null}
        {jobSources.length ? (
          <div className="mt-8">
            {jobSources.map((s) => (
              <div className="portal-row" key={s.id}>
                <b className="small" style={{ minWidth: 86 }}>{s.name}</b>
                <span className="tag peri">{s.kind}</span>
                <span className="tag teal">{s.count} open role{s.count === 1 ? '' : 's'}</span>
                <span className="tiny muted">{s.detail}{s.ok ? '' : ` • ${s.error ?? 'Unavailable'}`}</span>
              </div>
            ))}
          </div>
        ) : null}
        {jobsError ? <div className="notice warn mt-12"><span className="ms sm">info</span><span>{jobsError}</span></div> : null}
        <p className="tiny muted mt-8">Roles are fetched directly from public company career boards (Greenhouse, Lever, SmartRecruiters) and the Jobicy remote job API. Apply links open the original posting.</p>
      </section>

      <div>
        <div className="row between wrap" style={{ marginBottom: 12 }}>
          <span className="small muted">Showing {results.length} matching role{results.length === 1 ? '' : 's'} (ordered by ATS relevance)</span>
          <span className="small muted">Active resume: <b className="soft">{activeResume.name}</b></span>
        </div>
        {jobsLoading && !jobs.length ? (
          <div className="card empty">
            <span className="ms">sync</span>
            <b>Syncing live job sources…</b>
            <span className="small">Fetching current mobile roles from Greenhouse, Lever, SmartRecruiters and Jobicy.</span>
          </div>
        ) : jobsError && !jobs.length ? (
          <div className="card empty">
            <span className="ms">cloud_off</span>
            <b>Live job sources are unreachable</b>
            <span className="small">{jobsError}</span>
            <button className="btn btn-primary btn-sm mt-8" onClick={() => void refreshJobs()}>Try Again</button>
          </div>
        ) : results.length ? (
          <div className="grid g2">
            {results.map(({ job, ats }) => (
              <article className="job-card" key={job.id}>
                <div className="row top between">
                  <div className="grow">
                    <h3><button className="job-title-link" onClick={() => navigate(`/jobs/${job.id}`)}>{job.title}</button></h3>
                    <div className="small muted mt-4">{job.company} • {job.city}, {job.country}</div>
                  </div>
                  <button
                    className={`icon-btn ${savedSet.has(job.id) ? 'active' : ''}`}
                    aria-label={savedSet.has(job.id) ? `Unsave ${job.title}` : `Save ${job.title}`}
                    style={savedSet.has(job.id) ? { background: 'var(--emerald)', color: 'var(--on-emerald)' } : undefined}
                    onClick={() => toggleSaved(job.id)}
                  >
                    <span className={`ms ${savedSet.has(job.id) ? 'fill' : ''}`}>bookmark</span>
                  </button>
                </div>
                <hr className="divider" style={{ margin: '2px 0' }} />
                <p className="job-summary">{job.summary}</p>
                <div className="meta">
                  <span className="chip sm">{job.workplace}</span>
                  <span className="chip peri sm">{job.type}</span>
                  <span className="chip teal sm">{job.salaryLabel}</span>
                </div>
                <div className="meta">
                  <span className="tag emerald"><span className="dot" style={{ background: 'var(--on-emerald)' }} /> Live</span>
                  <span className="tag peri">{job.sourceType} • {job.source}</span>
                  <span className="tiny muted mono">ID #{job.reqId} • {daysAgo(job.postedAt)}d ago</span>
                </div>
                <div className="job-foot">
                  <span className="row" style={{ gap: 6 }}>
                    <span className="chip emerald sm">{ats}% ATS</span>
                    {!savedSet.has(job.id) ? (
                      <button className="chip outline sm btn-like" onClick={() => toggleSaved(job.id)}>+ Save Role</button>
                    ) : null}
                  </span>
                  <button className="btn btn-primary btn-sm" onClick={() => navigate(`/jobs/${job.id}`)}>
                    {savedSet.has(job.id) ? 'View & Apply Direct' : 'View Role'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card empty">
            <span className="ms">{jobs.length ? 'search_off' : 'work_off'}</span>
            <b>{jobs.length ? 'No matching roles found' : 'No live roles loaded yet'}</b>
            <span className="small">{jobs.length ? 'Try broadening your location, workplace, or ATS filter.' : 'Refresh live job sources to fetch current roles.'}</span>
            <button className="btn btn-outline btn-sm mt-8" onClick={jobs.length ? resetAll : () => void refreshJobs()}>
              {jobs.length ? 'Clear All Filters' : 'Refresh Live Jobs'}
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
