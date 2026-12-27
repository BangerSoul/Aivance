const DEFAULT_APP_URL = 'http://127.0.0.1:4173/';

const $ = (id) => document.getElementById(id);

function setStatus(text, kind = '') {
  const el = $('status');
  el.textContent = text;
  el.className = `status ${kind}`;
}

function normalizeBaseUrl(value) {
  let raw = String(value || '').trim();
  if (!raw) return '';
  if (!/^https?:\/\//i.test(raw)) raw = `http://${raw}`;
  try {
    const parsed = new URL(raw);
    if (!/^https?:$/.test(parsed.protocol)) return '';
    let path = parsed.pathname || '/';
    if (!path.endsWith('/')) path += '/';
    return `${parsed.origin}${path}`;
  } catch {
    return '';
  }
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function extractJobFromPage() {
  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();
  const out = { role: '', company: '', location: '', url: location.href };
  const meta = (selector) => clean(document.querySelector(selector)?.getAttribute('content') || '');
  const SITE_RE = /^(linkedin|indeed|glassdoor|naukri|wellfound|internshala|handshake|ziprecruiter|monster|greenhouse|lever|workday|smartrecruiters|ashby|jobicy|remotive|arbeitnow)(\s|\.|$)/i;

  let posting = null;
  for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(el.textContent || '');
      const items = Array.isArray(data) ? data : Array.isArray(data?.['@graph']) ? data['@graph'] : [data];
      for (const item of items) {
        const type = Array.isArray(item?.['@type']) ? item['@type'].join(' ') : String(item?.['@type'] || '');
        if (/JobPosting/i.test(type)) {
          posting = item;
          break;
        }
      }
    } catch {
      /* ignore malformed JSON-LD */
    }
    if (posting) break;
  }

  if (posting) {
    out.role = clean(posting.title);
    const org = posting.hiringOrganization;
    out.company = clean(typeof org === 'string' ? org : org?.name);
    if (posting.url) out.url = String(posting.url);
    const locs = Array.isArray(posting.jobLocation) ? posting.jobLocation : posting.jobLocation ? [posting.jobLocation] : [];
    out.location = locs
      .map((loc) => {
        if (typeof loc === 'string') return loc;
        const address = loc?.address || {};
        if (typeof address === 'string') return address;
        return [address.addressLocality, address.addressRegion, address.addressCountry].filter(Boolean).join(', ');
      })
      .map(clean)
      .filter(Boolean)
      .join(' / ');
  }

  const pageTitle = clean(meta('meta[property="og:title"]') || document.title);
  const siteName = clean(meta('meta[property="og:site_name"]'));
  const parts = pageTitle
    .split(/\s*[|•·–—]\s*|\s+-\s+/)
    .map(clean)
    .filter(Boolean)
    .filter((part) => !SITE_RE.test(part) && !/^(jobs?|careers?|hiring|job search|job board|job posting)$/i.test(part));

  if (!out.role) {
    if (parts.length && /\bat\b/i.test(parts[0])) {
      const match = parts[0].match(/^(.+?)\s+at\s+(.+)$/i);
      if (match) {
        out.role = clean(match[1]);
        if (!out.company) out.company = clean(match[2]);
      }
    }
    if (!out.role) out.role = clean(parts[0] || pageTitle);
    if (!out.company && parts[1]) out.company = clean(parts[1]);
  }

  if (!out.company) out.company = siteName || clean(location.hostname.replace(/^www\./, ''));
  if (out.company && SITE_RE.test(out.company)) out.company = '';
  return out;
}

async function prefillFromPage() {
  const tab = await getActiveTab();
  if (!tab?.id || !/^https?:\/\//i.test(tab.url || '')) {
    setStatus('Open a job page in this tab, then open this popup.', 'warn');
    return;
  }
  $('url').value = tab.url || '';
  try {
    const results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractJobFromPage });
    const data = results?.[0]?.result;
    if (!data) return;
    $('role').value = data.role || '';
    $('company').value = data.company || '';
    $('location').value = data.location || '';
    $('url').value = data.url || tab.url || '';
  } catch {
    setStatus('Could not read this page. Fill the fields manually.', 'warn');
  }
}

async function save() {
  const base = normalizeBaseUrl($('appUrl').value);
  if (!base) {
    setStatus('Enter a valid AiVance address first.', 'error');
    return;
  }
  const role = $('role').value.trim();
  const company = $('company').value.trim();
  const location = $('location').value.trim();
  const url = $('url').value.trim();
  if (!role && !company && !url) {
    setStatus('Add a role, company, or job URL.', 'error');
    return;
  }

  const params = new URLSearchParams({ capture: '1', from: 'extension' });
  if (role) params.set('role', role);
  if (company) params.set('company', company);
  if (location) params.set('location', location);
  if (url) params.set('url', url);
  const target = `${base}#/pipeline?${params.toString()}`;

  await chrome.storage.local.set({ aivanceUrl: base });

  const tabs = await chrome.tabs.query({});
  const existing = tabs.find((tab) => tab.id && typeof tab.url === 'string' && tab.url.startsWith(base));
  if (existing?.id) {
    await chrome.tabs.update(existing.id, { url: target, active: true });
    if (typeof existing.windowId === 'number') {
      try { await chrome.windows.update(existing.windowId, { focused: true }); } catch { /* window may be gone */ }
    }
  } else {
    await chrome.tabs.create({ url: target });
  }
  setStatus('Saved to AiVance as Applied.', 'ok');
}

document.addEventListener('DOMContentLoaded', async () => {
  const stored = await chrome.storage.local.get('aivanceUrl');
  $('appUrl').value = stored.aivanceUrl || DEFAULT_APP_URL;
  $('save').addEventListener('click', () => {
    save().catch((err) => setStatus(`Could not save: ${err.message}`, 'error'));
  });
  $('appUrl').addEventListener('change', async () => {
    const base = normalizeBaseUrl($('appUrl').value);
    if (base) {
      $('appUrl').value = base;
      await chrome.storage.local.set({ aivanceUrl: base });
    }
  });
  await prefillFromPage();
});
