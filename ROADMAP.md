# SkupOS — ROADMAP i komendy (źródło prawdy dla każdej sesji Claude)

Plan szczegółowy: dokument „SkupOS — droga do lidera rynku” (claude.ai/artifact/HkwBNiDvEU3VPYJFfJZuhA).
Zasady: jakość ponad prostotę; nic nie idzie do klientów bez „wdrażamy”; sekrety nigdy w repo/czacie;
każda zmiana = build (`npm run build`) + testy + commit + sprawozdanie.

## Stan (23.11.2026)
- [x] 123 — ocena interfejsu, czyszczenie (14 → 4 zakładki + Przyjęcie), jasny motyw, nowy wygląd
- [x] P0 w aplikacji — fałszywa waga, przełącznik ról, AI z tokenem, kolejka zapisu, własny build, eksport Excel, kopia, dziennik
- [x] P0 baza (gotowe, przetestowane, NIEwdrożone) — `supabase/migrations/0001_skupos_core.sql`, `supabase/functions/agent-ai`
- [x] 111 — analiza 4 ról + poprawki, testy e2e (17) + GitHub Actions, warstwa danych pod tabele (`datalayer.js`, migracja 0002, przełącznik `SKUPOS_DB`), wydruk FPO wg wzoru (A4 ×2, 80 mm), wygląd (tryb ciemny, puste stany, przyciski 44 px), konkurencja v2, szkice prawne w `legal/` (do prawnika)
- [~] 222 — baza SKUPOS-prod wdrożona (0001–0003, agent-ai), test ról na prawdziwej bazie OK, aplikacja przepięta (tryb `?tryb=chmura`), zaproszenia pracowników kodem. Zostało: pierwsze konto właściciela (test na żywo), własny SMTP (Resend), Sentry, kopie zapasowe/PITR, środowisko testowe, „wdrażamy” = chmura domyślnie
- [ ] Ruch właściciela: nowy projekt Supabase (Frankfurt) → „baza gotowa”; klucz AI w Secrets; Cloudflare Pages; repo prywatne

## Komendy
| Komenda | Zakres |
|---|---|
| 1 | Sprawozdanie: zrobione / dalej / pytania |
| 111 | Pakiet bez właściciela: analiza aplikacji (4 role), konkurencja v2, warstwa danych pod tabele (za przełącznikiem), testy Playwright + GitHub Actions, wygląd (rzadkie ekrany, tryb ciemny, puste stany), wydruk FPO wg Dz.U. 2013 poz. 1607, szkice: regulamin / polityka prywatności / umowa powierzenia |
| 222 | Fundament: wdrożenie schematu, przepięcie na tabele, Supabase Auth + zaproszenia, Storage na dowody, anulowanie zamiast kasowania, Sentry, CI, kopie, środowisko testowe |
| 333 | Rdzeń: karta klienta + GUS/Biała lista, przyjęcie 20 s (tara/brutto/netto, zdjęcia), kasa KP/KW, magazyn na żywo + inwentaryzacja + kontenery, offline |
| 444 | Papiery: FPO/KPO PDF + 80 mm, BDO (KPO/KEO, masa od os. fiz., sprawozdanie), KSeF przez Fakturownię, PCC-4 XML, JPK, eksport do programów księgowych |
| 555 | Klient: portal (ceny, kwity, wyceny ze zdjęcia, odbiór), SMS/push o cenach (za zgodą), publiczny cennik + QR |
| 666 | Szef: wynik i marże, ranking dostawców, prognoza gotówki, AI-podpowiedzi (anomalie, ceny LME), wiele punktów |
| 777 | Sprzedaż: skupos.pl, rejestracja + 14 dni testu, kreator, import Excel, Stripe/BLIK, plany, prawo (po prawniku), pomoc, monitoring |
| 888 | Sprzęt: mostek wagi RS-232/Ethernet, kamery + ANPR, drukarki termiczne, skan MRZ |
| 999 | Europa: i18n (DE/CZ/SK/NL), waluty, moduły krajowe (eANV, ISOH, LMA), API |
| wdrażamy | podgląd → produkcja (od etapu 2) |
| stop | zakończ krok, zapisz stan, czekaj |

