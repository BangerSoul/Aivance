import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Brand } from './Logo';
import QuotaPill from './QuotaPill';
import UpdateBanner from './UpdateBanner';
import UpgradeModal from './UpgradeModal';
import { useStore } from '../lib/store';
import { IS_FOSS, IS_PAID_EDITION } from '../lib/edition';
import { isNativeApp } from '../lib/notifications';
import { LANGS, t, type NavKey } from '../lib/i18n';
import { COUNTRIES } from '../data/seed';

interface NavDef { to: string; icon: string; key: NavKey; className?: string; end?: boolean; }

const MAIN_NAV: NavDef[] = [
  { to: '/', icon: 'home', key: 'home', end: true },
  { to: '/jobs', icon: 'work', key: 'jobs' },
  { to: '/assistant', icon: 'auto_awesome', key: 'assistant', className: 'assistant' },
  { to: '/resume', icon: 'description', key: 'resume' },
  { to: '/pipeline', icon: 'view_kanban', key: 'pipeline' },
];

const TOOL_NAV: NavDef[] = [
  { to: '/roadmap', icon: 'route', key: 'roadmap' },
  { to: '/interview', icon: 'record_voice_over', key: 'interview' },
  { to: '/cover-letter', icon: 'edit_document', key: 'coverLetter' },
];

const FOOT_NAV: NavDef[] = [
  { to: '/profile', icon: 'person', key: 'profile' },
  { to: '/settings', icon: 'settings', key: 'settings' },
];


