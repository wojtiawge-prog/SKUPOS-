-- SkupOS — migracja odtworzona 1:1 z SKUPOS-prod (supabase_migrations.schema_migrations)
-- wersja w bazie: 20261127093655  nazwa: chron_cene_upsert_fix  (zastosowana w bazie, brakowała w repo — dryf naprawiony 2.12.2026, etap 5555)

create or replace function public.chron_cene() returns trigger language plpgsql security definer set search_path to 'public'
as $$ declare v numeric; rid uuid; ex uuid; begin
  if TG_TABLE_NAME = 'cennik' then v := new.cena_sprzedaz; new.cena_sprzedaz := 0;
  else v := new.cena; new.cena := null; end if;
  rid := new.id;
  -- upsert po (firma_id, app_id): przy INSERT … ON CONFLICT nowe id jest tymczasowe → użyj id istniejącego wiersza
  if TG_OP = 'INSERT' and new.app_id is not null then
    if TG_TABLE_NAME = 'cennik' then select id into ex from public.cennik where firma_id = new.firma_id and app_id = new.app_id;
    else select id into ex from public.wydania where firma_id = new.firma_id and app_id = new.app_id; end if;
    if ex is not null then rid := ex; end if;
  end if;
  if v is not null and v <> 0 and public.my_rola() = 'owner' then
    insert into public.ceny_prywatne(id, tabela, firma_id, cena, updated_at) values (rid, TG_TABLE_NAME, new.firma_id, v, now())
    on conflict (id) do update set cena = excluded.cena, updated_at = now();
  end if;
  return new;
end $$;
