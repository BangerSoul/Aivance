import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Modal, Ring } from '../components/ui';
import Layout from '../components/Layout';
import { createInitialState } from '../data/seed';

vi.mock('../components/UpdateBanner', () => ({ default: () => null }));
vi.mock('../components/UpgradeModal', () => ({ default: () => null }));
vi.mock('../lib/store', () => ({
  useStore: () => ({
    state: createInitialState(),
    updateSettings: vi.fn(),
    toast: 'Saved to pipeline',
    notify: vi.fn(),
    jobs: [],
    syncStatus: 'synced',
    quota: { plan: 'free', used: 1, limit: 3, remaining: 2 },
    upgradeModalOpen: false,
    setUpgradeModalOpen: vi.fn(),
  }),
}));

describe('accessibility', () => {
  it('traps focus inside Modal, closes on Escape, and restores trigger focus', () => {
    const onClose = vi.fn();
    const trigger = document.createElement('button');
    trigger.textContent = 'Open dialog';
    document.body.appendChild(trigger);
    trigger.focus();

    const { unmount } = render(
      <Modal open onClose={onClose} title="Test Dialog">
        <button type="button">First action</button>
        <button type="button">Last action</button>
      </Modal>
    );

    const dialog = screen.getByRole('dialog', { name: 'Test Dialog' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const closeBtn = screen.getByRole('button', { name: 'Close' });
    const lastBtn = screen.getByRole('button', { name: 'Last action' });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastBtn);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('exposes Ring progress value as an accessible image label', () => {
    render(<Ring value={84} />);
    expect(screen.getByRole('img', { name: 'Score 84 out of 100' })).toBeInTheDocument();
  });

  it('renders skip-to-content link, main landmark, and aria-live toast in Layout', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<div>Home content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skip).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');

    const toast = screen.getByRole('status');
    expect(toast).toHaveAttribute('aria-live', 'polite');
    expect(toast).toHaveAttribute('aria-atomic', 'true');
    expect(toast).toHaveTextContent('Saved to pipeline');
  });
});
