import type { ExperienceItem, ResumeVersion } from '../types';

export interface ResumeProfileHints {
  name?: string;
  email?: string;
  phone?: string;
  github?: string;
  linkedin?: string;
}

export interface ParsedResume {
  resume: Omit<ResumeVersion, 'id' | 'updatedAt'>;
  profile: ResumeProfileHints;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const BULLET_RE = /^\s*[-•*·▪◦‣●○■□➢➤✓✔–—]\s+/;
const BULLET_CHARS = /^\s*[-•*·▪◦‣●○■□➢➤✓✔–—]/;
const ROLE_WORD_RE = /\b(engineer|developer|programmer|architect|manager|analyst|scientist|designer|consultant|specialist|lead|director|intern|associate|administrator|devops|sre|mobile|android|ios|software|frontend|front-end|backend|back-end|full[- ]stack|product|qa|quality|tester|writer|accountant|teacher|nurse|officer|executive|coordinator)\b/i;
const DEGREE_RE = /\b(B\.?\s?E\.?|B\.?\s?Tech|B\.?\s?Sc|Bachelor|Master|M\.?\s?Tech|M\.?\s?Sc|MBA|M\.?B\.?A|Ph\.?\s?D|Doctorate|Diploma|Associate|University|College|Institute|Polytechnic)\b/i;

const SKILL_VOCAB = [
  'Android', 'Kotlin', 'Java', 'Jetpack Compose', 'Coroutines', 'Kotlin Flow', 'Room', 'MVVM', 'MVP',
  'Clean Architecture', 'Retrofit', 'OkHttp', 'Dagger', 'Hilt', 'Gradle', 'CI/CD', 'GitHub Actions',
  'Jenkins', 'Unit Testing', 'JUnit', 'Espresso', 'Mockito', 'Firebase', 'SQLite', 'SQL', 'REST',
  'GraphQL', 'Git', 'Agile', 'Scrum', 'Jira', 'Material Design', 'Accessibility', 'Jetpack Navigation',
  'WorkManager', 'Paging', 'Baseline Profiles', 'Kotlin Multiplatform', 'Python', 'JavaScript',
  'TypeScript', 'React', 'React Native', 'Node.js', 'Flutter', 'Dart', 'Swift', 'SwiftUI', 'iOS',
  'AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes', 'Linux', 'Figma', 'MongoDB', 'PostgreSQL',
  'Redis', 'Kafka', 'Microservices',
];

const cleanSpaces = (value: string) => value.replace(/\s+/g, ' ').trim();

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function importResumeFile(file: File, fallbackRole = ''): Promise<ParsedResume> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File is too large. Choose a PDF or DOCX under 10 MB.');
  }
  const lowerName = file.name.toLowerCase();
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  const isDocx = lowerName.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (!isPdf && !isDocx) {
    throw new Error('Choose a PDF or DOCX resume file.');
  }
  const buffer = await file.arrayBuffer();
  let text = '';
  if (isPdf) {
    text = await extractPdfText(buffer);
  } else {
    text = await extractDocxText(buffer);
  }
  if (cleanSpaces(text).length < 30) {
    throw new Error('No readable text found. Upload a text-based PDF or a DOCX resume.');
  }
  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return parseResumeText(text, { fileName: baseName, fallbackRole });
}

async function extractPdfText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) });
  const doc = await loadingTask.promise;
  try {
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let line = '';
      for (const item of content.items) {
        if (!('str' in item)) continue;
        line += item.str;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
        } else {
          line += ' ';
        }
      }
      if (line.trim()) lines.push(line);
      pages.push(lines.join('\n'));
    }
    return pages.join('\n');
  } finally {
    await loadingTask.destroy();
  }
}

async function extractDocxText(data: ArrayBuffer): Promise<string> {
  const xmlBytes = await readZipEntry(data, 'word/document.xml');
  if (!xmlBytes) throw new Error('This DOCX file is damaged or has no document text.');
  const xml = new TextDecoder('utf-8').decode(xmlBytes);
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('Could not read this DOCX file.');
  }
  const paragraphs = Array.from(doc.getElementsByTagNameNS('*', 'p'));
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const isBullet = paragraph.getElementsByTagNameNS('*', 'numPr').length > 0;
    let text = '';
    const walk = (node: Node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (el.localName === 't') {
          text += el.textContent ?? '';
          return;
        }
        if (el.localName === 'tab') {
          text += ' ';
          return;
        }
        if (el.localName === 'br' || el.localName === 'cr') {
          text += '\n';
          return;
        }
        if (el.localName === 'delText' || el.localName === 'instrText') return;
      }
      for (const child of Array.from(node.childNodes)) walk(child);
    };
    for (const child of Array.from(paragraph.childNodes)) walk(child);
    const cleaned = cleanSpaces(text);
    if (!cleaned) {
      lines.push('');
      continue;
    }
    lines.push(isBullet ? `• ${cleaned}` : cleaned);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

