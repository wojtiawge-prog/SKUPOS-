-- 1.12.2026: funkcje wyzwalaczy nie mogą być wywoływane przez API (RPC); my_punkt tylko dla zalogowanych.
revoke all on function public.chron_cene() from public, anon, authenticated;
revoke all on function public.ustaw_punkt() from public, anon, authenticated;
revoke all on function public.my_punkt() from public, anon;
grant execute on function public.my_punkt() to authenticated;
