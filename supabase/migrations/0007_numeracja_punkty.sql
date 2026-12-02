-- SkupOS — 0007: numeracja FPO/KPO do wyboru (wspólna dla firmy albo osobna w każdym punkcie) + numer nadaje BAZA
-- Etap 5555 (2.12.2026). Bez DROP i bez kasowania danych. ZASTOSOWANA na SKUPOS-prod 2.12.2026 za zgodą właściciela („potwierdzam 0007”).
--
-- Dlaczego: do tej pory numer liczyła aplikacja na telefonie (liczba przyjęć + przesunięcie) i wysyłała go do bazy,
-- a baza go zachowywała. Przy 4 punktach i kilku telefonach dwa urządzenia mogły nadać ten sam numer, a numer
-- nie zaczynał się od 1 w nowym miesiącu. Teraz:
--   • aplikacja przy zapisie przyjęcia rezerwuje numer w bazie (rezerwuj_numer) — ciągły, bez powtórzeń;
--   • gdy przyjęcie przyjdzie bez numeru (np. zapisane offline), numer nada wyzwalacz przy synchronizacji;
--   • właściciel wybiera: numeracja wspólna (FPO/2026/12/0001) albo osobna w punkcie (FPO/KOS/2026/12/0001).

-- 1) Ustawienie firmy i prefiks punktu
alter table public.firmy  add column if not exists numeracja_per_punkt boolean not null default false;
alter table public.punkty add column if not exists prefix text;
do $$ begin
  alter table public.punkty add constraint punkty_prefix_fmt check (prefix is null or prefix ~ '^[A-Z0-9]{1,5}$');
exception when duplicate_object then null; end $$;
create unique index if not exists punkty_prefix_firma on public.punkty(firma_id, prefix) where prefix is not null;

-- 2) Liczniki osobne dla punktów (wspólne zostają w public.numeracja — bez zmian)
create table if not exists public.numeracja_punkty (
  firma_id uuid not null references public.firmy(id) on delete cascade,
  punkt_id uuid not null references public.punkty(id) on delete cascade,
  rodzaj text not null, rok int not null, miesiac int not null,
  ostatni int not null default 0,
  primary key (firma_id, punkt_id, rodzaj, rok, miesiac)
);
alter table public.numeracja_punkty enable row level security;
revoke all on public.numeracja_punkty from public, anon, authenticated; -- tylko funkcje security definer

