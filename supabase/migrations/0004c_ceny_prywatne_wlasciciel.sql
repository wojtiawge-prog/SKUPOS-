-- SkupOS — migracja odtworzona 1:1 z SKUPOS-prod (supabase_migrations.schema_migrations)
-- wersja w bazie: 20261127093624  nazwa: ceny_prywatne_wlasciciel  (zastosowana w bazie, brakowała w repo — dryf naprawiony 2.12.2026, etap 5555)

create table if not exists public.ceny_prywatne (
  id uuid primary key,              -- id wiersza w cennik / wydania
  tabela text not null check (tabela in ('cennik','wydania')),
  firma_id uuid not null references public.firmy(id) on delete cascade,
  cena numeric not null,
  updated_at timestamptz not null default now()
);
alter table public.ceny_prywatne enable row level security;
create policy cp_sel on public.ceny_prywatne for select using (firma_id = my_firma() and my_rola() in ('owner','accountant'));
create policy cp_all on public.ceny_prywatne for all using (firma_id = my_firma() and my_rola() = 'owner') with check (firma_id = my_firma() and my_rola() = 'owner');

-- skopiuj obecne ceny zanim je wyczyścimy
insert into public.ceny_prywatne(id, tabela, firma_id, cena)
  select id, 'cennik', firma_id, cena_sprzedaz from public.cennik where cena_sprzedaz is not null and cena_sprzedaz <> 0
  on conflict (id) do nothing;
insert into public.ceny_prywatne(id, tabela, firma_id, cena)
  select id, 'wydania', firma_id, cena from public.wydania where cena is not null and cena <> 0
  on conflict (id) do nothing;

create or replace function public.chron_cene() returns trigger language plpgsql security definer set search_path to 'public'
as $$ declare v numeric; begin
  if TG_TABLE_NAME = 'cennik' then v := new.cena_sprzedaz; new.cena_sprzedaz := 0;
  else v := new.cena; new.cena := null; end if;
  if v is not null and v <> 0 and public.my_rola() = 'owner' then
    insert into public.ceny_prywatne(id, tabela, firma_id, cena, updated_at) values (new.id, TG_TABLE_NAME, new.firma_id, v, now())
    on conflict (id) do update set cena = excluded.cena, updated_at = now();
  end if;
  return new;
end $$;

-- wyczyść jawne kolumny (przed triggerem; zapisane już w ceny_prywatne)
update public.cennik set cena_sprzedaz = 0 where cena_sprzedaz <> 0;
update public.wydania set cena = null where cena is not null;

create trigger trg_chron_cennik before insert or update on public.cennik for each row execute function public.chron_cene();
create trigger trg_chron_wydania before insert or update on public.wydania for each row execute function public.chron_cene();