export default function Layout() {
  const { state, updateSettings, toast, notify, jobs, syncStatus, upgradeModalOpen, setUpgradeModalOpen } = useStore();
  const brandSub = isNativeApp()
    ? (IS_FOSS ? 'Career • Android FOSS' : 'Career • Android')
    : (IS_FOSS ? 'Career • FOSS' : 'Career Companion');
  const syncLabel: Record<typeof syncStatus, string | null> = {
    guest: null,
    saving: 'Saving…',
    synced: 'All changes saved',
    offline: 'Offline',
    error: 'Sync retry pending',
  };
  const location = useLocation();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const lang = state.settings.lang;
  const country = state.settings.countryCode;

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setSheetOpen(false);
  }, [location.pathname]);

  const path = location.pathname;
  const meta: Record<string, [string, string]> = {
    '/jobs': ['Job Search & Filters', 'Live roles from real job boards • Live ATS match scoring'],
    '/assistant': [t(lang, 'assistant'), 'Context-aware AI partner wired to your resume, pipeline, and target roles'],
    '/resume': ['Resume & ATS Optimizer', 'Live keyword matching, version deck, and structured resume editor'],
    '/pipeline': ['Applications', 'Track every application across Discovery, Applied, Screening, Interview, and Offer'],
    '/roadmap': ['AI Career Roadmap', 'Personalized skill progression & project milestones'],
    '/interview': ['AI Interview Coach', 'Voice & written mock practice tailored to your target role'],
    '/cover-letter': ['Cover Letter Generator', 'Role-tailored letter with AiVance letterhead'],
    '/profile': [t(lang, 'profile'), 'Candidate identity, target role, core skills, and live letterhead preview'],
    '/settings': [t(lang, 'settings'), 'Region, AI engines, tracking sync, and job portals'],
  };
  let [title, sub] = meta[path]
    ?? (path.startsWith('/jobs/')
      ? ['Job Detail', 'Role, apply kit, and interview prep']
      : path.startsWith('/company/')
        ? ['Company & Outreach', 'Live roles, source details and outreach notes']
        : ['Today\'s Focus', state.profile.name ? `Welcome back, ${state.profile.name} • ${state.profile.targetRole || 'Career Companion'}` : 'Your global career companion']);

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="AiVance home">
          <Brand sub={brandSub} />
        </Link>
        <nav className="nav-group" aria-label="Main">
          {MAIN_NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-item ${n.className ?? ''} ${isActive ? 'active' : ''}`}>
              <span className="ms">{n.icon}</span>
              <span>{t(lang, n.key)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="nav-label">AI Career Tools</div>
        <nav className="nav-group" aria-label="Career tools">
          {TOOL_NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <span className="ms">{n.icon}</span>
              <span>{t(lang, n.key)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="nav-spacer" />
        <div className="sidebar-foot">
          {FOOT_NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <span className="ms">{n.icon}</span>
              <span>{t(lang, n.key)}</span>
            </NavLink>
          ))}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Link to="/" className="mobile-brand" aria-label="AiVance home">
            <Brand sub="" size={28} />
          </Link>
          <div className="topbar-title">
            <h1>{title}</h1>
            <p>{sub}</p>
          </div>
          <div className="topbar-actions">
            <QuotaPill compact />
            {syncLabel[syncStatus] ? (
              <span className={`chip sm hide-mobile ${syncStatus === 'error' ? 'warn' : syncStatus === 'synced' ? 'emerald' : 'outline'}`}>
                {syncLabel[syncStatus]}
              </span>
            ) : null}
            {path === '/' ? (
              <>
                <Link to="/jobs" className="btn btn-outline btn-sm hide-mobile">
                  <span className="ms">search</span> {jobs.length ? `Browse ${jobs.length} Live Roles` : 'Browse Live Roles'}
                </Link>
                <Link to="/resume" className="btn btn-primary btn-sm hide-mobile">
                  <span className="ms">auto_fix_high</span> Optimize Resume
                </Link>
              </>
            ) : null}
            <div className="row hide-mobile" style={{ gap: 6 }}>
              <label className="chip outline" style={{ cursor: 'pointer', gap: 4 }} aria-label="Language">
                <span className="ms sm">translate</span>
                <select
                  value={lang}
                  onChange={(e) => updateSettings({ lang: e.target.value })}
                  style={{ background: 'transparent', border: 0, outline: 0, fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                >
                  {LANGS.map((l) => (
                    <option key={l.code} value={l.code}>{l.native}</option>
                  ))}
                </select>
              </label>
              <label className="chip teal" style={{ cursor: 'pointer', gap: 4 }} aria-label="Market">
                <span className="ms sm">public</span>
                <select
                  value={country}
                  onChange={(e) => {
                    updateSettings({ countryCode: e.target.value });
                    navigate('/');
                    notify(`Market set to ${COUNTRIES.find((c) => c.code === e.target.value)?.name}`);
                  }}
                  style={{ background: 'transparent', border: 0, outline: 0, fontWeight: 600, fontSize: 12, cursor: 'pointer', color: 'inherit' }}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <button className="icon-btn menu-toggle" aria-label="Open menu" onClick={() => setSheetOpen(true)}>
              <span className="ms">menu</span>
            </button>
          </div>
        </header>

        <UpdateBanner />
        <main id="main-content" className="page" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        {MAIN_NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `${n.className ?? ''} ${isActive ? 'active' : ''}`}>
            <span className={`ms ${n.className === 'assistant' ? 'fill' : ''}`}>{n.icon}</span>
            <span>{t(lang, n.key)}</span>
          </NavLink>
        ))}
      </nav>

      {sheetOpen ? (
        <div className="mobile-menu" onClick={() => setSheetOpen(false)} role="presentation">
          <div className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ padding: '0 4px 8px' }}>
              <Brand sub={brandSub} />
              <button className="icon-btn" aria-label="Close menu" onClick={() => setSheetOpen(false)}>
                <span className="ms">close</span>
              </button>
            </div>
            <div className="sheet-grid">
              {[...TOOL_NAV, ...FOOT_NAV].map((n) => (
                <NavLink key={n.to} to={n.to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} style={{ background: 'var(--surface-2)' }}>
                  <span className="ms">{n.icon}</span>
                  <span>{t(lang, n.key)}</span>
                </NavLink>
              ))}
            </div>
            <div className="form-grid" style={{ marginTop: 14 }}>
              <label>
                <span className="field-label">Language</span>
                <select className="field" value={lang} onChange={(e) => updateSettings({ lang: e.target.value })}>
                  {LANGS.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
                </select>
              </label>
              <label>
                <span className="field-label">Market</span>
                <select className="field" value={country} onChange={(e) => updateSettings({ countryCode: e.target.value })}>
                  {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </label>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="toast" role="status" aria-live="polite" aria-atomic="true">
          <span className="ms sm" aria-hidden="true">check_circle</span>
          <span>{toast}</span>
        </div>
      ) : null}
      {IS_PAID_EDITION ? <UpgradeModal open={upgradeModalOpen} onClose={() => setUpgradeModalOpen(false)} /> : null}
    </div>
  );
}
