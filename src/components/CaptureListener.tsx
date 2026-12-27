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
  const latest = useRef({ store, navigate });
  latest.current = { store, navigate };

  const lastHandled = useRef({ key: '', at: 0 });
  const savingRef = useRef(false);
  const [draft, setDraft] = useState<CaptureInput | null>(null);
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [locationVal, setLocationVal] = useState('');
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);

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
    // Remove capture params so a refresh does not reopen the sheet.
    try { latest.current.navigate(location.pathname, { replace: true }); } catch { /* noop */ }
  }, []);

  const close = useCallback(() => setDraft(null), []);

  const confirm = useCallback((stage: 'Discovery' | 'Applied') => {
    if (savingRef.current) return;
    const { state, activeResume, addCapturedApplication, notify } = latest.current.store;
    const input: CaptureInput = { role, company, location: locationVal, url, origin: draft?.origin ?? 'share' };
    const app = buildCaptureApplication(input, latest.current.store.jobs, activeResume.name);
    const existing = findDuplicateApplication(state.pipeline, app);
    if (existing) {
      notify(`${existing.role} at ${existing.company} is already in your pipeline`);
      close();
      navigate('/pipeline');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    addCapturedApplication({ role, company, location: locationVal, url, source: input.origin === 'extension' ? 'Extension' : 'Share' }, stage);
    notify(`Saved ${role || 'role'} at ${company || 'company'} as ${stage === 'Applied' ? 'Applied' : 'Saved for later'}`);
    setSaving(false);
    savingRef.current = false;
    close();
    navigate('/pipeline');
  }, [role, company, locationVal, url, draft, close, navigate]);

  useEffect(() => {
    const input = parseCaptureFromSearch(location.search);
    if (!input) return;
    openSheet(input);
  }, [location.search, openSheet]);

  useEffect(() => {
    // initShareTarget returns cleanup
    let cleanup: (() => void) | undefined;
    try {
      // dynamic import to avoid SSR
      import('../lib/shareTarget').then((m) => {
        cleanup = m.initShareTarget((text) => {
          const input = parseSharedText(text);
          if (input) openSheet(input);
          else latest.current.store.notify('Could not read the shared job link');
        });
      });
    } catch { /* noop */ }
    return () => { if (cleanup) cleanup(); };
  }, [openSheet]);

  if (!draft) return null;

  return (
    <div className="mobile-menu" onClick={close} role="presentation" style={{ zIndex: 1000 }}>
      <div className="mobile-sheet" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520, margin: '0 auto' }}>
        <div className="row between" style={{ padding: '0 4px 8px' }}>
          <strong>Save to AiVance</strong>
          <button className="icon-btn" aria-label="Close" onClick={close}><span className="ms">close</span></button>
        </div>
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
          <button className="btn btn-outline" onClick={() => confirm('Discovery')} disabled={saving}>Save for Later</button>
          <button className="btn btn-primary" onClick={() => confirm('Applied')} disabled={saving}>Mark Applied</button>
        </div>
      </div>
    </div>
  );
}