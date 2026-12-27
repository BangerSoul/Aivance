import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getCloudConfig } from './edition';

let client: SupabaseClient | null = null;
let clientUrl: string | null = null;

export function getSupabase(): SupabaseClient | null {
  const cfg = getCloudConfig();
  if (!cfg) return null;
  if (client && clientUrl === cfg.url) return client;
  client = createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  clientUrl = cfg.url;
  return client;
}

export function hasSupabase(): boolean {
  return getSupabase() !== null;
}