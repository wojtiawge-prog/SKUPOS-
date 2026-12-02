-- 0008 (2.12.2026): uprawnienia tabel — bez kasowania danych.
-- 1) Tabela punkty powstała w bazie po grancie „all tables” z 0001, więc zalogowani nie mieli
--    SELECT/INSERT/UPDATE („permission denied for table punkty” przy dodawaniu punktu).
--    RLS (punkty_sel / punkty_ins / punkty_upd) dalej pilnuje: widzi personel firmy, zmienia tylko właściciel.
--    DELETE celowo NIE — punkt się archiwizuje (aktywny = false), bo wiszą na nim przyjęcia.
grant select, insert, update on public.punkty to authenticated;
revoke all on public.punkty from anon;

-- 2) TRUNCATE omija RLS i wyzwalacze wierszowe (w tym zakaz kasowania przyjęć).
--    Aplikacja nigdy go nie używa — zabieramy go rolom klienta na wszystkich tabelach.
revoke truncate on all tables in schema public from anon, authenticated;
-- i na przyszłe tabele tworzone przez postgres
alter default privileges in schema public revoke truncate on tables from anon, authenticated;
