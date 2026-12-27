import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PRO_PLANS } from '../lib/entitlements';

describe('billing', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('exposes Razorpay INR and Play Store USD plans with expected product IDs', () => {
    expect(PRO_PLANS.monthly.priceIn).toBe('₹249/mo');
    expect(PRO_PLANS.monthly.priceGlobal).toBe('$6.99/mo');
    expect(PRO_PLANS.monthly.playProductId).toBe('aivance_pro_monthly');

    expect(PRO_PLANS.annual.priceIn).toBe('₹1,999/yr');
    expect(PRO_PLANS.annual.priceGlobal).toBe('$59.99/yr');
    expect(PRO_PLANS.annual.playProductId).toBe('aivance_pro_annual');
  });

  it('refuses paid checkout on FOSS builds', async () => {
    vi.doMock('../lib/edition', () => ({
      IS_FOSS: true,
      IS_PLAY: false,
      IS_PRO: false,
      IS_PAID_EDITION: false,
      getCloudConfig: () => null,
    }));
    const { startProCheckout } = await import('../lib/billing');
    const res = await startProCheckout('monthly');
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/FOSS/i);
  });
});
