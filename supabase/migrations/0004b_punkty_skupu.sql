-- SkupOS — migracja odtworzona 1:1 z SKUPOS-prod (supabase_migrations.schema_migrations)
-- wersja w bazie: 20261127063831  nazwa: punkty_skupu  (zastosowana w bazie, brakowała w repo — dryf naprawiony 2.12.2026, etap 5555)

create table if not exists public.punkty (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmy(id) on delete cascade,
  nazwa text not null,
  adres text,
  aktywny boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.punkty enable row level security;
alter table public.profile add column if not exists punkt_id uuid references public.punkty(id) on delete set null;
alter table public.transakcje add column if not exists punkt_id uuid references public.punkty(id) on delete set null;
alter table public.wydania add column if not exists punkt_id uuid references public.punkty(id) on delete set null;
create index if not exists transakcje_punkt_idx on public.transakcje(punkt_id);
create index if not exists wydania_punkt_idx on public.wydania(punkt_id);

create or replace function public.my_punkt() returns uuid language sql stable security definer set search_path to 'public'
as $$ select punkt_id from public.profile where id = auth.uid() $$;

create policy punkty_sel on public.punkty for select using (firma_id = my_firma() and is_staff());
create policy punkty_ins on public.punkty for insert with check (firma_id = my_firma() and my_rola() = 'owner'::rola);
create policy punkty_upd on public.punkty for update using (firma_id = my_firma() and my_rola() = 'owner'::rola);

-- pracownik przypisany do punktu: nowe przyjęcia/wydania automatycznie w jego punkcie
create or replace function public.ustaw_punkt() returns trigger language plpgsql security definer set search_path to 'public'
as $$ declare mp uuid; begin
  mp := public.my_punkt();
  if mp is not null then new.punkt_id := mp; end if;
  return new;
end $$;
create trigger trg_punkt_tx before insert on public.transakcje for each row execute function public.ustaw_punkt();
create trigger trg_punkt_wyd before insert on public.wydania for each row execute function public.ustaw_punkt();

-- widoczność: przypisany pracownik widzi tylko swój punkt (i stare dane bez punktu); właściciel/kierownik/księgowa wszystko
alter policy tx_sel on public.transakcje using ((firma_id = my_firma()) and (my_rola() = any (array['owner'::rola,'operator'::rola,'pracownik'::rola,'accountant'::rola])) and (my_punkt() is null or my_rola() in ('owner','accountant') or punkt_id is null or punkt_id = my_punkt()));
alter policy poz_sel on public.pozycje using ((firma_id = my_firma()) and (my_rola() = any (array['owner'::rola,'operator'::rola,'pracownik'::rola,'accountant'::rola])) and (my_punkt() is null or my_rola() in ('owner','accountant') or exists (select 1 from public.transakcje t where t.id = pozycje.transakcja_id)));
alter policy wyd_sel on public.wydania using ((firma_id = my_firma()) and is_staff() and (my_punkt() is null or my_rola() in ('owner','accountant') or punkt_id is null or punkt_id = my_punkt()));
