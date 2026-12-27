import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useStore } from '../lib/store';
import { IS_PAID_EDITION, IS_PLAY } from '../lib/edition';
import { PRO_PLANS, UNLIMITED_LIMIT, syncQuotaFromServer, type PlanInterval } from '../lib/entitlements';
import { restorePlayPurchases, startProCheckout } from '../lib/billing';
import { Modal } from './ui';

export default function UpgradeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { quota, authUser, notify, refreshQuota } = useStore();
  const [interval, setInterval] = useState<PlanInterval>('annual');
  const [busy, setBusy] = useState(false);

  if (!IS_PAID_EDITION) return null;

  const isPlayNative = IS_PLAY && Capacitor.isNativePlatform();
  const selected = PRO_PLANS[interval];
  const priceLabel = isPlayNative ? selected.priceGlobal : selected.priceIn;
  const subPriceLabel = isPlayNative ? `${selected.priceIn} on web` : `${selected.priceGlobal} global`;

  const handleUpgrade = async () => {
    setBusy(true);
    const res = await startProCheckout(interval);
    setBusy(false);
    if (!res.ok) {
      notify(res.error ?? 'Could not start checkout');
      return;
    }
    if (res.provider === 'play') {
      refreshQuota();
      notify('Pro activated via Google Play');
      onClose();
    } else {
      notify('Complete payment in Razorpay — Pro activates automatically');
    }
  };

  const handleRestore = async () => {
    setBusy(true);
    const res = await restorePlayPurchases();
    await syncQuotaFromServer();
    refreshQuota();
    setBusy(false);
    notify(res.ok ? 'Subscription status refreshed' : (res.error ?? 'No active subscription found'));
  };

  return (
    <Modal open={open} onClose={onClose} title="AiVance Pro">
      <div className="stack-sm">
        <p className="small muted">
          {quota.limit === UNLIMITED_LIMIT
            ? 'You are on Pro — unlimited AI-tailored applications across your devices.'
            : `Free plan: ${quota.remaining} of ${quota.limit} AI-tailored applications left this month. Job tracking, sync, and local tools are always free.`}
        </p>

        <div className="seg" role="group" aria-label="Billing interval" style={{ width: '100%' }}>
          {(['monthly', 'annual'] as PlanInterval[]).map((id) => (
            <button
              key={id}
              type="button"
              className={interval === id ? 'active' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setInterval(id)}
            >
              {PRO_PLANS[id].label}
              {PRO_PLANS[id].badge ? ` · ${PRO_PLANS[id].badge}` : ''}
            </button>
          ))}
        </div>

        <div className="card tight">
          <div className="row between">
            <span className="strong">Pro ({selected.label})</span>
            <span className="mono strong">{priceLabel}</span>
          </div>
          <div className="tiny muted mt-4">
            {isPlayNative ? `Billed through Google Play (${subPriceLabel}).` : `UPI & cards via Razorpay (${subPriceLabel}).`}
          </div>
        </div>

        <ul className="bullet-list mt-8">
          <li>Unlimited AI resume tailoring &amp; cover letters</li>
          <li>Field-adaptive interview coaching</li>
          <li>Cloud sync across phone and laptop</li>
        </ul>

        {!authUser ? (
          <div className="notice warn">
            <span className="ms sm">info</span>
            <span>Sign in first so your Pro plan syncs across phone and laptop.</span>
          </div>
        ) : null}

        <button className="btn btn-primary btn-block mt-8" onClick={() => void handleUpgrade()} disabled={busy}>
          {busy ? 'Starting checkout…' : `Upgrade — ${priceLabel}`}
        </button>
        <button className="btn btn-outline btn-block" onClick={() => void handleRestore()} disabled={busy}>
          {isPlayNative ? 'Restore Google Play Purchases' : 'Refresh Subscription Status'}
        </button>
      </div>
    </Modal>
  );
}
