import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { UNLIMITED_LIMIT } from '../lib/entitlements';

describe('QuotaPill', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('renders remaining quota, depleted state, Pro badge, and opens UpgradeModal on click', async () => {
    const setUpgradeModalOpen = vi.fn();
    let quota = { plan: 'free' as const, used: 0, limit: 3, remaining: 3 };

    vi.doMock('../lib/edition', () => ({ IS_PAID_EDITION: true }));
    vi.doMock('../lib/store', () => ({
      useStore: () => ({ quota, setUpgradeModalOpen }),
    }));

    const { default: QuotaPill } = await import('../components/QuotaPill');

    const { rerender } = render(<QuotaPill compact />);
    const pill = screen.getByRole('button', { name: /3 of 3 monthly AI/i });
    expect(pill).toHaveTextContent('3/3 AI');
    fireEvent.click(pill);
    expect(setUpgradeModalOpen).toHaveBeenCalledWith(true);

    quota = { plan: 'free', used: 3, limit: 3, remaining: 0 };
    rerender(<QuotaPill compact />);
    expect(screen.getByRole('button', { name: /0 of 3 monthly AI/i })).toHaveTextContent('0/3 AI');

    quota = { plan: 'pro' as 'free', used: 5, limit: UNLIMITED_LIMIT, remaining: UNLIMITED_LIMIT };
    rerender(<QuotaPill compact />);
    expect(screen.getByRole('button', { name: /AiVance Pro active/i })).toHaveTextContent('Pro');
  });

  it('returns null when IS_PAID_EDITION is false (FOSS)', async () => {
    vi.doMock('../lib/edition', () => ({ IS_PAID_EDITION: false }));
    vi.doMock('../lib/store', () => ({
      useStore: () => ({
        quota: { plan: 'pro', used: 0, limit: UNLIMITED_LIMIT, remaining: UNLIMITED_LIMIT },
        setUpgradeModalOpen: vi.fn(),
      }),
    }));

    const { default: QuotaPill } = await import('../components/QuotaPill');
    const { container } = render(<QuotaPill compact />);
    expect(container.firstChild).toBeNull();
  });
});
