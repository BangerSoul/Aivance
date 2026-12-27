-- Fix explicit grants for anon/authenticated roles and clear remaining security advisor warnings.
grant select on public.app_releases to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.applications, public.resumes, public.cover_letters, public.saved_searches, public.push_subscriptions to authenticated;
grant select on public.entitlements, public.ai_usage to authenticated;

alter function public.consume_ai_quota(text, text) set search_path = public;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
