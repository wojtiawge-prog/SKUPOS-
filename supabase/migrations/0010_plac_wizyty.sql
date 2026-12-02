-- SkupOS — 0010: „Plac” — karta wizyty auta, ważenia przypięte do karty, biblioteka tar, jedna wypłata na kartę.
-- Etap 101 (3.12.2026). Bez DROP i bez kasowania danych (tylko nowe tabele, kolumny, funkcje i reguły).
-- NIE zastosowana na SKUPOS-prod — czeka na „potwierdzam 0010”.
--
-- Zasada: każde auto na placu ma JEDNĄ otwartą kartę wizyty, każde ważenie MUSI trafić do konkretnej karty,
-- kasa wypłaca kartę raz (jedno FPO/KPO). Pilnuje tego baza, nie tylko aplikacja:
--   • ważenie bez karty albo do karty zamkniętej → odrzucone;
--   • zapisanej wagi pracownik nie zmieni; „Cofnij” tylko autor i tylko chwilę po zapisie;
--   • korekta tylko kierownik/właściciel, zawsze z powodem (ślad w dzienniku);
--   • cena ponad cennik powyżej limitu (domyślnie 3%) bez powodu → odrzucona; cenę z cennika bierze baza, nie telefon;
--   • zdjęcie obowiązkowe wg ustawień właściciela (domyślnie: kabina przy brutto i tarze, kolory zawsze);
--   • druga wypłata tej samej karty → odrzucona.

-- 1) Ustawienia placu (właściciel): {"zdjecia":"kolory|zawsze|kwota|nigdy","zdjecia_kwota":500,"kabina":true,"limit_pct":3,"tara_odch":50,"alert_min":40}
alter table public.firmy add column if not exists plac_ustawienia jsonb not null default '{}'::jsonb;

create or replace function public.plac_ust(p_firma uuid, k text, dflt text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select plac_ustawienia ->> k from public.firmy where id = p_firma), dflt)
$$;
revoke all on function public.plac_ust(uuid, text, text) from public, anon, authenticated;

-- 2) Karta wizyty
create table if not exists public.wizyty (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmy(id) on delete cascade,
  punkt_id uuid references public.punkty(id),
  app_id text,
  numer int check (numer between 1 and 99),
  kolor int not null default 0 check (kolor between 0 and 15),
  tablica text,
  typ text not null check (typ in ('stal','kolor','oba')),
  status text not null default 'otwarta' check (status in ('otwarta','do_wyplaty','wyplacona','anulowana')),
  klient_id uuid references public.klienci(id),
  transakcja_id uuid references public.transakcje(id),
  utworzyl uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  do_kasy_at timestamptz,
  wyplacono_at timestamptz,
  powod_anulowania text,
  unique (firma_id, app_id)
);
create index if not exists wizyty_firma_status on public.wizyty(firma_id, status, created_at desc);
create index if not exists wizyty_tablica on public.wizyty(firma_id, tablica);
-- numer 1–99 unikalny wśród aut NA PLACU w danym punkcie (po wypłacie numer wraca do puli)
create unique index if not exists wizyty_numer_na_placu on public.wizyty(firma_id, coalesce(punkt_id, '00000000-0000-0000-0000-000000000000'::uuid), numer)
  where status in ('otwarta','do_wyplaty');
alter table public.wizyty enable row level security;

-- 3) Biblioteka tar pojemników (kosze, skrzynie, big-bagi)
create table if not exists public.tary_pojemnikow (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmy(id) on delete cascade,
  punkt_id uuid references public.punkty(id),
  app_id text,
  nazwa text not null,
  tara numeric(10,1) not null check (tara >= 0 and tara < 5000),
  aktywny boolean not null default true,
  unique (firma_id, app_id)
);
alter table public.tary_pojemnikow enable row level security;

-- 4) Ważenia (każde przypięte do karty)
create table if not exists public.wazenia (
  id uuid primary key default gen_random_uuid(),
  firma_id uuid not null references public.firmy(id) on delete cascade,
  wizyta_id uuid not null references public.wizyty(id),
  app_id text,
  rodzaj text not null check (rodzaj in ('brutto','tara','kolor')),
  towar_id uuid references public.cennik(id),
  nazwa text,
  masa numeric(12,1) not null check (masa > 0),                 -- odczyt wagi (z pojemnikiem)
  tara_pojemnika numeric(10,1) not null default 0 check (tara_pojemnika >= 0),
  pojemnik_id uuid references public.tary_pojemnikow(id),
  z_brutto boolean not null default false,                      -- kolor był na aucie przy ważeniu brutto (odejmuje się od stali)
  cena numeric(10,2) check (cena is null or cena >= 0),
  cena_cennik numeric(10,2),                                    -- ustawia baza z cennika
  powod_ceny text,
  zdjecie text,                                                 -- ścieżka w Storage „dowody/<firma>/plac/…”
  utworzyl uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  korekta_powod text,
  korygowal uuid references auth.users(id),
  korygowano_at timestamptz,
  unique (firma_id, app_id),
  check (rodzaj <> 'kolor' or masa > tara_pojemnika)
);
create index if not exists wazenia_wizyta on public.wazenia(wizyta_id);
alter table public.wazenia enable row level security;