-- 3) Prefiks punktu: ustawiony przez właściciela albo 3 litery z nazwy (Kościerzyna → KOS)
create or replace function public.prefiks_punktu(p uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(prefix, ''),
                  nullif(upper(left(regexp_replace(translate(nazwa, 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ', 'acelnoszzACELNOSZZ'), '[^A-Za-z0-9]', '', 'g'), 3)), ''),
                  'P')
  from public.punkty where id = p
$$;

-- 4) Jedno miejsce, które liczy numer (wewnętrzne — nie do wołania z aplikacji)
create or replace function public._kolejny_numer(p_firma uuid, p_rodzaj text, p_punkt uuid) returns text
language plpgsql security definer set search_path = public as $$
declare n int; per boolean; y int := extract(year from now()); m int := extract(month from now());
begin
  if p_rodzaj not in ('FPO','KPO') then raise exception 'Nieznany rodzaj dokumentu: %', p_rodzaj; end if;
  select numeracja_per_punkt into per from public.firmy where id = p_firma;
  if coalesce(per, false) and p_punkt is not null
     and exists (select 1 from public.punkty where id = p_punkt and firma_id = p_firma) then
    insert into public.numeracja_punkty(firma_id, punkt_id, rodzaj, rok, miesiac, ostatni) values (p_firma, p_punkt, p_rodzaj, y, m, 1)
    on conflict (firma_id, punkt_id, rodzaj, rok, miesiac) do update set ostatni = numeracja_punkty.ostatni + 1
    returning ostatni into n;
    return format('%s/%s/%s/%s/%s', p_rodzaj, public.prefiks_punktu(p_punkt), y, lpad(m::text, 2, '0'), lpad(n::text, 4, '0'));
  end if;
  insert into public.numeracja(firma_id, rodzaj, rok, miesiac, ostatni) values (p_firma, p_rodzaj, y, m, 1)
  on conflict (firma_id, rodzaj, rok, miesiac) do update set ostatni = numeracja.ostatni + 1
  returning ostatni into n;
  return format('%s/%s/%s/%s', p_rodzaj, y, lpad(m::text, 2, '0'), lpad(n::text, 4, '0'));
end $$;
revoke all on function public._kolejny_numer(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.prefiks_punktu(uuid) from public, anon;
grant execute on function public.prefiks_punktu(uuid) to authenticated;

-- 5) Rezerwacja numeru przy zapisie przyjęcia (z aplikacji, online).
--    Pracownik przypisany do punktu dostaje numer SWOJEGO punktu — nie może wybrać cudzego.
create or replace function public.rezerwuj_numer(p_rodzaj text, p_punkt uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare f uuid := public.my_firma(); r text := public.my_rola()::text; pk uuid;
begin
  if f is null or r not in ('owner','operator','pracownik') then raise exception 'Brak uprawnień do nadawania numerów'; end if;
  pk := coalesce(public.my_punkt(), p_punkt);
  if pk is not null and not exists (select 1 from public.punkty where id = pk and firma_id = f) then pk := null; end if;
  return public._kolejny_numer(f, p_rodzaj, pk);
end $$;
revoke all on function public.rezerwuj_numer(text, uuid) from public, anon;
grant execute on function public.rezerwuj_numer(text, uuid) to authenticated;

-- 6) Wyzwalacz: numer z rezerwacji / importu zostaje; brak numeru → nada baza (offline, stare wersje aplikacji).
--    Odpala się PRZED trg_punkt_tx (kolejność alfabetyczna), więc punkt pracownika bierze sam z my_punkt().
create or replace function public.nadaj_numer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.nr is not null then return new; end if;
  new.nr := public._kolejny_numer(new.firma_id, new.rodzaj, coalesce(public.my_punkt(), new.punkt_id));
  return new;
end $$;
revoke all on function public.nadaj_numer() from public, anon, authenticated;

-- 7) Punkt zawsze z tej samej firmy (profil, przyjęcie, wydanie). Nazwa „trg_z…” = odpala się po trg_punkt_*.
create or replace function public.sprawdz_punkt_firmy() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.punkt_id is not null and not exists (select 1 from public.punkty where id = new.punkt_id and firma_id = new.firma_id) then
    raise exception 'Punkt nie należy do tej firmy';
  end if;
  return new;
end $$;
revoke all on function public.sprawdz_punkt_firmy() from public, anon, authenticated;
create or replace trigger trg_zpunkt_firma_tx  before insert or update of punkt_id on public.transakcje for each row execute function public.sprawdz_punkt_firmy();
create or replace trigger trg_zpunkt_firma_wyd before insert or update of punkt_id on public.wydania    for each row execute function public.sprawdz_punkt_firmy();
create or replace trigger trg_zpunkt_firma_prof before insert or update of punkt_id on public.profile   for each row execute function public.sprawdz_punkt_firmy();

-- 8) Liczniki startują ZA najwyższym już wystawionym numerem (numery nadane wcześniej przez aplikację, np. FPO/2026/12/0009),
--    żeby baza nie wydała drugi raz tego samego numeru. Tylko dopisanie/podniesienie licznika — nic nie jest kasowane.
insert into public.numeracja(firma_id, rodzaj, rok, miesiac, ostatni)
  select firma_id, split_part(nr, '/', 1), split_part(nr, '/', 2)::int, split_part(nr, '/', 3)::int, max(split_part(nr, '/', 4)::int)
  from public.transakcje where nr ~ '^(FPO|KPO)/\d{4}/\d{2}/\d+$'
  group by 1, 2, 3, 4
  on conflict (firma_id, rodzaj, rok, miesiac) do update set ostatni = greatest(numeracja.ostatni, excluded.ostatni);