## Pilotaż 22.12.2026 — etapy (komendy 1111–9999, ustalone 1.12.2026)
Źródło: przegląd wyglądu 1.12 (64 zrzuty, 8 ról, 390 px) — top 5 zagrożeń pilotażu.
Jedna komenda = jeden cały etap w jednej sesji. Każdy etap kończy się: `npm run build` → `npm test` → zrzuty 390 + 1440 px, ciemny + jasny, każda rola → commit → podbicie `CACHE` w `sw.js` → raport „zrobione / dalej / 1 decyzja” ze zrzutami.
Obliczeń pieniędzy (CLAUDE.md § Pieniądze) NIE zmieniamy — tylko etykiety, hierarchia, wygląd. Migracje bazy: plik + test, na SKUPOS-prod dopiero po zgodzie właściciela.

| Komenda | Etap | Gotowe, gdy |
|---|---|---|
| 1111 | **Bezpieczeństwo i porządek przed chmurą.** Wyciek: pracownik widzi wartość magazynu po cenach huty (Konsolidacja transportu, `app.js` ~2269/2319) → same kg dla nie-właściciela; przegląd WSZYSTKICH ekranów, eksportów i wydruków pracownika/kierownika/kierowcy pod kątem cen sprzedaży i marż. Karta „Załaduj dane pokazowe” tylko w trybie `local` (w chmurze wrzucałaby fikcyjne przyjęcia do SKUPOS-prod). Poziome przewijanie 8 px (poświata hero na pulpicie i w portalu). | Nowy test e2e „pracownik nie widzi pieniędzy huty” (skan DOM każdego ekranu roli: zero kwot liczonych po cenie sprzedaży, zero słów „huta/marża/sprzedaż”); test „brak karty demo w chmurze”; test szerokości ≤ 390 px na KAŻDYM ekranie, nie tylko po nawigacji. |
| 2222 | **Język pieniędzy.** Jedno złoto na ekran (tylko zysk netto). Etykiety bez sprzeczności: pulpit „Zarobisz na dzisiejszym skupie”, miesiąc „Marża zrealizowana”, Magazyn „Zysk na placu”; „Zysk po transporcie” do arkusza; Doradca bez złota na wydatkach; PCC neutralnie (nie szmaragd). Puste stany zamiast złotych zer („Marża pojawi się po pierwszym wywozie”). Format PL w całej aplikacji: przecinek w cenach („1,20 zł/kg”), daty „1 gru”, skróty („239,7 tys. zł”). | Test: brak cen z kropką i dat ISO na ekranach; mapa „etykieta → co liczy” w `docs/redesign/`; audyt obliczeń 23/23 bez zmian. |
| 3333 | **Magazyn na `ui/` (S8, część 1).** Hero „Na placu 55,7 t”, złoty „Zysk na placu”, 1 KPI „Gotowe do wywozu”; metale jako karty z mini-paskiem (tap → arkusz: koszt, sprzedaż tylko właściciel, ostatnie wydania); transport → arkusz „Kiedy wywozić”; „Wydaj” jako duży przycisk; Wywozy (zakładka) w tym samym języku. Kolory metali poprawione (kable miedziane = miedź; jasny motyw: aluminium/nierdzewka widoczne). | Ekran ≤ 1,5 ekranu przewijania na 390 px; wersja pracownika bez złota i bez kwot sprzedaży; zrzuty przed/po. |
| 4444 | **Wynik na `ui/` (S8, część 2).** Hero „Marża w tym miesiącu” (złoto) + 3 KPI (sprzedaż, koszt sprzedanego, niesprzedane); zysk per odbiorca jako karty; alarmy marży zwinięte do 1 karty („1 metal na stracie”) → arkusz; „Zdrowie marży” i notowania → arkusze; trend miesiąc do miesiąca. | Zero wielkich liter i czerwonych bloków na wejściu; maks. 3 KPI; audyt 23/23. |
| 5555 | **Wiele punktów — dane.** Migracja `0006`: tabela `punkty`, `punkt_id` na przyjęciach, wydaniach, kasie; numeracja FPO/KPO per punkt (do decyzji: wspólna czy per punkt); przypisanie pracownika do punktu; RLS. Warstwa `datalayer.js` + tryb lokalny (dane pokazowe z 4 punktami). | Migracja przetestowana (testy RLS: pracownik punktu A nie widzi B); bez `DROP`; na SKUPOS-prod dopiero po „wdrażamy”/zgodzie. |
| 6666 | **Wiele punktów — wygląd.** Właściciel: wybór punktu w nagłówku („Wszystkie / Kościerzyna / …”), filtr w pulpicie, Przyjęciach, Magazynie, Wyniku, Papierach (PCC i BDO per punkt); pracownik przypięty do punktu, nic nie wybiera, widzi nazwę punktu. Ctrl+K szuka też punktów. | e2e: przełączenie punktu zmienia liczby; suma punktów = „Wszystkie”; pracownik bez przełącznika. |
| 7777 | **Pierwsze uruchomienie i puste stany.** Onboarding w chmurze w 3 krokach: dane firmy do FPO → zatwierdź cennik (import/edycja) → dodaj pracowników (kod zaproszenia). Każdy pusty ekran: 1 zdanie + 1 przycisk. Ukrycie wszystkiego „testowego” w chmurze. Wiadomość powitalna dla pracownika („Twoje pierwsze przyjęcie”). | e2e: świeże konto w chmurze (z atrapą bazy) przechodzi onboarding i robi pierwsze przyjęcie; 0 ekranów z samymi zerami. |
| 8888 | **„Dzień w skupie” — przegląd terenowy.** Każda rola, 390 px, jasny motyw na słońce: kontrast AA mierzony automatycznie (skrypt), cele dotyku ≥ 48 px (skrypt), test „jedną ręką” (strefa kciuka), mierzony czas i liczba tapnięć przyjęcia (cel: stały klient ≤ 20 s, ≤ 10 tapnięć). Poprawki znalezisk; Kierowca i Podpowiedzi odchudzone (bez ścian tekstu i czerwonych pasków). | Raport z liczbami (kontrast, cele dotyku, tapnięcia) + porównanie przed/po w `docs/redesign/porownanie.html`. |
| 9999 | **Próba generalna pilotażu.** Pełny scenariusz 1 dnia na środowisku testowym w trybie chmury: 3 firmy (w tym 4 punkty), wszystkie role, przyjęcia, wydanie, Papiery, portal klienta, offline; usunięcie kont testowych (lista do potwierdzenia); checklista „wdrażamy” (CACHE, tryb chmury domyślny, Sentry, kopie). | Raport gotowości „GO / NO-GO” z listą blokerów; aplikacja czeka na „wdrażamy”. |