async function readZipEntry(data: ArrayBuffer, entryName: string): Promise<Uint8Array | null> {
  const view = new DataView(data);
  const bytes = new Uint8Array(data);
  const minEocd = Math.max(0, bytes.length - 66000);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder('utf-8');
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) return null;
    const method = view.getUint16(offset + 10, true);
    const compSize = view.getUint32(offset + 20, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    if (name === entryName) {
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      const compressed = bytes.subarray(start, start + compSize);
      if (method === 0) return compressed.slice();
      if (method === 8) {
        if (typeof DecompressionStream === 'undefined') {
          throw new Error('This browser cannot open DOCX files.');
        }
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      }
      throw new Error('Unsupported DOCX compression.');
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

type SectionKey = 'summary' | 'skills' | 'experience' | 'education' | 'other';

function sectionForHeader(line: string): SectionKey | null {
  const cleaned = line.replace(/^[\s|]*|[\s|:•\-]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length > 48) return null;
  if (/^(?:(?:professional|career|executive)\s+)?(?:summary|profile|objective|about(?:\s+me)?|overview)$/i.test(cleaned)) return 'summary';
  if (/^(?:(?:technical|core|key|professional|it|top)\s+)?(?:skills|competencies|technologies|tech\s+stack|expertise|skill\s+set)$/i.test(cleaned)
    || /^(?:skills|competencies)\s*(?:&|and)\s*(?:tools|technologies)$/i.test(cleaned)) return 'skills';
  if (/^(?:(?:professional|work|relevant|employment|career)\s+)?(?:experience|employment|work\s+history|career\s+history|employment\s+history)$/i.test(cleaned)
    || /^experience\s*(?:&|and)\s*projects?$/i.test(cleaned)) return 'experience';
  if (/^(?:education|academics?|academic\s+background|educational\s+qualifications?|qualifications?)$/i.test(cleaned)
    || /^education\s*(?:&|and)\s*(?:training|certifications?)$/i.test(cleaned)) return 'education';
  if (/^(?:(?:personal|selected|key|academic|side)\s+)?projects?$/i.test(cleaned)
    || /^(?:certifications?|licenses?|courses?|awards?|achievements?|languages|interests|activities|volunteer(?:ing)?|references?|publications?)$/i.test(cleaned)) return 'other';
  return null;
}

function normalizeLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\uf0b7\u2023\u2043]/g, '•')
    .split('\n')
    .map((line) => cleanSpaces(line))
    .filter((line) => line.length > 0 && !/^[-–—_=*•\s]+$/.test(line));
}

const stripBullet = (line: string) => line.replace(BULLET_RE, '').replace(BULLET_CHARS, '').trim();

function isContactLine(line: string): boolean {
  if (/@|https?:|www\.|linkedin\.com|github\.com/i.test(line)) return true;
  if (/^\+?\d[\d\s().-]{7,}$/.test(line)) return true;
  return false;
}

function looksLikeName(line: string): boolean {
  if (/\d/.test(line) || /@|https?:|www\.|\.com|linkedin|github/i.test(line)) return false;
  if (ROLE_WORD_RE.test(line) || DEGREE_RE.test(line)) return false;
  if (/^(resume|curriculum vitae|cv|profile|contact|summary)$/i.test(line)) return false;
  const words = line.split(/\s+/);
  if (words.length < 2 || words.length > 4 || line.length > 50) return false;
  return /^[A-Za-zÀ-ÖØ-öø-ÿ.'-]+(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ.'-]+)+$/.test(line);
}

function toTitleCase(line: string): string {
  if (line !== line.toUpperCase()) return line;
  return line.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function findPhone(text: string): string | undefined {
  const matches = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}/g) ?? [];
  for (const match of matches) {
    const value = match.trim();
    if (/^\d{4}\s*-\s*\d{4}$/.test(value)) continue;
    const digits = value.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) continue;
    if (!value.startsWith('+') && /(?:19|20)\d{2}\D+(?:19|20)\d{2}/.test(value)) continue;
    return value.replace(/\s+/g, ' ');
  }
  return undefined;
}

const MONTH_TOKEN = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?';
const DATE_TOKEN = `(?:${MONTH_TOKEN}\\s*['’]?\\d{2,4}|\\d{1,2}\\/\\d{4}|(?:19|20)\\d{2})`;
const PERIOD_RE = new RegExp(`(${DATE_TOKEN})\\s*(?:-|to|until)\\s*(${DATE_TOKEN}|present|current|now|ongoing)`, 'i');

