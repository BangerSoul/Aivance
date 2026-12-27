import type { CoachFocus, Job, Profile, ResumeVersion, Tone } from '../types';
import { QUESTIONS, ROADMAPS, countryByCode, type InterviewQuestion } from '../data/seed';

const SKILL_TAXONOMY = [
  'Jetpack Compose', 'Kotlin Coroutines', 'Kotlin Flow', 'Modular Architecture', 'WCAG Accessibility', 'Baseline Profiles',
  'Offline-First', 'System Design', 'Unit Testing', 'Convention Plugins', 'Technical Leadership',
  'Kotlin', 'Coroutines', 'Flow', 'Room', 'MVVM', 'CI/CD', 'Gradle', 'Retrofit', 'WorkManager', 'Encryption',
  'Accessibility', 'Compose', 'REST', 'GraphQL', 'Dagger', 'Hilt', 'Testing', 'Performance', 'Security', 'SQL',
  'LLM Applications', 'Prompt Engineering', 'Embeddings', 'Vector Search', 'Evaluation', 'Guardrails', 'MLOps', 'Observability',
  'React', 'TypeScript', 'Design Tokens', 'State Management', 'Web Performance', 'CSS Architecture', 'Component Design',
  'User Research', 'A/B Testing', 'Product Analytics', 'Pricing', 'Unit Economics', 'Roadmapping', 'Product Sense',
];

// Longest terms first so "Kotlin Coroutines" wins over "Kotlin" and "Coroutines".
const TERMS = [...SKILL_TAXONOMY].sort((a, b) => b.length - a.length);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const OUTREACH_TEMPLATE = `Hi {{recruiter}},

I'm {{name}}, a {{targetRole}} with {{years}}+ years building Kotlin and Jetpack Compose apps. I'm excited about the {{role}} role at {{company}}.

Highlights relevant to the team:
• Reduced Android cold start by 34% and migrated 18 screens to Jetpack Compose.
• Built an offline-first Room sync engine serving 2M+ monthly users.
• Introduced modular Gradle builds and CI/CD, cutting build time by 41%.

I applied via {{portal}} and would love to connect about how I can help {{company}}'s mobile team. My resume and portfolio are attached.

Best regards,
{{name}}
{{email}} • {{phone}} • {{github}}`;

export function jobText(job: Job): string {
  return [job.title, job.summary, job.description].join(' ');
}

function resumeText(resume: ResumeVersion): string {
  return [
    resume.role, resume.summary, resume.skills.join(', '),
    ...resume.experience.flatMap((e) => [`${e.role} ${e.company} ${e.period}`, ...e.bullets]),
    resume.education,
  ].join(' ');
}

export function extractKeywords(text: string): string[] {
  let work = text;
  const found: string[] = [];
  for (const term of TERMS) {
    const re = new RegExp(`(^|[^a-zA-Z0-9])${escapeRe(term)}(?=[^a-zA-Z0-9]|$)`, 'i');
    if (re.test(work)) {
      found.push(term);
      work = work.replace(new RegExp(escapeRe(term), 'gi'), ' ');
    }
  }
  return found;
}

export interface MatchResult {
  score: number;
  matched: string[];
  missing: string[];
  keywords: string[];
}

export function analyzeMatch(resume: ResumeVersion, jd: string): MatchResult {
  const keywords = extractKeywords(jd);
  const rText = resumeText(resume).toLowerCase();
  const matched = keywords.filter((k) => rText.includes(k.toLowerCase()));
  const missing = keywords.filter((k) => !rText.includes(k.toLowerCase()));
  const score = keywords.length === 0 ? 0 : Math.round((matched.length / keywords.length) * 100);
  return { score, matched, missing, keywords };
}

export function matchForJob(resume: ResumeVersion, job: Job): MatchResult {
  return analyzeMatch(resume, jobText(job));
}

export function optimizeSummary(resume: ResumeVersion, jd: string, years: number, jobTitle?: string): string {
  const m = analyzeMatch(resume, jd);
  const role = jobTitle ?? resume.role;
  const core = m.matched.slice(0, 4).join(', ');
  const add = m.missing.length ? ` Skilled in ${m.missing.slice(0, 3).join(', ')} with a focus on ${role} outcomes.` : '';
  return `${role} with ${years}+ years of experience delivering production Android products using ${core || 'Kotlin and Jetpack Compose'}.${add} Proven record of modular architecture, accessible interfaces and reliable releases at scale.`;
}

export function optimizeResumeWithKeywords(resume: ResumeVersion, keywords: string[]): ResumeVersion {
  const summary = `${resume.summary.trim()} ${keywords.length ? `Also skilled in ${keywords.join(', ')}.` : ''}`.trim();
  const skills = Array.from(new Set([...resume.skills, ...keywords]));
  return { ...resume, summary, skills };
}