-- 5) Pozycje dokumentu: skąd wzięła się masa (brutto, tara, tara pojemnika, odciąg) + karta wizyty przy przyjęciu
alter table public.pozycje add column if not exists brutto numeric(12,1);
alter table public.pozycje add column if not exists tara numeric(12,1);
alter table public.pozycje add column if not exists tara_pojemnika numeric(10,1);
alter table public.pozycje add column if not exists odciag numeric(12,1);
alter table public.transakcje add column if not exists wizyta_id uuid references public.wizyty(id);
create unique index if not exists transakcje_jedna_wyplata on public.transakcje(wizyta_id) where wizyta_id is not null and not anulowana;

-- 6) Karta: punkt pracownika z profilu, numer = najniższy wolny (atomowo, dwa telefony nie dostaną tego samego)
create or replace function public.wizyta_przed_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare pk uuid; n int;
begin
  if new.firma_id is distinct from public.my_firma() then raise exception 'Karta spoza firmy'; end if;
  pk := public.my_punkt();
  if pk is not null then new.punkt_id := pk; end if;
  if new.punkt_id is not null and not exists (select 1 from public.punkty where id = new.punkt_id and firma_id = new.firma_id) then
    raise exception 'Punkt spoza firmy';
  end if;
  new.status := 'otwarta'; new.transakcja_id := null; new.wyplacono_at := null; new.do_kasy_at := null;
  new.tablica := nullif(upper(regexp_replace(coalesce(new.tablica, ''), '\s', '', 'g')), '');
  perform pg_advisory_xact_lock(hashtext(new.firma_id::text || coalesce(new.punkt_id::text, '')));
  if new.numer is null or exists (select 1 from public.wizyty w where w.firma_id = new.firma_id and w.punkt_id is not distinct from new.punkt_id
                                   and w.numer = new.numer and w.status in ('otwarta','do_wyplaty')) then
    select min(g) into n from generate_series(1, 99) g
     where not exists (select 1 from public.wizyty w where w.firma_id = new.firma_id and w.punkt_id is not distinct from new.punkt_id
                        and w.numer = g and w.status in ('otwarta','do_wyplaty'));
    if n is null then raise exception 'Na placu jest już 99 aut — wypłać albo zamknij karty'; end if;
    new.numer := n;
  end if;
  return new;
end $$;
create trigger trg_wizyta_insert before insert on public.wizyty for each row execute function public.wizyta_przed_insert();

-- zmiany karty: otwarta ↔ do_wyplaty, tablica/typ; „wypłacona” ustawia tylko wypłata (wyzwalacz przyjęcia); wypłaconej nie ruszamy
create or replace function public.wizyta_przed_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status in ('wyplacona','anulowana') then raise exception 'Karta jest zamknięta — zmiany niemożliwe'; end if;
  if new.firma_id <> old.firma_id or new.punkt_id is distinct from old.punkt_id or new.numer <> old.numer or new.utworzyl <> old.utworzyl or new.created_at <> old.created_at then
    raise exception 'Tych pól karty nie zmienia się';
  end if;
  if new.status = 'wyplacona' and coalesce(current_setting('skupos.wyplata', true), '') <> '1' then
    raise exception 'Kartę zamyka tylko wypłata w kasie';
  end if;
  if new.status = 'anulowana' and (not public.is_manager() or coalesce(trim(new.powod_anulowania), '') = '') then
    raise exception 'Kartę anuluje kierownik albo właściciel, z powodem';
  end if;
  if new.status = 'do_wyplaty' and old.status <> 'do_wyplaty' then new.do_kasy_at := now(); end if;
  if new.status = 'otwarta' then new.do_kasy_at := null; end if;
  new.tablica := nullif(upper(regexp_replace(coalesce(new.tablica, ''), '\s', '', 'g')), '');
  return new;
end $$;
create trigger trg_wizyta_update before update on public.wizyty for each row execute function public.wizyta_przed_update();

