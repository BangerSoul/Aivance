import { describe, it, expect } from 'vitest';
import { diffResumes } from '../lib/resumeDiff';
import type { ResumeVersion } from '../types';

const base: ResumeVersion = {
  id: 'r1',
  name: 'Base',
  role: 'Product Manager',
  updatedAt: '2026-12-01T00:00:00.000Z',
  summary: 'Product manager focused on B2B SaaS growth.',
  skills: ['Roadmapping', 'SQL', 'User Research'],
  experience: [
    {
      role: 'PM',
      company: 'Acme',
      period: '2023–2026',
      bullets: ['Shipped onboarding flow', 'Owned weekly metrics review'],
    },
  ],
  education: 'B.A. Economics',
};

const tailored: ResumeVersion = {
  ...base,
  id: 'r2',
  name: 'Tailored',
  summary: 'Product manager focused on B2B SaaS growth, activation, and experimentation.',
  skills: ['Roadmapping', 'sql', 'Experimentation', 'Lifecycle Analytics'],
  experience: [
    {
      role: 'PM',
      company: 'Acme',
      period: '2023–2026',
      bullets: ['Shipped onboarding flow', 'Increased activation 18% via A/B experimentation'],
    },
  ],
};

describe('diffResumes', () => {
  it('detects summary, skill (case-insensitive), and bullet changes', () => {
    const diff = diffResumes(base, tailored);
    expect(diff.summaryChanged).toBe(true);
    expect(diff.skillsAdded).toEqual(['Experimentation', 'Lifecycle Analytics']);
    expect(diff.skillsRemoved).toEqual(['User Research']);
    expect(diff.bulletsAdded).toEqual(['Increased activation 18% via A/B experimentation']);
    expect(diff.bulletsRemoved).toEqual(['Owned weekly metrics review']);
    expect(diff.atsA).toBeNull();
    expect(diff.atsB).toBeNull();
    expect(diff.atsDelta).toBeNull();
  });

  it('computes ATS score delta when a job description is provided', () => {
    const jd = 'Looking for a Product Manager with SQL, Data Analysis, and Google Analytics experience.';
    const tailoredWithJd: ResumeVersion = {
      ...tailored,
      skills: [...tailored.skills, 'Data Analysis', 'Google Analytics'],
    };
    const diff = diffResumes(base, tailoredWithJd, jd);
    expect(diff.atsA).toBe(33);
    expect(diff.atsB).toBe(100);
    expect(diff.atsDelta).toBe(67);
  });
});
