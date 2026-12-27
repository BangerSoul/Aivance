import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getCloudConfig } from './edition';

let client: SupabaseClient | null = null;
let clientKey: string | null = null;

export function getSupabase(): SupabaseClient | null {
  const cfg = getCloudConfig();
  if (!cfg) return null;
  const cacheKey = `${cfg.url}|${cfg.anonKey}`;
  if (client && clientKey === cacheKey) return client;
  client = createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  clientKey = cacheKey;
  return client;
}

export function resetSupabaseClient(): void {
  client = null;
  clientKey = null;
}