-- 7) Ważenie: tylko do otwartej karty swojej firmy; cena z cennika z bazy; limit ponad cennik; zdjęcie wg ustawień
create or replace function public.wazenie_przed_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare w record; cc numeric; lim numeric; tryb text; kw numeric; kab boolean;
begin
  select * into w from public.wizyty where id = new.wizyta_id;
  if w.id is null or w.firma_id <> public.my_firma() then raise exception 'Ważenie musi trafić do karty auta na placu'; end if;
  if w.status not in ('otwarta','do_wyplaty') then raise exception 'Karta nr % jest już zamknięta — ważenie odrzucone', w.numer; end if;
  if public.my_punkt() is not null and w.punkt_id is distinct from public.my_punkt() then raise exception 'Karta z innego punktu'; end if;
  new.firma_id := w.firma_id; new.utworzyl := auth.uid(); new.created_at := now();
  new.korekta_powod := null; new.korygowal := null; new.korygowano_at := null;
  if new.rodzaj = 'tara' then new.cena := null; new.towar_id := null; end if;
  if new.rodzaj <> 'kolor' then new.tara_pojemnika := 0; new.pojemnik_id := null; new.z_brutto := false; end if;
  if new.pojemnik_id is not null then
    select tara into new.tara_pojemnika from public.tary_pojemnikow where id = new.pojemnik_id and firma_id = w.firma_id;
    if new.tara_pojemnika is null then raise exception 'Pojemnik spoza firmy'; end if;
  end if;
  if new.rodzaj in ('brutto','kolor') and new.towar_id is not null then
    select cena_skup into cc from public.cennik where id = new.towar_id and firma_id = w.firma_id;
    new.cena_cennik := cc;
    lim := coalesce(public.plac_ust(w.firma_id, 'limit_pct', '3'), '3')::numeric;
    if cc is not null and cc > 0 and new.cena is not null and new.cena > round(cc * (1 + lim / 100), 2) and coalesce(trim(new.powod_ceny), '') = '' then
      raise exception 'Cena % zł/kg jest ponad cennik (% zł/kg) o więcej niż % proc. — podaj powód', new.cena, cc, lim;
    end if;
  end if;
  tryb := public.plac_ust(w.firma_id, 'zdjecia', 'kolory');
  kw := coalesce(public.plac_ust(w.firma_id, 'zdjecia_kwota', '500'), '500')::numeric;
  kab := coalesce(public.plac_ust(w.firma_id, 'kabina', 'true'), 'true')::boolean;
  if coalesce(new.zdjecie, '') = '' and (
       (kab and new.rodzaj in ('brutto','tara'))
    or (tryb = 'zawsze')
    or (tryb = 'kolory' and new.rodzaj = 'kolor')
    or (tryb = 'kwota' and new.rodzaj = 'kolor' and (new.masa - new.tara_pojemnika) * coalesce(new.cena, 0) >= kw)
  ) then
    raise exception 'Zdjęcie obowiązkowe przy tym ważeniu (ustawienia właściciela)';
  end if;
  if new.zdjecie is not null and split_part(new.zdjecie, '/', 1) <> w.firma_id::text then raise exception 'Zdjęcie spoza firmy'; end if;
  -- nowe ważenie wraca kartę z kolejki kasy na plac
  if w.status = 'do_wyplaty' then perform set_config('skupos.wazenie', '1', true); update public.wizyty set status = 'otwarta' where id = w.id; end if;
  return new;
end $$;
create trigger trg_wazenie_insert before insert on public.wazenia for each row execute function public.wazenie_przed_insert();

-- korekta: tylko kierownik/właściciel (RLS), zawsze z powodem; tylko masa, cena i powód ceny; karta niewypłacona
create or replace function public.wazenie_przed_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  select status into st from public.wizyty where id = old.wizyta_id;
  if st not in ('otwarta','do_wyplaty') then raise exception 'Karta jest już wypłacona — korekta niemożliwa'; end if;
  if not public.is_manager() then raise exception 'Korektę wagi robi tylko kierownik albo właściciel'; end if;
  if coalesce(trim(new.korekta_powod), '') = '' then raise exception 'Korekta wymaga powodu'; end if;
  if new.wizyta_id <> old.wizyta_id or new.rodzaj <> old.rodzaj or new.firma_id <> old.firma_id or new.utworzyl <> old.utworzyl
     or new.created_at <> old.created_at or new.zdjecie is distinct from old.zdjecie then
    raise exception 'Tych pól ważenia nie zmienia się';
  end if;
  new.korygowal := auth.uid(); new.korygowano_at := now();
  return new;
end $$;
create trigger trg_wazenie_update before update on public.wazenia for each row execute function public.wazenie_przed_update();

