-- SkupOS — migracja odtworzona 1:1 z SKUPOS-prod (supabase_migrations.schema_migrations)
-- wersja w bazie: 20261201154943  nazwa: 0006_hardening_funkcje  (zastosowana w bazie, brakowała w repo — dryf naprawiony 2.12.2026, etap 5555)

-- Funkcje wyzwalaczy nie mają być wywoływalne przez API (RPC). Wyzwalacze działają dalej (EXECUTE nie jest sprawdzane przy odpaleniu wyzwalacza).
revoke all on function public.chron_cene() from public, anon, authenticated;
revoke all on function public.ustaw_punkt() from public, anon, authenticated;
-- my_punkt: tylko zalogowani (używana w RLS)
revoke all on function public.my_punkt() from public, anon;
grant execute on function public.my_punkt() to authenticated;