export function coverLetter(profile: Profile, job: Job, tone: Tone, resume?: ResumeVersion): string {
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const matched = resume ? matchForJob(resume, job).matched.slice(0, 4) : [];
  const fallbackSkills = resume?.skills.slice(0, 4) ?? ['Kotlin', 'Jetpack Compose'];
  const skills = (matched.length ? matched : fallbackSkills).join(', ');
  const y = profile.experienceYears;
  const focus = job.summary.charAt(0).toLowerCase() + job.summary.slice(1).replace(/\.$/, '');
  const highlights = resume
    ? resume.experience.flatMap((item) => item.bullets.map((bullet) => bullet.trim()).filter(Boolean)).slice(0, 3)
    : [];
  const latestCompany = resume?.experience.find((item) => item.company)?.company;
  const proofPoints = highlights.length
    ? highlights.map((bullet) => `• ${bullet}`).join('\n')
    : `• Delivered measurable results with ${skills}.`;
  const firstProof = highlights[0]?.replace(/\.$/, '');
  const joinedProof = highlights.length
    ? highlights.map((bullet) => bullet.replace(/\.$/, '')).join('; ')
    : `I delivered measurable results with ${skills}`;
  let body: string;
  if (tone === 'technical') {
    body = `I am applying for the ${job.title} role at ${job.company}. Over the past ${y}+ years I have shipped products with ${skills}, and I am drawn to the chance to ${focus}.\n\nRelevant highlights:\n${proofPoints}\n\nI would welcome the chance to discuss how I can contribute to the ${job.company} team.`;
  } else if (tone === 'warm') {
    body = `I am excited to apply for the ${job.title} role at ${job.company}. I have followed ${job.company}'s work closely, and your mission to ${focus} is exactly the kind of problem I love solving.\n\nFor the past ${y}+ years I have built products with ${skills}. ${firstProof ? `One highlight: ${firstProof}. ` : ''}I care deeply about craft, accessibility and shipping things that work in the real world.\n\nI would love to bring that energy to ${job.company}. Thank you for your time and consideration.`;
  } else {
    body = `I am writing to apply for the ${job.title} position at ${job.company}. With ${y}+ years of ${profile.targetRole || 'relevant'} experience, I bring a strong record of delivering measurable results with ${skills}.\n\nAt ${latestCompany ?? 'my current company'}, ${joinedProof}. I am confident I can bring the same impact to ${job.company}.\n\nThank you for your time and consideration. I look forward to discussing this opportunity.`;
  }
  return [
    date,
    '',
    'Hiring Team',
    `${job.company} — ${job.city}, ${job.country}`,
    '',
    `Re: ${job.title}`,
    '',
    'Dear Hiring Team,',
    '',
    body,
    '',
    'Sincerely,',
    profile.name,
  ].join('\n');
}

export function recruiterOutreach(profile: Profile, company: string, role: string, recruiter: string, portal: string): string {
  const values: Record<string, string> = {
    recruiter: recruiter || 'there',
    name: profile.name,
    targetRole: profile.targetRole,
    years: String(profile.experienceYears),
    role,
    company,
    portal,
    email: profile.email,
    phone: profile.phone,
    github: profile.github,
  };
  return OUTREACH_TEMPLATE.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match);
}

export function questionsForFocus(focus: CoachFocus): InterviewQuestion[] {
  return QUESTIONS.filter((q) => q.coachFocus === focus);
}

export interface InterviewFeedback {
  score: number;
  quality: string;
  delivery: string;
  strengths: string;
  improve: string;
}

