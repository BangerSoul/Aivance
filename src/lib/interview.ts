import type { CoachFocus, Job } from '../types';
import { QUESTIONS, type InterviewQuestion } from '../data/seed';
import { extractKeywords } from './engine';

const FOCUS_KEYS: Record<CoachFocus, string> = {
  'System Design': 'sd',
  'Behavioral (STAR)': 'beh',
  'Kotlin & Compose': 'tech',
};

const GENERIC_TERMS = new Set(['experience', 'knowledge', 'familiarity', 'strong', 'working', 'using', 'with', 'and', 'the']);

function clean(value: string, max = 90): string {
  return value.replace(/\s+/g, ' ').replace(/[.;:,]+$/, '').trim().slice(0, max);
}

function topTerms(job: Job): string[] {
  const text = [job.title, job.summary, job.description].join(' ');
  const known = extractKeywords(text);
  const phrases: string[] = [];
  const pattern = /(?:experience|knowledge|familiarity)\s+(?:with|in|of)\s+([^.;\n)]{2,70})/gi;
  for (const match of job.description.matchAll(pattern)) {
    for (const part of match[1].split(/,| and /i)) {
      const phrase = clean(part, 40);
      const words = phrase.split(' ').filter(Boolean);
      if (phrase && words.length <= 4 && !words.every((w) => GENERIC_TERMS.has(w.toLowerCase()))) phrases.push(phrase);
    }
  }
  const merged: string[] = [];
  for (const term of [...known, ...phrases]) {
    const value = clean(term, 40);
    if (!value || value.length < 2) continue;
    if (merged.some((item) => item.toLowerCase() === value.toLowerCase())) continue;
    merged.push(value);
    if (merged.length >= 8) break;
  }
  return merged;
}

function listTerms(terms: string[]): string {
  if (terms.length === 0) return 'this stack';
  if (terms.length === 1) return terms[0];
  if (terms.length === 2) return `${terms[0]} and ${terms[1]}`;
  return `${terms[0]}, ${terms[1]} and ${terms[2]}`;
}

export function interviewQuestionsForJob(job: Job | null, focus: CoachFocus): InterviewQuestion[] {
  if (!job) return QUESTIONS.filter((q) => q.coachFocus === focus);

  const terms = topTerms(job);
  const primary = terms[0] ?? 'the core stack';
  const secondary = terms[1] ?? primary;
  const tertiary = terms[2] ?? secondary;
  const termList = listTerms(terms.slice(0, 3).map((term) => term));
  const stack = /ios|swift/i.test(`${job.title} ${job.description}`) && !/android|kotlin/i.test(`${job.title} ${job.description}`)
    ? 'Swift'
    : 'Kotlin';
  const domain = clean(job.summary || job.description, 100);
  const role = job.title;
  const company = job.company;
  const idPrefix = `jd-${job.id}-${FOCUS_KEYS[focus]}`;

  let prompts: Array<{ prompt: string; keyPoints: string[] }>;

  if (focus === 'System Design') {
    prompts = [
      {
        prompt: `Design the main system behind the ${role} role at ${company}. Walk through the components, data flow and failure modes.`,
        keyPoints: [...terms.slice(0, 5), 'trade-offs', 'scaling', 'failure', 'observability'],
      },
      {
        prompt: `Design the core experience behind ${domain || `${company}'s main product`} for the ${role} role at ${company}. How do you keep it fast and reliable with ${termList}?`,
        keyPoints: [...terms.slice(0, 4), 'caching', 'latency', 'reliability', 'state'],
      },
      {
        prompt: `${company} needs ${primary} to work at scale. How do you split the architecture, data model and API boundaries?`,
        keyPoints: [primary, secondary, 'data model', 'API', 'modularity', 'testing', 'trade-offs'],
      },
      {
        prompt: `At ${company}, a critical ${role} flow must stay correct when the network fails. How do you handle retries, ordering and conflicts?`,
        keyPoints: ['offline', 'retry', 'idempotency', 'queue', 'conflict', 'sync', 'tests', 'recovery'],
      },
      {
        prompt: `The ${role} job description at ${company} mentions ${termList}. Describe a system you designed with these pieces and the trade-offs you made.`,
        keyPoints: [...terms.slice(0, 4), 'architecture', 'trade-off', 'metric', 'result'],
      },
    ];
  } else if (focus === 'Behavioral (STAR)') {
    prompts = [
      {
        prompt: `Tell me about a time you delivered a ${primary} project under a tight deadline like this ${role} role needs. Use the STAR format.`,
        keyPoints: ['situation', 'task', 'action', 'result', primary, 'metric', 'trade-off'],
      },
      {
        prompt: `Describe a disagreement about technical direction on a ${primary} project for a ${role} team. How did you resolve it?`,
        keyPoints: ['situation', 'task', 'action', 'result', 'data', 'prototype', 'stakeholder'],
      },
      {
        prompt: `Tell me about a production issue in a ${secondary} system that you owned at ${company}. What did you change after it?`,
        keyPoints: ['situation', 'root cause', 'mitigation', 'action', 'result', 'metric', 'prevention'],
      },
      {
        prompt: `Give an example of a time you influenced a team to adopt ${tertiary}. How does that fit this ${role} role at ${company}?`,
        keyPoints: ['situation', 'task', 'action', 'result', 'influence', 'adoption', 'metric'],
      },
      {
        prompt: `Why ${company}, and which of your STAR stories best matches this ${role} role?`,
        keyPoints: [company, role, 'motivation', 'situation', 'action', 'result', primary],
      },
    ];
  } else {
    prompts = [
      {
        prompt: `Explain how ${primary} works under the hood, and how you used it in a production ${stack} app at ${company}.`,
        keyPoints: [primary, secondary, 'internals', 'production', 'trade-offs', 'testing'],
      },
      {
        prompt: `For a ${role} screen at ${company}, how do you structure state and rendering for ${secondary} data?`,
        keyPoints: ['state', 'rendering', 'lifecycle', secondary, 'performance', 'test'],
      },
      {
        prompt: `How would you test a ${primary} feature for the ${role} role at ${company} end-to-end, and which failure cases would you cover?`,
        keyPoints: ['unit test', 'integration', 'edge cases', primary, 'automation', 'regression'],
      },
      {
        prompt: `Describe how you would improve performance and reliability for ${company}'s ${stack} feature built on ${tertiary}.`,
        keyPoints: ['profiling', 'latency', 'memory', tertiary, 'monitoring', 'baseline'],
      },
      {
        prompt: `The ${company} job description asks for ${termList}. How would you prove that experience in a 45-minute ${role} interview?`,
        keyPoints: [...terms.slice(0, 4), 'example', 'trade-off', 'result'],
      },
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
