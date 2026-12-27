import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import {
  buildCaptureApplication,
  findDuplicateApplication,
  parseCaptureFromSearch,
  parseSharedText,
  type CaptureInput,
} from '../lib/capture';
import { initShareTarget } from '../lib/shareTarget';

export default function CaptureListener() {
  const store = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const latest = useRef({ store, navigate });
  latest.current = { store, navigate };

  const lastHandled = useRef({ key: '', at: 0 });

  const handleCapture = useCallback((input: CaptureInput) => {
    const { state, activeResume, addApplication, updateApplication, toggleSaved, notify, jobs } = latest.current.store;
    const { navigate } = latest.current;
    const key = `${input.role ?? ''}|${input.company ?? ''}|${input.url ?? ''}`;
    const now = Date.now();
    if (key === lastHandled.current.key && now - lastHandled.current.at < 4000) return;
    lastHandled.current = { key, at: now };

    if (!state.settings.extensionCapture) {
      notify('Job capture is off in Settings → Tracking');
      navigate('/pipeline');
      return;
    }

    const app = buildCaptureApplication(input, jobs, activeResume.name);
    const existing = findDuplicateApplication(state.pipeline, app);
    if (existing) {
      if (existing.stage === 'Discovery' && !existing.closed) {
        updateApplication(existing.id, {
          stage: 'Applied',
          nextStep: 'Wait for recruiter reply',
          ...(app.jobUrl && !existing.jobUrl ? { jobUrl: app.jobUrl } : {}),
        });
        if (app.jobId && !state.savedJobIds.includes(app.jobId)) toggleSaved(app.jobId);
        notify(`${existing.role} at ${existing.company} moved to Applied`);
      } else {
        notify(`${existing.role} at ${existing.company} is already in your pipeline`);
      }
      navigate('/pipeline');
      return;
    }

    addApplication(app);
    if (app.jobId && !state.savedJobIds.includes(app.jobId)) toggleSaved(app.jobId);
    notify(`Saved ${app.role} at ${app.company} as Applied`);
    navigate('/pipeline');
  }, []);

  useEffect(() => {
    const input = parseCaptureFromSearch(location.search);
    if (!input) return;
    handleCapture(input);
  }, [location.search, handleCapture]);

  useEffect(() => {
    return initShareTarget((text) => {
      const input = parseSharedText(text);
      if (input) {
        handleCapture(input);
      } else {
        latest.current.store.notify('Could not read the shared job link');
      }
    });
  }, [handleCapture]);

  return null;
}
