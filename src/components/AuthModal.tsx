import { useState } from 'react';
import { useStore } from '../lib/store';
import { Modal } from './ui';

export default function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { sendMagicLink, verifyOtp, signInGoogle, notify } = useStore();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleMagicLink = async () => {
    if (!email.trim()) { notify('Enter your email'); return; }
    setBusy(true);
    const res = await sendMagicLink(email.trim());
    setBusy(false);
    if (res.error) notify(res.error);
    else { setSent(true); notify('Magic link sent — check your email'); }
  };

  const handleVerify = async () => {
    if (!token.trim()) { notify('Enter the code from the email'); return; }
    setBusy(true);
    const res = await verifyOtp(email.trim(), token.trim());
    setBusy(false);
    if (res.error) notify(res.error);
    else { notify('Signed in'); onClose(); }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try { await signInGoogle(); } catch (e) { notify(e instanceof Error ? e.message : 'Google sign-in failed'); }
    setBusy(false);
  };

  return (
    <Modal open={open} onClose={onClose} title="Sign in to AiVance">
      <div className="stack-sm">
        <p className="small muted">Sign in to sync your career data across devices. Magic link works without any password.</p>
        <label>
          <span className="field-label">Email</span>
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </label>
        {!sent ? (
          <button className="btn btn-primary btn-sm" onClick={handleMagicLink} disabled={busy}>
            {busy ? 'Sending…' : 'Send magic link'}
          </button>
        ) : (
          <>
            <label>
              <span className="field-label">Code from email</span>
              <input className="field" value={token} onChange={(e) => setToken(e.target.value)} placeholder="123456" />
            </label>
            <button className="btn btn-primary btn-sm" onClick={handleVerify} disabled={busy}>
              {busy ? 'Verifying…' : 'Verify code'}
            </button>
          </>
        )}
        <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
          <span className="tiny muted">or</span>
        </div>
        <button className="btn btn-outline btn-sm" onClick={handleGoogle} disabled={busy}>
          Continue with Google
        </button>
      </div>
    </Modal>
  );
}