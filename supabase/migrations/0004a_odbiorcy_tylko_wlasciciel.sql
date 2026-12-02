-- SkupOS — migracja odtworzona 1:1 z SKUPOS-prod (supabase_migrations.schema_migrations)
-- wersja w bazie: 20261127063617  nazwa: odbiorcy_tylko_wlasciciel  (zastosowana w bazie, brakowała w repo — dryf naprawiony 2.12.2026, etap 5555)

alter policy ust_ins on public.ustawienia with check ((firma_id = my_firma()) and is_staff() and ((klucz <> all (array['sk_co_v2','sk_perms_v2','sk_buyers_v1'])) or (my_rola() = 'owner'::rola)));
alter policy ust_upd on public.ustawienia using ((firma_id = my_firma()) and is_staff() and ((klucz <> all (array['sk_co_v2','sk_perms_v2','sk_buyers_v1'])) or (my_rola() = 'owner'::rola)));
alter policy ust_sel on public.ustawienia using ((firma_id = my_firma()) and ((is_staff() and (klucz <> 'sk_buyers_v1' or my_rola() = 'owner'::rola)) or ((my_rola() = 'client'::rola) and (klucz = any (array['sk_mat_v2','sk_co_v2'])))));
