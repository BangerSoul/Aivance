import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { App as CapApp } from '@capacitor/app';
import { getSupabase } from './supabase';
import { IS_FOSS } from './edition';

export interface AuthUser {
  id: string;
  email: string;
}

function authRedirectUrl(): string {
  if (Capacitor.isNativePlatform()) {
    const scheme = IS_FOSS ? 'com.aivance.careeros.foss' : 'com.aivance.careeros';
    return `${scheme}://auth/callback`;
  }
  // Avoid `#/auth/callback` so OAuth `?code=` or `#access_token=` fragments don't collide with HashRouter.
  return `${window.location.origin}${window.location.pathname}`;
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const u = data.session?.user;
  return u?.email ? { id: u.id, email: u.email } : null;
}

export async function signInWithGoogle(): Promise<{ error?: string }> {
  const sb = getSupabase();
  if (!sb) return { error: 'Cloud not configured' };
  const isNative = Capacitor.isNativePlatform();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: authRedirectUrl(), skipBrowserRedirect: isNative },
  });
  if (error) return { error: error.message };
  if (isNative && data?.url) await Browser.open({ url: data.url });
  return {};
}

export async function sendMagicLink(email: string): Promise<{ error?: string }> {
  const sb = getSupabase();
  if (!sb) return { error: 'Cloud not configured' };
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: authRedirectUrl() },
  });
  return error ? { error: error.message } : {};
}

export async function verifyOtp(email: string, token: string): Promise<{ error?: string; user?: AuthUser }> {
  const sb = getSupabase();
  if (!sb) return { error: 'Cloud not configured' };
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) return { error: error.message };
  const u = data.user;
  return u?.email ? { user: { id: u.id, email: u.email } } : { error: 'No user returned' };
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
    cb(u?.email ? { id: u.id, email: u.email } : null);
  });
  return () => data.subscription.unsubscribe();
}

export async function handleOAuthCallback(url: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  try {
    const code = new URL(url).searchParams.get('code');
    if (code) await sb.auth.exchangeCodeForSession(code);
  } catch {
    /* ignore malformed deep links */
  }
}

export function registerDeepLinkHandler(cb: (url: string) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  let disposed = false;
  let removeFn: (() => Promise<void>) | undefined;
  CapApp.addListener('appUrlOpen', (e) => {
    void handleOAuthCallback(e.url);
    cb(e.url);
  })
    .then((handle) => {
      if (disposed) void handle.remove();
      else removeFn = () => handle.remove();
    })
    .catch(() => { /* optional on non-Android platforms */ });
  return () => {
    disposed = true;
    if (removeFn) void removeFn();
  };
}
