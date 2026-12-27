import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { useNavigate } from 'react-router-dom';
import { handleOAuthCallback } from '../lib/auth';
import { useStore } from '../lib/store';

export default function AuthCallback() {
  const navigate = useNavigate();
  const { authUser, notify } = useStore();

  useEffect(() => {
    const url = window.location.href;
    if (Capacitor.isNativePlatform()) {
      void handleOAuthCallback(url).then(() => {
        setTimeout(() => navigate('/', { replace: true }), 300);
      });
    } else {
      // On web, Supabase detects the session from the URL automatically.
      setTimeout(() => navigate('/', { replace: true }), 800);
    }
  }, [navigate]);

  useEffect(() => {
    if (authUser) {
      notify('Signed in');
      navigate('/', { replace: true });
    }
  }, [authUser, navigate, notify]);

  return (
    <div className="stack-lg">
      <div className="card empty">
        <span className="ms">hourglass_top</span>
        <b>Signing you in…</b>
        <span className="small muted">Please wait while we complete authentication.</span>
      </div>
    </div>
  );
}