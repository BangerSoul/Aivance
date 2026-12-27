import { useEffect } from 'react';
import { useStore } from '../lib/store';
import { setPlan } from '../lib/entitlements';
import { Modal } from './ui';

export default function UpgradeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notify, refreshQuota } = useStore();
  const checkoutUrl = (import.meta.env.VITE_LEMONSQUEEZY_CHECKOUT_URL as string | undefined)?.trim() || '';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get('success') === 'true' || params.get('upgrade') === 'success';
    if (success) {
      setPlan('pro');
      refreshQuota();
      notify('Upgrade successful — you are now on Pro');
      const url = new URL(window.location.href);
      url.searchParams.delete('success');
      url.searchParams.delete('upgrade');
      window.history.replaceState({}, '', url.toString());
    }
  }, [notify, refreshQuota]);

  const handleUpgrade = () => {
    if (checkoutUrl) {
      window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
    } else {
      notify('Checkout URL not configured');
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Upgrade to AiVance Pro">
      <div className="stack-sm">
        <p className="small muted">Pro unlocks unlimited AI tailoring, advanced coaching, and priority support.</p>
        <div className="card tight">
          <div className="row between">
            <span className="strong">Pro</span>
            <span className="mono">$6.99/mo</span>
          </div>
          <div className="tiny muted mt-4">Global pricing. India: ₹199–₹299/mo.</div>
        </div>
        <ul className="bullet-list mt-8">
          <li>Unlimited tailored resumes and cover letters</li>
          <li>Advanced AI drafting with your own provider</li>
          <li>Priority job feed refresh</li>
        </ul>
        <button className="btn btn-primary btn-block mt-12" onClick={handleUpgrade}>
          Upgrade now
        </button>
      </div>
    </Modal>
  );
}