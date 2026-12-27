import type { AIProvider, Settings } from '../types';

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

/**
 * Calls the configured remote AI provider. Returns null when no provider is
 * configured or the call fails, so callers can fall back to the local engine.
 */
export async function askRemoteAI(settings: Settings, system: string, user: string): Promise<string | null> {
  if (!isRemoteConfigured(settings)) return null;
  const info = providerInfo(settings.aiProvider);
  const model = settings.aiModel.trim() || info.model;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    if (settings.aiProvider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.aiKey.trim())}`;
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
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.aiProvider === 'ollama' ? {} : { Authorization: `Bearer ${settings.aiKey.trim()}` }),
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