export function analyzeInterviewAnswer(q: InterviewQuestion, answer: string): InterviewFeedback {
  const text = answer.trim();
  const lower = text.toLowerCase();
  const words = text ? text.split(/\s+/).length : 0;
  const hit = q.keyPoints.filter((k) => lower.includes(k.toLowerCase()));
  const missed = q.keyPoints.filter((k) => !lower.includes(k.toLowerCase()));
  const hasMetric = /\d+\s?(%|x|ms|s|m|k|m\+|users|screens|days)/i.test(text);
  const starWords = ['situation', 'task', 'action', 'result', 'when', 'led', 'built', 'owned', 'impact', 'outcome', 'decided', 'measured'];
  const starHits = starWords.filter((w) => lower.includes(w));
  const keyRatio = q.keyPoints.length ? hit.length / q.keyPoints.length : 0;
  const structureBonus = q.coachFocus === 'Behavioral (STAR)' ? Math.min(1, starHits.length / 4) : Math.min(1, hit.length / 3);
  const metricBonus = hasMetric ? 1 : 0;
  const lengthFactor = words < 12 ? 0.2 : words < 35 ? 0.65 : words <= 190 ? 1 : 0.8;
  const raw = 2.5 + keyRatio * 4 + structureBonus * 1.5 + metricBonus * 1 + lengthFactor * 1;
  const score = Math.max(2, Math.min(9.7, Math.round(raw * 10) / 10));

  const quality = score >= 8 ? 'Strong architecture' : score >= 6.5 ? 'Solid, add specifics' : score >= 5 ? 'Good direction' : 'Needs more depth';
  const delivery = words < 25 ? 'Too short — add an example' : words > 190 ? 'Detailed — tighten pacing' : q.coachFocus === 'Behavioral (STAR)' && starHits.length < 2 ? 'Add STAR structure' : 'Concise & structured';

  let strengths = hit.length
    ? `Great call covering ${hit.slice(0, 4).join(', ')}.`
    : 'Clear first sentence. Anchor it with concrete architecture choices.';
  if (hasMetric) strengths += ' Your use of measurable impact makes the answer credible.';
  if (q.coachFocus === 'Behavioral (STAR)' && starHits.length >= 2) strengths += ' The situation-to-result arc is easy to follow.';

  let improve: string;
  if (!text) improve = 'Write or record an answer first, then request feedback.';
  else if (missed.length) improve = `To reach the next level, mention ${missed.slice(0, 3).join(', ')}.`;
  else improve = 'Strong coverage. Finish with a crisp trade-off or lesson learned to make it memorable.';

  return { score, quality, delivery, strengths, improve };
}

export interface JobFilter {
  query: string;
  countryCode: string | null;
  workplace: string;
  type: string;
  minAts: number;
  directOnly: boolean;
  savedOnly: boolean;
  savedIdSet?: Set<string>;
}

