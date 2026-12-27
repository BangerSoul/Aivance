import type { ResumeVersion } from '../types';
import { analyzeMatch } from './engine';

export interface ResumeDiffResult {
  summaryChanged: boolean;
  summaryA: string;
  summaryB: string;
  skillsAdded: string[];
  skillsRemoved: string[];
  bulletsAdded: string[];
  bulletsRemoved: string[];
  atsA: number | null;
  atsB: number | null;
  atsDelta: number | null;
}

function allBullets(r: ResumeVersion): string[] {
  return r.experience.flatMap((e) => e.bullets.map((b) => b.trim()).filter(Boolean));
}

export function diffResumes(a: ResumeVersion, b: ResumeVersion, jd?: string): ResumeDiffResult {
  const skillsA = new Set(a.skills.map((s) => s.toLowerCase()));
  const skillsB = new Set(b.skills.map((s) => s.toLowerCase()));
  const bulletsA = new Set(allBullets(a));
  const bulletsB = new Set(allBullets(b));

  const cleanJd = jd?.trim() ?? '';
  const atsA = cleanJd ? analyzeMatch(a, cleanJd).score : null;
  const atsB = cleanJd ? analyzeMatch(b, cleanJd).score : null;

  return {
    summaryChanged: a.summary.trim() !== b.summary.trim(),
    summaryA: a.summary.trim(),
    summaryB: b.summary.trim(),
    skillsAdded: b.skills.filter((s) => !skillsA.has(s.toLowerCase())),
    skillsRemoved: a.skills.filter((s) => !skillsB.has(s.toLowerCase())),
    bulletsAdded: allBullets(b).filter((x) => !bulletsA.has(x)),
    bulletsRemoved: allBullets(a).filter((x) => !bulletsB.has(x)),
    atsA,
    atsB,
    atsDelta: atsA !== null && atsB !== null ? atsB - atsA : null,
  };
}
