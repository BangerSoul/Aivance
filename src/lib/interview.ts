import type { CareerField, CoachFocus, Job } from '../types';
import { FIELD_INTERVIEW_PROMPTS } from './careers';
import { extractKeywords } from './engine';
import type { InterviewQuestion } from '../data/seed';

const FOCUS_KEYS: Record<CoachFocus, string> = {
  'Core Role Skills': 'core',
  'Behavioral (STAR)': 'beh',
  'Problem Solving & Cases': 'cases',
};

function clean(value: string, max = 90): string {
  return value.replace(/\s+/g, ' ').replace(/[.;:,]+$/, '').trim().slice(0, max);
}

function listTerms(terms: string[]): string {
  if (terms.length === 0) return 'the role requirements';
  if (terms.length === 1) return terms[0];
  if (terms.length === 2) return `${terms[0]} and ${terms[1]}`;
  return `${terms[0]}, ${terms[1]} and ${terms[2]}`;
}

export function interviewQuestionsForJob(
  job: Job | null,
  focus: CoachFocus,
  field: CareerField = 'business',
): InterviewQuestion[] {
  const bank = FIELD_INTERVIEW_PROMPTS[field] ?? FIELD_INTERVIEW_PROMPTS.business;
  if (!job) {
    const prompts = focus === 'Behavioral (STAR)' ? bank.behavioral : focus === 'Problem Solving & Cases' ? bank.cases : bank.core;
    const basePoints = focus === 'Behavioral (STAR)'
      ? ['situation', 'task', 'action', 'result', 'metric']
      : focus === 'Problem Solving & Cases'
        ? ['clarify', 'assumptions', 'approach', 'trade-offs', 'outcome']
        : ['experience', 'skills', 'process', 'impact', 'metrics'];
    return prompts.map((prompt, index) => ({
      id: `field-${field}-${FOCUS_KEYS[focus]}-${index + 1}`,
      coachFocus: focus,
      role: field,
      prompt,
      keyPoints: basePoints,
    }));
  }

  const terms = extractKeywords([job.title, job.summary, job.description].join(' ')).slice(0, 6);
  const primary = terms[0] ?? 'your core skill';
  const secondary = terms[1] ?? primary;
  const termList = listTerms(terms.slice(0, 3));
  const role = job.title;
  const company = job.company;
  const idPrefix = `jd-${job.id}-${FOCUS_KEYS[focus]}`;

  let prompts: Array<{ prompt: string; keyPoints: string[] }>;
  if (focus === 'Behavioral (STAR)') {
    prompts = [
      {
        prompt: `Tell me about a time you delivered a ${primary} project under a tight deadline like this ${role} role requires. Use the STAR format.`,
        keyPoints: ['situation', 'task', 'action', 'result', primary, 'metric'],
      },
      {
        prompt: `Describe a disagreement with a teammate or stakeholder while working on ${secondary}. How did you resolve it?`,
        keyPoints: ['situation', 'task', 'action', 'result', 'stakeholder', 'outcome'],
      },
      {
        prompt: `Why ${company}, and which of your experiences best prepares you for the ${role} role?`,
        keyPoints: [company, role, 'situation', 'action', 'result', primary],
      },
      ...bank.behavioral.map((p) => ({ prompt: p, keyPoints: ['situation', 'task', 'action', 'result', 'metric'] })),
    ];
  } else if (focus === 'Problem Solving & Cases') {
    prompts = [
      {
        prompt: `In the ${role} role at ${company}, how would you diagnose and fix a sudden drop in quality or results involving ${primary}?`,
        keyPoints: ['clarify', 'root cause', 'options', 'trade-offs', primary, 'metric'],
      },
      {
        prompt: `The ${company} job description highlights ${termList}. Walk through how you would plan your first 90 days in this ${role} role.`,
        keyPoints: [...terms.slice(0, 3), 'priorities', 'stakeholders', 'metrics', 'outcome'],
      },
      ...bank.cases.map((p) => ({ prompt: p, keyPoints: ['clarify', 'assumptions', 'approach', 'trade-offs', 'metric'] })),
    ];
  } else {
    prompts = [
      {
        prompt: `Walk me through a concrete example where you applied ${termList} and the outcome you achieved.`,
        keyPoints: [...terms.slice(0, 4), 'example', 'process', 'metric', 'result'],
      },
      {
        prompt: `How do you keep your ${primary} work consistent and high quality when priorities shift at ${company}?`,
        keyPoints: [primary, 'prioritization', 'quality', 'communication', 'result'],
      },
      ...bank.core.map((p) => ({ prompt: p, keyPoints: ['experience', primary, 'process', 'impact', 'metrics'] })),
    ];
  }

  return prompts.map((item, index) => ({
    id: `${idPrefix}-${index + 1}`,
    coachFocus: focus,
    role,
    prompt: item.prompt,
    keyPoints: Array.from(new Set(item.keyPoints.map((point) => clean(point, 40)).filter(Boolean))).slice(0, 10),
  }));
}
