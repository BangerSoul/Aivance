import { useStore } from '../lib/store';
import { IS_PAID_EDITION } from '../lib/edition';
import { UNLIMITED_LIMIT } from '../lib/entitlements';

export default function QuotaPill({ compact = false }: { compact?: boolean }) {
  const { quota, setUpgradeModalOpen } = useStore();
  if (!IS_PAID_EDITION) return null;

  const unlimited = quota.limit === UNLIMITED_LIMIT;
  const depleted = !unlimited && quota.remaining <= 0;
  const label = unlimited ? 'Pro' : `${quota.remaining}/${quota.limit} AI`;
  const ariaLabel = unlimited
    ? 'AiVance Pro active — unlimited AI tailoring. Open plan details.'
    : `${quota.remaining} of ${quota.limit} monthly AI tailored applications remaining. Open plan options.`;

  return (
    <button
      type="button"
      className={`chip btn-like sm quota-pill ${unlimited ? 'emerald' : depleted ? 'warn' : 'teal'}`}
      aria-label={ariaLabel}
      onClick={() => setUpgradeModalOpen(true)}
    >
      <span className="ms sm" aria-hidden="true">{unlimited ? 'verified' : 'auto_awesome'}</span>
      <span>{compact ? label : (unlimited ? 'Pro' : `${quota.remaining} of ${quota.limit} AI left`)}</span>
    </button>
  );
}
