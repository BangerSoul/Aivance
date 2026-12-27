import type { AIProvider, Settings } from '../types';
import { getSupabase } from './supabase';
import { getCloudConfig } from './edition';
import { loadLocalQuota, canUseManagedAI } from './entitlements';

export interface ProviderInfo {
  id: AIProvider;
  label: string;
  hint: string;
  model: string;
  baseUrl: string;
  needsKey: boolean;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: 'local', label: 'Built-in Local Engine', hint: 'Zero-key, fully offline. Rule-based matching and drafting.', model: 'aivance-local', baseUrl: '', needsKey: false },
  { id: 'groq', label: 'Groq (Llama 3.3 70B)', hint: 'Ultra-fast inference via an OpenAI-compatible endpoint.', model: 'llama-3.3-70b-versatile', baseUrl: 'https://api.groq.com/openai/v1', needsKey: true },
  { id: 'gemini', label: 'Google Gemini (2.0 Flash)', hint: 'Multimodal JD parsing and drafting.', model: 'gemini-2.0-flash', baseUrl: '', needsKey: true },
  { id: 'openai', label: 'OpenAI (GPT-4o mini)', hint: 'Precision drafting for letters and coaching.', model: 'gpt-4o-mini', baseUrl: 'https://api.openai.com/v1', needsKey: true },
  { id: 'ollama', label: 'Ollama / LM Studio (Local)', hint: 'OpenAI-compatible local server. No cloud key needed.', model: 'llama3.2', baseUrl: 'http://localhost:11434/v1', needsKey: false },
];

export const providerInfo = (id: AIProvider) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];

export function isRemoteConfigured(s: Settings): boolean {
  if (s.aiProvider === 'local') return false;
  const info = providerInfo(s.aiProvider);
  if (info.needsKey && !s.aiKey.trim()) return false;
  return true;
}

export async function askRemoteAI(settings: Settings, system: string, user: string): Promise<string | null> {
  if (!isRemoteConfigured(settings)) return null;
  const info = providerInfo(settings.aiProvider);
  const model = settings.aiModel.trim() || info.model;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    if (settings.aiProvider === 'gemini') {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(settings.aiKey.trim());
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { temperature: 0.6, maxOutputTokens: 700 },
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
      return text.trim() || null;
    }
    const base = (settings.aiProvider === 'ollama' ? settings.aiBaseUrl.trim() || info.baseUrl : info.baseUrl).replace(/\/+$/, '');
    const res = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.aiProvider === 'ollama' ? {} : { Authorization: 'Bearer ' + settings.aiKey.trim() }),
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.6,
        max_tokens: 700,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content ?? '';
    return String(text).trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Managed cloud AI via Supabase edge function
export async function askManagedAI(
  task: string,
  system: string,
  user: string,
  applicationKey: string,
): Promise<{ text: string | null; quota?: any; error?: string }> {
  const sb = getSupabase();
  const cfg = getCloudConfig();
  if (!sb || !cfg) return { text: null, error: 'Cloud not configured' };
  const q = loadLocalQuota();
  if (!canUseManagedAI(q, applicationKey)) {
    return { text: null, error: 'QUOTA_EXCEEDED' };
  }
  try {
    const { data: sessionData } = await sb.auth.getSession();
    const token = sessionData.session?.access_token;
    const res = await fetch(cfg.url + '/functions/v1/ai-proxy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        apikey: cfg.anonKey,
      },
      body: JSON.stringify({ task, system, user, applicationKey }),
    });
    if (res.status === 402) return { text: null, error: 'QUOTA_EXCEEDED' };
    if (!res.ok) return { text: null, error: 'HTTP ' + res.status };
    const data = await res.json();
    if (data?.quota) {
      // sync local quota
      const lq = loadLocalQuota();
      if (!lq.applicationKeys.includes(applicationKey)) {
        const nq = { ...lq, applicationKeys: [...lq.applicationKeys, applicationKey] };
        // save via entitlements helper by re-importing? Use localStorage directly:
        try { localStorage.setItem('aivance.quota', JSON.stringify(nq)); } catch { /* noop */ }
      }
    }
    return { text: data?.text ?? null, quota: data?.quota };
  } catch {
    return { text: null, error: 'Network error' };
  }
}

export async function rewriteBullet(settings: Settings, bullet: string, role: string): Promise<string> {
  const system = 'You rewrite resume bullets to be impactful, concise, and metric-driven. Return only the rewritten bullet.';
  const user = 'Role: ' + role + '\\nBullet: ' + bullet;
  if (settings.advancedAiEnabled && isRemoteConfigured(settings)) {
    const t = await askRemoteAI(settings, system, user);
    if (t) return t;
  }
  // local fallback
  return bullet.trim().replace(/^[-•]\s*/, '') + ' (impact-focused)';
}

export async function draftFollowUpMessage(settings: Settings, company: string, role: string): Promise<string> {
  const system = 'Draft a polite, short recruiter follow-up message (email/LinkedIn). Return only the message.';
  const user = 'Company: ' + company + '\\nRole: ' + role;
  if (settings.advancedAiEnabled && isRemoteConfigured(settings)) {
    const t = await askRemoteAI(settings, system, user);
    if (t) return t;
  }
  return 'Hi, I hope you are well. I am following up on my application for ' + role + ' at ' + company + '. I remain very interested and would welcome any update. Thank you!';
}