export function filterJobs(jobs: Job[], f: JobFilter, resume: ResumeVersion): Array<{ job: Job; ats: number }> {
  const q = f.query.trim().toLowerCase();
  return jobs
    .map((job) => ({ job, ats: matchForJob(resume, job).score }))
    .filter(({ job, ats }) => {
      if (f.countryCode && job.countryCode !== f.countryCode && job.countryCode !== 'WW') return false;
      if (f.workplace !== 'All' && job.workplace !== f.workplace) return false;
      if (f.type !== 'All' && job.type !== f.type) return false;
      if (f.directOnly && job.sourceType !== 'Direct') return false;
      if (f.savedOnly && !f.savedIdSet?.has(job.id)) return false;
      if (ats < f.minAts) return false;
      if (q) {
        const hay = `${job.title} ${job.company} ${job.city} ${job.country} ${job.summary} ${job.description}`.toLowerCase();
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    })
    .sort((a, b) => b.ats - a.ats);
}

export interface AssistantContext {
  profile: Profile;
  resume: ResumeVersion;
  jobs: Job[];
  pipeline: Array<{ jobId?: string; company: string; role: string; stage: string; noReply?: boolean; closed?: boolean }>;
  roadmapDone: string[];
  interviewCount: number;
}

export function localAssistantReply(question: string, ctx: AssistantContext): string {
  const q = question.toLowerCase();
  const country = countryByCode(ctx.profile.countryCode);
  const jobs = ctx.jobs;
  const countryJobs = jobs.filter((j) => j.countryCode === ctx.profile.countryCode || j.countryCode === 'WW');
  const sampleCompany = jobs[0]?.company ?? 'a live role';

  if (/^(hi|hello|hey|namaste|yo)\b/.test(q) || q.includes('what can you do')) {
    return `Hi ${ctx.profile.name.split(' ')[0]}. I can check your ATS match, find roles, pick your next roadmap step, prep an interview answer, or review your pipeline. Try: "How does my resume match ${sampleCompany}?"`;
  }

  if (/(ats|match|resume|score|keyword)/.test(q)) {
    if (!jobs.length) return 'No live roles are loaded yet. Open Jobs and press Refresh Live Jobs, then ask again.';
    const named = jobs.find((j) => q.includes(j.company.toLowerCase().split(' ')[0]) || q.includes(j.company.toLowerCase()));
    const targetJobId = ctx.pipeline.find((p) => p.jobId && !p.closed && p.stage !== 'Discovery')?.jobId;
    const target = named ?? jobs.find((j) => j.id === targetJobId) ?? jobs[0];
    const m = matchForJob(ctx.resume, target);
    return m.missing.length
      ? `Your resume "${ctx.resume.name}" is at ${m.score}% ATS match for ${target.title} at ${target.company}.\n\nMatched: ${m.matched.join(', ') || 'none yet'}.\nMissing: ${m.missing.join(', ')}.\n\nAdd ${m.missing.slice(0, 2).join(' and ')} to your summary to reach 100%. Open Resume → ATS Optimizer to apply it in one click.`
      : `Your resume "${ctx.resume.name}" matches 100% of the detected keywords for ${target.title} at ${target.company}. Strong coverage — now tailor the cover letter and prepare for the system design round.`;
  }

  if (/(roadmap|learn|next step|skill|milestone|course)/.test(q)) {
    const track = ROADMAPS[ctx.profile.track];
    const next = track.milestones.find((m) => !ctx.roadmapDone.includes(m.id));
    const done = track.milestones.filter((m) => ctx.roadmapDone.includes(m.id)).length;
    if (!next) return `You completed all ${track.milestones.length} milestones in the ${track.label} path. Move your target track in Profile to keep growing.`;
    return `You are ${done}/${track.milestones.length} through the ${track.label} roadmap.\n\nNext recommended action: ${next.title} (${next.duration}).\n• ${next.detail}\n• Project: ${next.project}\n\nOpen Career Roadmap and press Start to mark progress.`;
  }

  if (/(interview|mock|prep|question|behavioral|system design|kotlin compose)/.test(q)) {
    const focus: CoachFocus = /behavioral|\bstar\b/.test(q) ? 'Behavioral (STAR)' : /kotlin|compose/.test(q) ? 'Kotlin & Compose' : 'System Design';
    const qs = questionsForFocus(focus);
    const pick = qs[ctx.interviewCount % qs.length];
    return `Let's practice ${focus}. You have logged ${ctx.interviewCount} mock answer${ctx.interviewCount === 1 ? '' : 's'} so far.\n\nQuestion: ${pick.prompt}\n\nA strong answer mentions: ${pick.keyPoints.slice(0, 5).join(', ')}. Open Interview Coach to record or type your answer and get a score.`;
  }

  if (/(pipeline|application|applied|follow.?up|pending|offer)/.test(q)) {
    const total = ctx.pipeline.length;
    const active = ctx.pipeline.filter((p) => !p.closed).length;
    const interviews = ctx.pipeline.filter((p) => p.stage === 'Interview').length;
    const offers = ctx.pipeline.filter((p) => p.stage === 'Offer').length;
    const pending = ctx.pipeline.filter((p) => p.noReply).map((p) => `${p.company} (${p.role})`);
    return `You have ${total} tracked applications: ${active} active, ${interviews} in interview, ${offers} offer.\n\n${pending.length ? `Follow-up needed: ${pending.join(', ')} — open the role and use Draft Follow-Up.` : 'No silent applications right now. Keep stages updated in Universal Pipeline.'}`;
  }

  if (/(job|role|search|hiring|remote|salary|open)/.test(q)) {
    if (!jobs.length) return 'No live roles are loaded yet. Open Jobs and press Refresh Live Jobs, then ask again.';
    const pool = countryJobs.length ? countryJobs : jobs;
    const scope = countryJobs.length ? country.name : 'your live feeds';
    const scored = pool.map((j) => ({ j, ats: matchForJob(ctx.resume, j).score })).sort((a, b) => b.ats - a.ats);
    const remoteOnly = /remote/.test(q);
    const list = (remoteOnly ? scored.filter((s) => s.j.workplace === 'Remote') : scored).slice(0, 3);
    if (!list.length) return `No open roles match that filter in ${scope} right now. Try another market in Settings or clear the remote filter.`;
    return `Top matches in ${scope}${remoteOnly ? ' (remote)' : ''}:\n${list.map((s, i) => `${i + 1}. ${s.j.title} at ${s.j.company} — ${s.j.salaryLabel}, ${s.ats}% ATS`).join('\n')}\n\nOpen Jobs to filter by workplace, type and minimum ATS match.`;
  }

  if (/(cover letter|outreach|recruiter|email|letter)/.test(q)) {
    return 'Open Cover Letter Generator to draft a role-tailored letter in three tones: Executive & Concise, Technical Deep-Dive or Warm & Founder-Direct. For recruiter messages, open any company page from a job and use the Outreach Template.';
  }

  return `I can help with four things right now:\n• ATS match — "How does my resume match ${sampleCompany}?"\n• Job search — "Find remote ${ctx.profile.targetRole} roles"\n• Roadmap — "What is my next step?"\n• Interviews — "Start a system design mock"\n\nYou are tracking ${ctx.pipeline.length} applications with "${ctx.resume.name}" as your active resume.`;
}
