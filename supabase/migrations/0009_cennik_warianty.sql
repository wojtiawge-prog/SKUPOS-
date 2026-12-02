-- 0009 (2.12.2026): cennik — własne pozycje, warianty jakości, widoczność dla klientów; kontrola cen specjalnych.
-- Addytywna: nowe kolumny z wartościami domyślnymi, bez kasowania danych. Jedyna zmiana reguły: klient (rola client)
-- widzi w cenniku tylko pozycje publiczne — ukryte warianty („Żeliwo — jakość” dla wybranych) nie wychodzą poza firmę.

-- 1) cennik: czy pokazywać klientom (grafika, portal klienta) + z jakiej pozycji jest wariant (app_id pozycji bazowej)
alter table public.cennik add column if not exists publiczny boolean not null default true;
alter table public.cennik add column if not exists wariant_od text;

-- 2) pozycja przyjęcia: migawka „kupione po ukrytej cenie” + cena bazowa i cena z cennika w chwili przyjęcia
--    (zestawienie dla właściciela nie zmieni się, gdy ktoś później odkryje wariant albo zmieni cenę bazową)
alter table public.pozycje add column if not exists wariant_ukryty boolean not null default false;
alter table public.pozycje add column if not exists cena_bazowa numeric(10,2);
-- cena z cennika dla TEJ pozycji w chwili przyjęcia — wykrywa ręczną zmianę ceny przy wadze (cena ≠ cena_cennik)
alter table public.pozycje add column if not exists cena_cennik numeric(10,2);

-- 3) klient widzi tylko pozycje publiczne; personel firmy — wszystko (jak dotąd)
drop policy if exists cennik_sel on public.cennik;
create policy cennik_sel on public.cennik for select using (
  firma_id = public.my_firma() and (public.my_rola() <> 'client' or publiczny)
);