function extractPeriod(line: string): { period: string; before: string; after: string } | null {
  const match = line.match(PERIOD_RE);
  if (!match || match.index === undefined) return null;
  const period = cleanSpaces(match[0].replace(/\s+to\s+/i, ' - '));
  const before = cleanSpaces(line.slice(0, match.index).replace(/[|•·,;:(\[]+\s*$/, '').replace(/[-–—]\s*$/, ''));
  const after = cleanSpaces(line.slice(match.index + match[0].length).replace(/^[)\]|•·,;:]+/, ''));
  return { period, before, after };
}

function splitRoleCompany(raw: string): { role: string; company: string } {
  let text = cleanSpaces(raw).replace(/[|•·,;:(\[]+\s*$/, '').replace(/^[-•*·▪◦‣●○■□–—]\s*/, '').trim();
  if (!text) return { role: '', company: '' };
  const at = text.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
  if (at) return { role: cleanSpaces(at[1]), company: cleanSpaces(at[2]) };
  for (const delimiter of [/\s+\|\s+/, /\s+[•·]\s+/, /\s+-\s+/, /\s*—\s*/, /\s+–\s+/]) {
    const parts = text.split(delimiter).map(cleanSpaces).filter(Boolean);
    if (parts.length >= 2) return { role: parts[0], company: parts[1] };
  }
  const comma = text.split(/\s*,\s+/);
  if (comma.length >= 2 && comma[0].length <= 70) {
    return { role: cleanSpaces(comma[0]), company: cleanSpaces(comma.slice(1).join(', ')) };
  }
  return { role: text, company: '' };
}

function buildExperienceItem(headParts: string[], period: string): ExperienceItem {
  const parts = headParts.map((part) => cleanSpaces(part).replace(/^at\s+/i, '').replace(/[(\[]+$/, '').trim()).filter(Boolean);
  let role = '';
  let company = '';
  if (parts.length === 1) {
    const split = splitRoleCompany(parts[0]);
    role = split.role;
    company = split.company;
  } else if (parts.length >= 2) {
    const first = splitRoleCompany(parts[0]);
    if (first.company && !ROLE_WORD_RE.test(first.company)) {
      role = first.role;
      company = first.company;
    } else {
      role = parts[0];
      const second = splitRoleCompany(parts[1]);
      company = second.company && ROLE_WORD_RE.test(second.role) ? parts[1] : second.role || parts[1];
    }
  }
  if (role && !company && !ROLE_WORD_RE.test(role)) {
    company = role;
    role = '';
  }
  return { role: cleanSpaces(role), company: cleanSpaces(company), period, bullets: [] };
}

function parseExperience(lines: string[], skipEducation = false): ExperienceItem[] {
  const jobs: ExperienceItem[] = [];
  let current: ExperienceItem | null = null;
  let pending: string[] = [];

  const flushPendingAsBullet = () => {
    if (current && pending.length) {
      const text = pending.join(' ');
      if (text.length > 20) current.bullets.push(text);
    }
    pending = [];
  };

  for (const line of lines) {
    if (!line) continue;
    if (skipEducation && DEGREE_RE.test(line) && !ROLE_WORD_RE.test(line)) continue;
    if (BULLET_RE.test(line) || (BULLET_CHARS.test(line) && !/^[-+]\d/.test(line))) {
      const text = stripBullet(line);
      if (!text) continue;
      if (!current) {
        if (pending.length) {
          current = buildExperienceItem(pending, '');
          jobs.push(current);
          pending = [];
        }
      }
      if (current) current.bullets.push(text);
      continue;
    }
    const dateInfo = extractPeriod(line);
    if (dateInfo) {
      if (skipEducation && DEGREE_RE.test(line)) continue;
      const headParts = [...pending];
      if (dateInfo.before) headParts.push(dateInfo.before);
      if (dateInfo.after) headParts.push(dateInfo.after);
      if (headParts.length || dateInfo.period) {
        current = buildExperienceItem(headParts, dateInfo.period);
        jobs.push(current);
      }
      pending = [];
      continue;
    }
    if (current && pending.length === 0 && line.length > 55) {
      const text = BULLET_RE.test(line) ? stripBullet(line) : line;
      const last = current.bullets[current.bullets.length - 1];
      if (last && !/[.!?]$/.test(last)) current.bullets[current.bullets.length - 1] = `${last} ${text}`;
      else current.bullets.push(text);
      continue;
    }
    pending.push(line);
    if (pending.length > 2) {
      flushPendingAsBullet();
      pending = [line];
    }
  }
  pending = [];
  return jobs.filter((job) => job.role || job.company);
}

function extractSkills(lines: string[], fullText: string): string[] {
  const out: string[] = [];
  const add = (raw: string) => {
    let item = stripBullet(raw).replace(/[.;:]+$/, '').trim();
    if (!item || item.endsWith(':')) return;
    const labelled = item.match(/^([A-Za-z /&]{2,28}):\s*(.+)$/);
    if (labelled) item = labelled[2].trim();
    if (item.length < 2 || item.length > 40) return;
    if (/^(and|etc\.?|others?|skills?|tools?|languages?|frameworks?)$/i.test(item)) return;
    if (out.some((s) => s.toLowerCase() === item.toLowerCase())) return;
    out.push(item);
  };
  for (const line of lines) {
    const chunks = line.split(/\s*(?:[,;|•·▪◦]|\s+\/\s+|\t)\s*/);
    for (const chunk of chunks) add(chunk);
  }
  for (const term of SKILL_VOCAB) {
    const termRe = new RegExp(`(^|[^A-Za-z0-9])${escapeRe(term)}(?=[^A-Za-z0-9]|$)`, 'i');
    if (!termRe.test(fullText)) continue;
    const lower = term.toLowerCase();
    const exists = out.some((s) => {
      const existing = s.toLowerCase();
      return existing === lower || new RegExp(`(^|[^a-z0-9])${escapeRe(lower)}([^a-z0-9]|$)`).test(existing);
    });
    if (!exists) out.push(term);
  }
  return out.slice(0, 40);
}

function extractEducation(lines: string[], allLines: string[]): string {
  let parts = lines.filter((line) => line && !BULLET_RE.test(line));
  if (!parts.length) {
    parts = allLines.filter((line) => DEGREE_RE.test(line) && !BULLET_RE.test(line)).slice(0, 2);
  }
  return cleanSpaces(parts.join(', ')).slice(0, 300);
}

export function parseResumeText(
  rawText: string,
  options: { fileName?: string; fallbackRole?: string } = {},
): ParsedResume {
  const lines = normalizeLines(rawText);
  const preamble: string[] = [];
  const sections: Record<SectionKey, string[]> = { summary: [], skills: [], experience: [], education: [], other: [] };
  let current: SectionKey | 'preamble' = 'preamble';
  for (const line of lines) {
    const header = sectionForHeader(line);
    if (header) {
      current = header;
      continue;
    }
    if (current === 'preamble') preamble.push(line);
    else sections[current].push(line);
  }

  const fullText = lines.join('\n');
  const emailMatch = fullText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const email = emailMatch?.[0];
  const phone = findPhone(preamble.join('\n')) ?? findPhone(lines.slice(0, 8).join('\n'));
  const linkedinMatch = fullText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/i);
  const githubMatch = fullText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_.-]+\/?/i);
  const cleanLink = (value?: string) => value?.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
  const linkedin = cleanLink(linkedinMatch?.[0]);
  const github = cleanLink(githubMatch?.[0]);

  let nameLine = '';
  let name = '';
  for (const line of preamble) {
    if (looksLikeName(line)) {
      nameLine = line;
      name = toTitleCase(line);
      break;
    }
  }

  const contactFree = preamble.filter((line) => line !== nameLine && !isContactLine(line) && !sectionForHeader(line));
  const headline = contactFree.find((line) =>
    line.length <= 70 && ROLE_WORD_RE.test(line) && line.split(/\s+/).length <= 9 && !DEGREE_RE.test(line),
  ) ?? '';

  let summary = cleanSpaces(sections.summary.join(' '));
  if (!summary) {
    const leftover = contactFree.filter((line) => line !== headline && !BULLET_RE.test(line));
    const candidate = cleanSpaces(leftover.join(' '));
    if (candidate.length >= 40) summary = candidate;
  }
  summary = summary.slice(0, 1000);

  const skills = extractSkills(sections.skills, fullText);
  let experience = sections.experience.length ? parseExperience(sections.experience) : [];
  if (!experience.length) {
    experience = parseExperience(lines, true);
  }
  const education = extractEducation(sections.education, lines);

  const latestRole = experience.find((job) => job.role)?.role ?? '';
  const role = cleanSpaces(headline || latestRole || options.fallbackRole || '');
  const fileName = cleanSpaces((options.fileName ?? '').replace(/[_-]+/g, ' '));
  const genericFile = !fileName || /^(resume|cv|curriculum vitae|document|untitled)$/i.test(fileName);
  const resumeName = (genericFile ? `${name || role || 'Imported'} Resume` : fileName).slice(0, 60);

  if (!skills.length && !experience.length && !summary) {
    throw new Error('Could not find resume sections in this file. Try a PDF or DOCX with selectable text.');
  }

  return {
    resume: {
      name: resumeName,
      role: role || 'Imported Resume',
      summary,
      skills,
      experience: experience.slice(0, 12),
      education,
    },
    profile: {
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      ...(github ? { github } : {}),
      ...(linkedin ? { linkedin } : {}),
    },
  };
}
