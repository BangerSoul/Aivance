import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from '../pages/Home';
import { createInitialState } from '../data/seed';

vi.mock('../lib/store', () => ({
  useStore: () => {
    const base = createInitialState();
    const state = {
      ...base,
      profile: { ...base.profile, name: 'Maya', targetRole: 'Registered Nurse', careerField: 'healthcare' as const, skills: ['Patient Care', 'EMR'] },
      savedJobIds: ['j1'],
      roadmapDone: ['m1'],
    };
    return {
      state,
      activeResume: state.resumes[0],
      updateSettings: vi.fn(),
      updateApplication: vi.fn(),
      notify: vi.fn(),
      jobs: [],
      jobById: () => undefined,
      jobSources: [],
      jobsLoading: false,
      jobsError: null,
    };
  },
}));

describe('Home Stitch UI upgrades', () => {
  it('renders real data-driven SVG donut, universal role copy, and accessible resume links', () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );

    const donut = screen.getByRole('img', { name: /Activity breakdown: 1 total\. Career Score 6/i });
    expect(donut).toBeInTheDocument();
    expect(screen.getByText('Registered Nurse Readiness')).toBeInTheDocument();
    expect(screen.queryByText(/Tech screen prep/i)).toBeNull();

    const interviewLink = screen.getByRole('link', { name: /Interview prep:/i });
    expect(interviewLink).toHaveAttribute('href', '/interview');
    expect(screen.getByRole('link', { name: /Cover letter draft ready/i })).toHaveAttribute('href', '/cover-letter');
  });
});