**Stan:**
- [x] 1111 (1.12) — wyciek w Konsolidacji transportu naprawiony; Doradca AI nie wysyła marży do modelu dla nie-właściciela; dane pokazowe i „Wyczyść wszystkie dane” tylko w podglądzie; poświata hero bez przewijania w bok. Nowy `tests/leak.mjs` (metoda różnicowa, 6 ról + kontrola u właściciela, ekrany + zakładki + szczegóły przyjęcia + dokument FPO + kontekst AI, szerokość 390 px). Wyjątek: księgowa w Papierach (decyzja właściciela 1.12: widzi, bo rozlicza skup).
- [x] 2222 (1.12) — złoto tylko na 1 liczbie na ekran (pulpit: było 7, Przyjęcia: 40); „Zarobisz na dzisiejszym skupie” + „Marża zrealizowana” + „Zysk na placu”; pusty stan „Pojawi się po pierwszym wywozie” zamiast złotego zera; PCC i wydatki w Doradcy neutralnie; przecinek w cenach (66 miejsc), daty „1 gru” (`dataPL`), skróty kwot w Doradcy. Mapa: `docs/redesign/etykiety-pieniedzy.md`. Nowy `tests/format.mjs` + wspólny `tests/_crawl.mjs`. Skróty kwot w starym Magazynie/Wyniku — razem z przebudową w 3333/4444.
- [x] 3333 (2.12) — Magazyn na `ui/`: 2888 → 1623 px na 390 px (≤ 1 ekran przewijania); hero „Na placu” (masa, nie złoto) + „Zysk na placu” (złoto, właściciel) / „Wydane dziś” (pracownik) + „Do wywozu” (wypełnienie auta, tap → arkusz „Kiedy wywozić” z konsolidacją); 6 metali + „Pokaż wszystkie”; arkusz metalu (średnia cena, kupione za, sprzedaż/zysk tylko właściciel, ostatnie wydania, „Wydaj ten metal”); „Wydaj” jako duży przycisk; kolory po materiale (mosiądz ≠ miedź, kable miedziane = miedź; ciemniejsze alu/nierdzewka w jasnym). Wywozy: lista zleceń na wejściu, kalendarz zwinięty, bez pustego KPI, bez WIELKICH liter, „jutro” zamiast „za 1 dni”. e2e +5 sprawdzeń.
- [x] 4444 (2.12) — Wynik na `ui/`: 2094 → 1192 px na 390 px; hero „Marża zrealizowana” (złoto) + trend vs TEN SAM okres poprzedniego miesiąca (nie cały miesiąc vs kilka dni) + % od sprzedaży; 3 KPI (sprzedaż, koszt, niesprzedane); zysk per odbiorca jako karty (`calcWynik` na wydaniach odbiorcy — suma = marża); alarm marży = 1 karta → arkusz „Zdrowie marży” (z progami); notowania / prognozy / kiedy sprzedać w arkuszach; bez WIELKICH liter. Strzałki ← → miesięcy (decyzja 2.12): do pierwszego miesiąca z danymi, przycisk „bieżący”; miesiąc zamknięty porównywany z całym poprzednim. Naprawione przy okazji: notowania startowały z PRZYKŁADOWYMI cenami (miedź 31,20 zł itd.) — teraz puste; „Prognozy AI” i „Kiedy sprzedać” wołały API bez klucza (zawsze błąd) — teraz przez `askDoradca`. e2e +6.
- [x] 5555 (2.12) — dane punktów: dryf repo ↔ baza naprawiony (6 migracji z SKUPOS-prod odtworzonych 1:1: 0004a–d, 0006); nowa `0007_numeracja_punkty.sql` (bez DROP): `firmy.numeracja_per_punkt` (decyzja właściciela 2.12: **do wyboru — wspólna albo osobna**), `punkty.prefix`, liczniki `numeracja_punkty`, `rezerwuj_numer()` (pracownik punktu zawsze dostaje numer swojego punktu), `nadaj_numer` bez numeru → baza, kontrola „punkt z tej samej firmy” (profil/przyjęcie/wydanie). **Znaleziony błąd:** numer FPO liczyła aplikacja (liczba przyjęć + 8/12), baza go zachowywała — przy kilku telefonach możliwe duplikaty i brak startu od 0001 w miesiącu. Teraz numer z bazy przy zapisie, offline „numer po synchronizacji”, blokada podwójnego tapnięcia „Zapisz”. Ekran Punkty skupu: wybór numeracji + prefiks. `supabase/test_punkty.mjs` (25 sprawdzeń, PGlite) + e2e +11. **0007 NIE jest na SKUPOS-prod — czeka na zgodę.**
- Korekta do 5555/6666 (1.12): punkty skupu JUŻ są w aplikacji (`PunktSwitch`, `PunktyPanel`, filtr przyjęć/wydań/magazynu, `profile.punkt_id`, tabela `punkty` w chmurze) — ale tabeli `punkty` nie ma w migracjach w repo (dryf repo ↔ baza). 5555 = migracja `0006` odtwarzająca stan bazy + RLS + numeracja; 6666 = dokończenie wyglądu, filtr w Wyniku/Papierach, tryb lokalny z punktami.
- Do 8888: komunikat „Raport dnia zapisany” (po godzinie raportu) zasłania przyciski w prawym górnym rogu pulpitu.

Kolejność i terminy: 1111 (1.12, noc) → 2222 → 3333 → 4444 (do 10.12, S8) → 5555 → 6666 (do 14.12) → 7777 → 8888 (do 18.12) → 9999 (19–20.12).
Po pilotażu (komendy nadamy później): Doradca, Wywozy, Konkurencja, Zadania na `ui/`.

## Znane problemy (kolejka)
- Portal klienta: pojedyncze stare kolory po zmianie wyglądu (ekrany AI i wydruk — naprawione w 111)
- Model AI wpisany na sztywno w aplikacji (`claude-sonnet-4-6`) — po wdrożeniu `agent-ai` model wybiera serwer
- Teksty 11 px zostały tylko w wydrukach i etykietach dokumentów (celowo)
- Telemarketing w PL wymaga zgody (art. 398 PKE) — sprzedaż: wizyty, polecenia, inbound, telefony badawcze