-- „Cofnij”: tylko autor, do 45 s po zapisie (30 s w aplikacji + zapas na synchronizację), karta niewypłacona
create or replace function public.wazenie_przed_delete() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  select status into st from public.wizyty where id = old.wizyta_id;
  if st not in ('otwarta','do_wyplaty') then raise exception 'Karta jest już wypłacona — ważenia nie cofniesz'; end if;
  if old.utworzyl is distinct from auth.uid() or old.created_at < now() - interval '45 seconds' then
    raise exception 'Cofnąć ważenie można tylko chwilę po zapisie — potem korekta u kierownika';
  end if;
  return old;
end $$;
create trigger trg_wazenie_delete before delete on public.wazenia for each row execute function public.wazenie_przed_delete();

-- 8) Wypłata = przyjęcie (FPO/KPO) z kartą: karta musi być na placu; po zapisie karta zamknięta. Drugiej wypłaty nie ma.
create or replace function public.wyplata_karty() returns trigger
language plpgsql security definer set search_path = public as $$
declare w record;
begin
  if new.wizyta_id is null then return new; end if;
  select * into w from public.wizyty where id = new.wizyta_id for update;
  if w.id is null or w.firma_id <> new.firma_id then raise exception 'Karta spoza firmy'; end if;
  if w.status not in ('otwarta','do_wyplaty') then raise exception 'Karta nr % jest już wypłacona — druga wypłata niemożliwa', w.numer; end if;
  return new;
end $$;
create trigger trg_wyplata_karty before insert on public.transakcje for each row execute function public.wyplata_karty();

create or replace function public.zamknij_karte() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.wizyta_id is null then return new; end if;
  perform set_config('skupos.wyplata', '1', true);
  update public.wizyty set status = 'wyplacona', transakcja_id = new.id, klient_id = coalesce(new.klient_id, klient_id), wyplacono_at = now()
   where id = new.wizyta_id;
  perform set_config('skupos.wyplata', '', true);
  return new;
end $$;
create trigger trg_zamknij_karte after insert on public.transakcje for each row execute function public.zamknij_karte();

-- 9) Dziennik zmian (kto, co, przed/po) — tak jak przyjęcia
create trigger trg_dz_wizyty after insert or update on public.wizyty for each row execute function public.zapisz_dziennik();
create trigger trg_dz_wazenia after insert or update or delete on public.wazenia for each row execute function public.zapisz_dziennik();
create trigger trg_dz_tary after insert or update on public.tary_pojemnikow for each row execute function public.zapisz_dziennik();

-- 10) Uprawnienia (RLS). Kasa/plac: właściciel, kierownik, pracownik; księgowa tylko odczyt. Pracownik punktu widzi swój punkt.
grant select, insert, update on public.wizyty, public.tary_pojemnikow to authenticated;
grant select, insert, update, delete on public.wazenia to authenticated;
revoke all on public.wizyty, public.wazenia, public.tary_pojemnikow from anon;

create policy wiz_sel on public.wizyty for select using (firma_id = public.my_firma() and public.my_rola() in ('owner','operator','pracownik','accountant')
  and (public.my_punkt() is null or public.my_rola() in ('owner','accountant') or punkt_id is null or punkt_id = public.my_punkt()));
create policy wiz_ins on public.wizyty for insert with check (firma_id = public.my_firma() and public.my_rola() in ('owner','operator','pracownik') and utworzyl = auth.uid());
create policy wiz_upd on public.wizyty for update using (firma_id = public.my_firma() and public.my_rola() in ('owner','operator','pracownik')
  and (public.my_punkt() is null or public.my_rola() = 'owner' or punkt_id = public.my_punkt()));

create policy waz_sel on public.wazenia for select using (firma_id = public.my_firma() and public.my_rola() in ('owner','operator','pracownik','accountant')
  and exists (select 1 from public.wizyty w where w.id = wizyta_id));
create policy waz_ins on public.wazenia for insert with check (firma_id = public.my_firma() and public.my_rola() in ('owner','operator','pracownik'));
create policy waz_upd on public.wazenia for update using (firma_id = public.my_firma() and public.is_manager());
create policy waz_del on public.wazenia for delete using (firma_id = public.my_firma() and utworzyl = auth.uid());

create policy tary_sel on public.tary_pojemnikow for select using (firma_id = public.my_firma() and public.is_staff());
create policy tary_ins on public.tary_pojemnikow for insert with check (firma_id = public.my_firma() and public.is_manager());
create policy tary_upd on public.tary_pojemnikow for update using (firma_id = public.my_firma() and public.is_manager());

-- 11) Lista aut na żywo (kilka urządzeń: wagowy telefon + kasa PC)
do $$ begin
  alter publication supabase_realtime add table public.wizyty, public.wazenia;
exception when undefined_object then null; when duplicate_object then null; end $$;
