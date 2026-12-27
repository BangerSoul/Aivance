import { getSupabase } from './supabase';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { App as CapApp } from '@capacitor/app';
import { IS_FOSS } from './edition';

export interface AuthUser {
  id: string;
  email: string;
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const u = data.session?.user;
  if (!u || !u.email) return null;
  return { id: u.id, email: u.email };
}

export async function signInWithGoogle(): Promise<{ error?: string }> {
  const sb = getSupabase();
  if (!sb) return { error: 'Cloud not configured' };
  const scheme = IS_FOSS ? 'com.aivance.careeros.foss' : 'com.aivance.careeros';
  const redirectTo = Capacitor.isNativePlatform()
    ? `${scheme}://auth/callback`
    : `${window.location.origin}${window.location.pathname}#/auth/callback`;
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: Capacitor.isNativePlatform() },
  });
  if (error) return { error: error.message };
  if (Capacitor.isNativePlatform() && data?.url) {
    await Browser.open({ url: data.url });
  }
  return {};
}

export async function sendMagicLink(email: string): Promise<{ error?: string }> {
  const sb = getSupabase();
  if (!sb) return { error: 'Cloud not configured' };
  const scheme = IS_FOSS ? 'com.aivance.careeros.foss' : 'com.aivance.careeros';
  const redirectTo = Capacitor.isNativePlatform()
    ? `${scheme}://auth/callback`
    : `${window.location.origin}${window.location.pathname}#/auth/callback`;
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
  if (error) return { error: error.message };
  return {};
}

export async function verifyOtp(email: string, token: string): Promise<{ error?: string; user?: AuthUser }> {
  const sb = getSupabase();
  if (!sb) return { error: 'Cloud not configured' };
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) return { error: error.message };
  const u = data.user;
  if (!u || !u.email) return { error: 'No user returned' };
  return { user: { id: u.id, email: u.email } };
}

export async function signOut(): Promise<void> {
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
}

export function onAuthStateChange(cb: (user: AuthUser | null) => void): () => void {
  const sb = getSupabase();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_event, session) => {
    const u = session?.user;
    cb(u && u.email ? { id: u.id, email: u.email } : null);
  });
  return () => data.subscription.unsubscribe();
}

export async function handleOAuthCallback(url: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  // Supabase handles code exchange via detectSessionInUrl on web; on native, exchange manually.
  try {
    const u = new URL(url);
    const code = u.searchParams.get('code');
    if (code) await sb.auth.exchangeCodeForSession(code);
  } catch {
    /* noop */
  }
}

// Register native deep-link handler
export function registerDeepLinkHandler(cb: (url: string) => void): void {
  if (!Capacitor.isNativePlatform()) return;
  CapApp.addListener('appUrlOpen', (e) => {
    cb(e.url);
    void handleOAuthCallback(e.url);
  });
}