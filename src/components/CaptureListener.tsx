import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import {
  buildCaptureApplication,
  findDuplicateApplication,
  parseCaptureFromSearch,
  parseSharedText,
  type CaptureInput,
} from '../lib/capture';

export default function CaptureListener() {
  const store = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const latest = useRef({ store, navigate, pathname: location.pathname });
  latest.current = { store, navigate, pathname: location.pathname };

  const lastHandled = useRef({ key: '', at: 0 });
  const [draft, setDraft] = useState<CaptureInput | null>(null);
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [locationVal, setLocationVal] = useState('');
  const [url, setUrl] = useState('');

  const openSheet = useCallback((input: CaptureInput) => {
    const key = `${input.role ?? ''}|${input.company ?? ''}|${input.url ?? ''}`;
    const now = Date.now();
    if (key === lastHandled.current.key && now - lastHandled.current.at < 4000) return;
    lastHandled.current = { key, at: now };
    if (!latest.current.store.state.settings.extensionCapture) {
      latest.current.store.notify('Job capture is off in Settings → Tracking');
      return;
    }
    setRole(input.role ?? '');
    setCompany(input.company ?? '');
    setLocationVal(input.location ?? '');
    setUrl(input.url ?? '');
    setDraft(input);
    // Strip capture params so refreshing doesn't reopen the sheet.
    try { latest.current.navigate(latest.current.pathname, { replace: true }); } catch { /* noop */ }
  }, []);

  const close = useCallback(() => setDraft(null), []);

  const previewApp = draft
    ? buildCaptureApplication({ role, company, location: locationVal, url, origin: draft.origin }, store.jobs, store.activeResume.name)
    : null;
  const duplicate = previewApp ? findDuplicateApplication(store.state.pipeline, previewApp) : undefined;

  const confirm = useCallback((stage: 'Discovery' | 'Applied') => {
    if (!draft) return;
    const { state, activeResume, addCapturedApplication, notify, jobs } = latest.current.store;
    const app = buildCaptureApplication({ role, company, location: locationVal, url, origin: draft.origin }, jobs, activeResume.name);
    const existing = findDuplicateApplication(state.pipeline, app);
    if (existing) {
      notify(`${existing.role} at ${existing.company} is already in your pipeline`);
      close();
      navigate('/pipeline');
      return;
    }
    addCapturedApplication({
      jobId: app.jobId,
      role: app.role,
      company: app.company,
      location: app.location === 'Not specified' ? '' : app.location,
      url: app.jobUrl ?? '',
      salary: app.comp,
      source: app.source,
    }, stage);
    notify(`Saved ${app.role} at ${app.company} as ${stage === 'Applied' ? 'Applied' : 'Saved for later'}`);
    close();
    navigate('/pipeline');
  }, [role, company, locationVal, url, draft, close, navigate]);

  useEffect(() => {
    const input = parseCaptureFromSearch(location.search);
    if (input) openSheet(input);
  }, [location.search, openSheet]);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void import('../lib/shareTarget').then((m) => {
      const remove = m.initShareTarget((text) => {
        const input = parseSharedText(text);
        if (input) openSheet(input);
        else latest.current.store.notify('Could not read the shared job link');
      });
      if (disposed) remove();
      else cleanup = remove;
    }).catch(() => { /* native-only module */ });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [openSheet]);

  if (!draft) return null;

  return (
    <div className="mobile-menu" onClick={close} role="presentation" style={{ zIndex: 1000 }}>
      <div className="mobile-sheet" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520, margin: '0 auto' }}>
        <div className="row between" style={{ padding: '0 4px 8px' }}>
          <strong>Save to AiVance</strong>
          <button className="icon-btn" aria-label="Close" onClick={close}><span className="ms">close</span></button>
        </div>
        {duplicate ? (
          <div className="notice warn" style={{ marginBottom: 10 }}>
            <span className="ms sm">info</span>
            <span>Already tracked as <strong>{duplicate.stage}</strong>: {duplicate.role} at {duplicate.company}.</span>
          </div>
        ) : null}
        <div className="form-grid" style={{ gap: 10 }}>
          <label>
            <span className="field-label">Role</span>
            <input className="field" value={role} onChange={(e) => setRole(e.target.value)} />
          </label>
          <label>
            <span className="field-label">Company</span>
            <input className="field" value={company} onChange={(e) => setCompany(e.target.value)} />
          </label>
          <label>
            <span className="field-label">Location</span>
            <input className="field" value={locationVal} onChange={(e) => setLocationVal(e.target.value)} />
          </label>
          <label>
            <span className="field-label">Link</span>
            <input className="field" value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 14 }}>
          <button className="btn btn-outline" onClick={() => confirm('Discovery')}>Save for Later</button>
          <button className="btn btn-primary" onClick={() => confirm('Applied')}>Mark Applied</button>
        </div>
      </div>
    </div>
  );
}
