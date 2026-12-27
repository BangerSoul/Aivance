import { useEffect } from 'react';
import { useStore } from '../lib/store';
import { IS_FOSS } from '../lib/edition';
import { PRO_PRICING_GLOBAL, PRO_PRICING_IN, syncQuotaFromServer } from '../lib/entitlements';
import { Modal } from './ui';

export default function UpgradeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notify, refreshQuota } = useStore();
  const checkoutUrl = (import.meta.env.VITE_LEMONSQUEEZY_CHECKOUT_URL as string | undefined)?.trim() || '';

  // Never grant Pro from client URL params; re-read verified entitlements from Supabase instead.
  useEffect(() => {
    if (IS_FOSS) return;
    const params = new URLSearchParams(window.location.search);
    const returned = params.get('success') === 'true' || params.get('upgrade') === 'success';
    if (!returned) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('success');
    url.searchParams.delete('upgrade');
    window.history.replaceState({}, '', url.toString());
    void syncQuotaFromServer().then(() => {
      refreshQuota();
      notify('Checking your subscription status…');
    });
  }, [notify, refreshQuota]);

  if (IS_FOSS) return null;

  const handleUpgrade = () => {
    if (checkoutUrl && /^https:\/\//i.test(checkoutUrl)) {
      window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
    } else {
      notify('Checkout is not configured on this build');
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Upgrade to AiVance Pro">
      <div className="stack-sm">
        <p className="small muted">Free includes unlimited job tracking, sync, and 3 AI-tailored applications per month. Pro unlocks unlimited managed AI.</p>
        <div className="card tight">
          <div className="row between">
            <span className="strong">Pro</span>
            <span className="mono">{PRO_PRICING_GLOBAL}</span>
          </div>
          <div className="tiny muted mt-4">Global pricing. India: {PRO_PRICING_IN}.</div>
        </div>
        <ul className="bullet-list mt-8">
          <li>Unlimited tailored resumes and cover letters</li>
          <li>Role-adaptive interview coaching</li>
          <li>Cloud sync across phone and laptop</li>
        </ul>
        <button className="btn btn-primary btn-block mt-12" onClick={handleUpgrade}>
          Upgrade now
        </button>
      </div>
    </Modal>
  );
}
