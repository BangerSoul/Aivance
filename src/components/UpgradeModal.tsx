import { useStore } from '../lib/store';
import { Modal } from './ui';

export default function UpgradeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notify } = useStore();
  const handleUpgrade = () => {
    notify('Upgrade flow opens your payment page. Configure LemonSqueezy/Razorpay to enable.');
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