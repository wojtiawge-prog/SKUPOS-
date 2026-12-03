# CLAUDE.md — SkupOS (czytaj na starcie każdej sesji)

Ten plik to pamięć projektu. Claude Code czyta go automatycznie. Aktualizuj go, gdy zapada ważna decyzja.
Szczegółowy plan etapów i komendy: `ROADMAP.md`. Ten plik: kontekst, zasady, architektura.

## 1. Kim jest właściciel i jak z nim pracować
- **Wojciech (Wojtek)**, 23 l., Polak w Oosterhout (NL), pracuje na zmiany 2+2+2+4 w fabryce (Mauser). SkupOS buduje sam, sprawdza aplikację w przerwach i po pracy.
- Pisze **zawsze po polsku**. Chce **bezwzględnej szczerości**, tonu partnera biznesowego i przyjaciela. Nie dopytuj o motywy, odpowiadaj wprost.
- **Pracuj autonomicznie**: wszystko, przy czym on nie jest potrzebny (kod, testy, analizy, poprawki), rób sam, najlepiej gdy śpi albo pracuje. Rano ma dostać gotowe efekty i krótki raport. Sam proponuj taki tryb, jeśli on na to nie wpadnie.
- Rano / po sesji: krótki raport „co zrobione / co dalej / jedna decyzja dla niego”. Bez recapu kroków.
- Zmiany oszczędzające mu czas przy testach (np. proste hasła kont testowych) wprowadzaj od razu, bez pytania.

## 2. Produkt i biznes
- **SkupOS** = system dla skupów złomu w Polsce (PWA, multi-tenant). Rynek: tylko Polska na start (~600–1000 realnych skupów). Europa to etap 999.
- Właściciel prowadził kiedyś skup z partnerką (Karolina, kasa) — zna procesy od podszewki.
- **Pilotaż: od 22.12.2026 w 3 skupach** (jeden duży, 4 lokalizacje na Pomorzu). 2 tygodnie testu, potem płacą. Do tego 4 testerów (m.in. Karolina).
- Cennik: 3 pakiety, główny ~600 zł/mies. (rozważa >1000 zł dla dużych skupów) + opłata wdrożeniowa. Prezentacja ma pokazywać, ile czasu i pieniędzy aplikacja oszczędza.
- Forma firmy: skłania się do sp. z o.o., decyzja po rozmowie z księgowym.
- Sprzedaż: wizyty, polecenia, inbound, telefony badawcze. **Telemarketing z ofertą w PL wymaga zgody (art. 398 PKE)**.
- Cel właściciela: SkupOS na poziomie dużej firmy, lider rynku. Inwestor może dołączyć po okresie próbnym.

## 3. Twarde zasady (nie łam ich)
- **Pracownik NIGDY nie widzi cen sprzedaży (huta/odbiorca) ani marż.** Tylko właściciel. Dotyczy każdego ekranu, eksportu i wydruku. Wyjątek: księgowa w Papierach (decyzja 1.12.2026).
- **Zysk liczony per odbiorca**: skup sprzedaje do kilku odbiorców po różnych cenach, jedna cena sprzedaży przekłamuje wynik.
- **Nic nie idzie do klientów (produkcja) bez komendy „wdrażamy”.** Wersja testowa / podgląd — OK.
- **Sekrety nigdy w repo ani w czacie.** Klucz `service_role` nigdy w kodzie. Klucz AI tylko w Supabase → Edge Functions → Secrets.
- **Nie dotykaj projektu Supabase „SkupOS Tata”.** SkupOS ma własną bazę SKUPOS-prod.
- Migracje z `DROP` / kasowaniem danych tylko po „potwierdzam”.
- Konta testowe: e-maile `@skupos.invalid` w SKUPOS-prod — hasła NIGDY w repo. 1.12.2026 wszystkie konta testowe WYŁĄCZONE (`profile.aktywny=false`). Usunąć przed pilotażem. Nigdy nie dotyczy prawdziwego konta `wojtiawge@gmail.com`.
- Każda zmiana: `npm run build` → `npm test` → commit (z paczką `skupos.bundle.js`) → podbicie `CACHE` w `sw.js` → krótkie sprawozdanie.

## 4. Architektura
- `app.js` — cała aplikacja (React 18, `React.createElement`, bez JSX, style inline + blok `CSS` na końcu pliku). ~6000 linii. Komponenty: `Pulpit` (Dziś), `Intake` (przyjęcie, FPO/KPO), `Transakcje`, `Cennik`, `Magazyn`, `Ksiegowosc` (PCC-4, BDO), `InteligencjaCen` (Wynik), `DoradcaBiznesowy` (AI), `ClientApp` (portal klienta), `KategoriePanel` (menu „Szef”), `DocOverlay` + `FpoWydruk` (dokumenty).
- `cloud.js` — CloudGate: logowanie Supabase Auth, rejestracja firmy, synchronizacja, AI przez funkcję serwerową. Owija `App`.
- `datalayer.js` — mapowanie danych na tabele (`window.SKUPOS_DB = "tables"`).
- `config.js` — adres i publiczny klucz SKUPOS-prod; **tryby**: domyślnie `local` (podgląd z danymi pokazowymi, bez logowania), `?tryb=chmura` (logowanie, prawdziwa baza), `?tryb=podglad`. Zmiana trybu czyści dane `sk_*` (oprócz motywu).
- `entry.js` → esbuild → `skupos.bundle.js` (commitowany; CI sprawdza, że jest aktualny).
- `klient/` — portal klienta (ten sam kod, osobny manifest i ikona). Adres w `window.KLIENT_URL`.
- `sw.js` — network-first, cache tylko offline. **Podbij `CACHE` przy każdym wdrożeniu.**
- `supabase/` — migracje 0001–0009 (RLS per firma, role, numeracja FPO/KPO, zakaz kasowania przyjęć, ceny prywatne, punkty skupu, numeracja wspólna/osobna w punkcie, warianty cennika). **0009 (`cennik_warianty`) NIE jest jeszcze na SKUPOS-prod** — zawiera DROP POLICY (podmiana `cennik_sel`), czeka na „potwierdzam 0009”; do tego czasu aplikacja sprawdza kolumnę `cennik.publiczny` (cloud.js → `setV0009`) i nie wysyła nowych pól, funkcja `agent-ai`, testy. 2.12: odtworzone w repo 1:1 migracje, które były tylko w bazie (0004a–d, 0006) — repo = baza. **0007 (`numeracja_punkty`) zastosowana na SKUPOS-prod 2.12.2026** (zgoda właściciela); liczniki ustawione za istniejącymi numerami (FPO/2026/12/0009 → następny 0010). Test schematu: `supabase/test_punkty.mjs` (PGlite, cały łańcuch, w `npm test` i CI).
- Numer FPO/KPO (od 2.12, po 0007): nadaje BAZA — aplikacja przy zapisie woła `rezerwuj_numer` (cloud.js `window.__cloudNumer`), bez sieci zapisuje bez numeru (`nrPoSync`, na dokumencie „numer po synchronizacji”) i numer nadaje wyzwalacz. Ustawienie `firmy.numeracja_per_punkt`: wspólna `FPO/2026/12/0001` albo osobna `FPO/KOS/2026/12/0001` (prefiks punktu, domyślnie 3 litery z nazwy). Wybór w Szef → Punkty skupu. Podgląd (local): najwyższy numer w miesiącu + 1.
- **Plac (101, od 3.12)** — `ui/plac.jsx`: karta wizyty auta (numer 1–99 w punkcie + stały kolor, typ Stal / Kolor / Stal + Kolor), siatka kafli + 3 przyciski („+ Auto”, „Waż”, „Do kasy”), ważenie pełnoekranowe (brutto → tara na najazdowej, kolor w kontenerze z biblioteką tar, potwierdzenie „46 kg → nr 14?”), „Cofnij” 30 s, korekta tylko kierownik/właściciel z powodem (dziennik + alert), limit ponad cennik (domyślnie 3%) → powód + alert, zdjęcia wg ustawień (domyślnie kabina przy brutto/tarze + kolory zawsze; w IndexedDB, w karcie znacznik „idb”), tara historyczna po tablicy (średnia z 5 wizyt, alert > 50 kg), kolejka kasy, **jedno FPO na wizytę** (kreator w trybie kasy: pozycje z ważeń zablokowane), druga wypłata odrzucona (aplikacja + baza). Ustawienie `settings.plac` (Szef → Wagi i tary); `szczelne` domyślnie włączone: „+” zakłada kartę auta zamiast przyjęcia z wagą „luzem”. Netto i pozycje dokumentu: czyste funkcje `pozycjeKarty`/`stanKarty` (audyt `tests/audit_plac.mjs`). Właściciel w „Wszystkie punkty” wybiera plac przy „+ Auto”; przyjęcie dostaje punkt karty. Kasa sama podpina klienta po tablicy tylko, gdy tablica pasuje do jednego klienta; przy kilku pokazuje listę zawężoną do tablicy (tablica ≠ tożsamość). Cenę i wagowego (do „Ceny specjalne”) niesie pozycja z ważenia. Chmura: **0010 (`plac_wizyty`) NIE jest na SKUPOS-prod** — czeka na „potwierdzam 0010” (bez DROP, ale nowe reguły i wyzwalacze na `transakcje`). Do tego czasu karty jadą jako klucz `sk_plac_v1` w `ustawienia`; po 0010 `cloud.js` wykrywa tabelę `wizyty` (`setV0010`) → zapis do `wizyty`/`wazenia` (zdjęcia do Storage `dowody/<firma>/plac/…`), lista aut na żywo (realtime), ustawienia placu do `firmy.plac_ustawienia`. Biblioteka tar zostaje w ustawieniach aplikacji (tabela `tary_pojemnikow` jeszcze nieużywana).
- `legal/` — szkice regulaminu, polityki prywatności, umowy powierzenia (do prawnika).
- `ui/` — **nowy wygląd (od 30.11.2026)**: JSX + Tailwind (bez preflight, `tailwind.config.cjs`, kolory z `--c-*`) + framer-motion. `kit.jsx` (KPI, chipy, licznik, przyciski), `shell.jsx` (sidebar, dolny pasek, Ctrl+K), `home.jsx` (pulpity), `txlist.jsx` (Przyjęcia), `intake.jsx` (kreator przyjęcia), `sheet.jsx` (bottom sheet), `client.jsx`. Pomocniki z `app.js` przez rejestr `ui/lib.js` (`L`). Build: `skupos.css` + `skupos.bundle.js`.
- `docs/redesign/` — PLAN.md, RAPORT.md, porownanie.html (zrzuty przed/po).
- `v2/` — podgląd nowego wyglądu (React + Tailwind + framer-motion, dane pokazowe Złom-Met Kościerzyna): https://wojtiawge-prog.github.io/SKUPOS-/v2/
- Hosting: GitHub Pages z `main` → https://wojtiawge-prog.github.io/SKUPOS-/ . Repo jest **publiczne** (do zmiany: prywatne + Cloudflare Pages + domena skupos.pl).
- Baza: Supabase **SKUPOS-prod**, `irwoybtcwclmdqihkkdg`, Frankfurt.

### Role
`owner` (Właściciel), `operator` (Kierownik), `pracownik`, `kierowca`, `controller`, `marketing`, `accountant`, `client`. Uprawnienia: `PERM_KEYS` / `DEFAULT_PERMS` w `app.js`, w bazie pilnuje RLS.

### Pieniądze i podatki (sprawdzone audytem — nie psuj)
- Zaokrąglanie: `r2()` z `Number.EPSILON`; wartość pozycji `lineVal(p)` zaokrąglana per pozycja; `txTotal` = suma zaokrąglonych pozycji.
- PCC: liczone **per transakcja** (`pccOf(tx)`), próg wg `pccProg(ts)` (3000 zł od 2026-11-03, wcześniej 1000), podstawa i podatek do pełnych złotych.
- VAT: 23% od sprzedaży − 23% od kosztu × udział firm (bez odwrotnego obciążenia od 1.11.2019).
- Marża zawsze na bazie sprzedanego towaru (`calcWynik`): sprzedaż − koszt sprzedanego (średnia cena skupu); „kupione, a niesprzedane” osobno. Na ekranach: „Marża zrealizowana”.
- „Zarobisz na dzisiejszym skupie” (pulpit, dawniej „Dzisiejszy zysk”) = waga × (cena odniesienia − cena zapłacona). Cena odniesienia = cena sprzedaży z cennika, a gdy brak — najwyższa WIARYGODNA cena odbiorcy (`refSellPrice` w `ui/home.jsx`). NIE maksimum po odbiorcach (decyzja 30.11 po błędzie 48 tys. → 255 tys. zysku przez cenę huty 45 zł/kg za ołów).
- Ceny podejrzane (`priceIssue`): sprzedaż > 2,5× skupu i różnica > 2 zł/kg = „high” (nie wchodzi do zysku, alert na pulpicie, ostrzeżenie przy wpisywaniu); sprzedaż < 0,7× skupu = „low” (alert o stracie).
- Wartość magazynu = stan × średni REALNY koszt zakupu (`avgCostMap`), nie bieżąca cena cennika. Materiały bez ceny sprzedaży nie wchodzą do potencjalnego zysku. Marża % wszędzie od ceny sprzedaży: (sprzedaż − skup) / sprzedaż.
- Warianty cennika (`wariantOd`, np. „Żeliwo — jakość” od „Żeliwo”) to fizycznie ten sam metal: magazyn, średni koszt, marża, pulpit i wydania liczą je jako metal bazowy (`baseOf`/`txV`, wydania też mapowane). Nazwa wariantu zostaje na dokumentach i liście przyjęć. Wariantu nie da się wydać osobno.
- VAT nie zmniejsza zysku (kalkulator pokazuje go tylko jako kwotę do odprowadzenia). Historia zysków liczona z danych — zero przykładowych liczb.
- FPO zgodne z Dz.U. 2013 poz. 1607: wydruk A4 (2 egzemplarze) i 80 mm. Przyjęcie od osoby fizycznej wymaga źródła pochodzenia i oświadczeń.

### Doradca AI
- Prompty: `DOR_STYL`, `DOR_ROLE` (prezes, marketing, sprzedaż, księgowa), `dorPrompt()`, `askDoradca()`.
- Klucz: proxy `sk_ai_proxy` albo klucz właściciela `sk_ai_key`; model `sk_ai_model` (domyślnie claude-sonnet-5-5). Pamięć `sk_dor_mem_v1`, wątki `sk_dor_watki_v1`, wiedza firmy `sk_dor_wiedza_v1`. Tag `[ZAPAMIĘTAJ: …]` zapisuje fakt.
- Prezes nie przedstawia się „Jestem Twoim Prezesem” — zamiast tego lekka szpilka w ego właściciela.

## 5. Komendy właściciela
`1` sprawozdanie · `111`–`999` etapy (opis w `ROADMAP.md`) · `1111`–`9999` etapy pilotażu 22.12 (ROADMAP.md § Pilotaż; jedna komenda = cały etap w jednej sesji) · `101`–`909` (+ `717`, `727`) etapy z pakietu 3.12 (ROADMAP.md § Etapy 101–909; kolejność 101 → 303 → 202 → 404 przed 22.12) · `wdrażamy` podgląd → produkcja · `stop` zakończ krok, zapisz stan, czekaj.

## 6. Wygląd (decyzja 30.11.2026)
Właściciel zatwierdził pełny brief redesignu:
- Premium, „za grube pieniądze”, nawyk codziennego otwierania przez **„moment pieniądza”** — w 1 sekundę najważniejsza liczba. Spokojnie, nie kasyno.
- „Samo mięso”: 1 liczba hero + maks. 3 KPI na ekran, opisy 3–5 słów, skróty („2,4 t”, „18,2 tys. zł”), cyfry tabular-nums, szczegóły po kliknięciu (bottom sheet), zero powtórzeń, listy jako karty, trend strzałka + %.
- **Kolory pieniędzy**: domyślnie ciemny; tło #0A0F0D, karty #121A16 / #18221D; primary szmaragd #10B981 (hover #0EA371); **złoto #D4A537 tylko na zysk netto**; czerwień #EF4444 tylko straty/błędy; bursztyn #F59E0B ostrzeżenia; tekst #F5F7F6 / #9CA3AF. Metale: miedź #B87333, mosiądz #C9A227, aluminium #A8B2BD, stal #5B6770, ołów #6E7B8B, nierdzewka #D6DCE1. Maks. 2 akcenty na ekranie, kontrast WCAG AA (słońce na placu).
- Inter, hero 40–56 px semibold, KPI 24 px, tekst 14–16 px. Ikony lucide 20 px, stroke 1.5, bez emoji.
- Nawigacja: desktop sidebar zwijany 240 ↔ 72 px, płynny „pill” aktywnej pozycji, tooltipy, badge; Ctrl+K; mobile dolny pasek 4 sekcje + centralny „+ Przyjęcie”; menu zależne od roli.
- Ruch: przejścia fade + 8 px, 180–250 ms; count-up liczb hero; po zapisie przyjęcia checkmark + wibracja + karta wpada na listę; skeletony; press scale 0.98; `prefers-reduced-motion`.
- Właściciel: pulpit = „Zarobisz na dzisiejszym skupie” (złoto; do 1.12 „Dzisiejszy zysk”) + tonaż + gotówka w kasie + 7 dni. Złoto: 1 liczba na ekran (2222). Mapa etykiet: `docs/redesign/etykiety-pieniedzy.md`. Pracownik: wielki „Nowe przyjęcie” + ostatnie przyjęcia + zadania. Klient: saldo, dostawy, dokumenty.
- Przyjęcie jako kreator krokami (Klient → Metal → Waga → Podsumowanie), duża klawiatura, przyciski ≥ 48 px, jedna ręka, rękawice.
- Zakazy: wygląd Excela, długie formularze na jednym ekranie, ściany tekstu, > 3 KPI, neony, konfetti.

## 6a. Marka
- Ikona aplikacji (30.11): sztabki — złota na górze, dwie szmaragdowe pod spodem, na „wadze” (`icon.svg`, `icon-192/512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`). Lewy górny róg: nazwa firmy klienta duża + monogram, „SkupOS” mały dopisek.
- Grafika cennika: stały format 1080×1350 (4:5), 1–2 kolumny dobierane automatycznie, ikona metalu przy każdej grupie, kolor ceny wg metalu.

## 6b. Stan redesignu
- Zrobione (30.11): tokeny, szkielet, pulpity, kreator przyjęcia, Przyjęcia, portal (hero), Ceny (karty), Papiery (hero + 2 KPI), zakładki z pillem. 2.12: **Magazyn** (`ui/magazyn.jsx`: hero „Na placu” + „Zysk na placu”/„Wydane dziś” + „Do wywozu”, karty metali → arkusz, konsolidacja w arkuszu „Kiedy wywozić”; kolory metali po materiale `matColor` z wariantem jasnym). 2.12: **Wynik** (`ui/wynik.jsx`: hero „Marża zrealizowana” + trend vs ten sam okres poprzedniego miesiąca, 3 KPI, zysk per odbiorca = `calcWynik` na wydaniach danego odbiorcy, alarm marży jako 1 karta, narzędzia w arkuszach; notowania bez przykładowych cen; AI Wyniku przez `askDoradca`). 2.12: **Punkty w widoku (6666)**: pracownik przypięty do swojego punktu (`myPunkt`, `PunktBadge`), właściciel przełącza (`PunktSwitch`, Ctrl+K); wszystkie ekrany liczą z odfiltrowanych `tx`/`dispatch`; dane pokazowe z 4 punktami (`DEMO_PUNKTY`). 2.12: **Pierwsze uruchomienie (7777)**: `ui/onboarding.jsx` (dane FPO → cennik → zespół), `settings.onb`, puste stany 1 zdanie + 1 przycisk; testy udają chmurę przez `window.__atrapaChmury` + `APP_MODE` ≠ local (e2e blok 11). 2.12: **Przegląd terenowy (8888)**: 0 tekstów poniżej AA i 0 celów < 48 px we wszystkich rolach i motywach; Kierowca i Podpowiedzi odchudzone. Do przebudowy na komponenty `ui/`: Doradca, Wywozy (2.12 tylko: lista na górze, kalendarz zwinięty), Konkurencja, Zadania.
- Decyzja 2.12.2026 (cennik nowej firmy): **standardowa lista metali jak teraz** (ceny skupu przykładowe do poprawy, ceny huty puste — 7777) **+ własne pozycje + warianty jakości** (np. „Żeliwo” 1,10 i ręcznie dodane „Żeliwo — jakość” 1,20 dla stałych / lepszych klientów) **+ przełącznik przy każdej pozycji „Pokazuj w cenniku dla klientów”** (grafika, portal klienta, link) — ukryte pozycje widzi tylko obsługa przy przyjęciu. Plan i zakres: ROADMAP.md § Cennik.
- 2.12: **Cennik zrobiony** (`ui/cennik.jsx`, `ui/specjalne.jsx`): „Dodaj pozycję lub wariant”, przełącznik „Pokazuj klientom” (ukryte: brak na grafice, w portalu i — po 0009 — w bazie dla roli `client`), „Jak ostatnio u tego klienta” w kreatorze. Kontrola nadużyć: przyjęcie zapisuje autora (`kto`, w bazie `utworzyl` = auth.uid(), nie do podrobienia) i migawki cen (`cennik`, przy wariancie `bazowa`, `ukryty`); Wynik → „Ceny specjalne” (tylko właściciel): dopłata ponad cennik per pracownik → pozycja → klient, flaga gdy udział dopłat pracownika ≫ udział jego przyjęć; Nadzorca AI ma alert „Ceny specjalne”.
- Decyzja 1.12.2026: **księgowa widzi sprzedaż i marżę w Papierach** (rozlicza skup, i tak zna liczby). Tylko Papiery — reszta ekranów i Doradca AI bez cen sprzedaży. W `tests/leak.mjs` jako jawny wyjątek `ALLOW.accountant`.

## 7. Otwarte sprawy przed 22.12
- 30.11 baza SKUPOS-prod wyczyszczona do zera na prośbę właściciela (przyjęcia, wydania, klienci, dziennik, ustawienia operacyjne). Zostały: firma, konta (w tym 6 testowych), cennik z cenami, uprawnienia ról. Kopia w schemacie `backup_20261130` — usunąć po 7.12.2026.
- 2.12: firma testowa właściciela w SKUPOS-prod ma przyjęcia FPO/2026/12/0008–0011 (0008 i 0009 z numerami ze starego błędu aplikacji, 0001–0007 nigdy nie istniały). **Decyzja właściciela 2.12: zostawić** — to firma testowa; firmy z pilotażu mają własną numerację od 0001.
- 2.12: **0008 (`uprawnienia_punkty_truncate`) zastosowana na SKUPOS-prod 2.12.2026** (zgoda właściciela; sprawdzone w cofniętej transakcji: właściciel dodaje punkt, TRUNCATE odrzucony). Naprawia „permission denied for table punkty” (zalogowani nie mieli SELECT/INSERT/UPDATE na `punkty`) i zabiera TRUNCATE rolom `anon`/`authenticated` na wszystkich tabelach (TRUNCATE omija RLS i zakaz kasowania przyjęć). Bez DROP i bez kasowania danych.
- Stan kasy jest jeden na firmę — przy kilku punktach „Gotówka w kasie” w widoku punktu jest błędna (opis i poprawka: ROADMAP.md § Stan, 6666). Do czatu „błędy i funkcje”.
- Czcionki Inter ładowane z Google Fonts (`@import` w bloku CSS) — dane IP użytkowników do Google (RODO, wyroki w DE). Przed pilotem: czcionki lokalnie.
- Repo prywatne + Cloudflare Pages + domena; tryb chmury jako domyślny (`wdrażamy`).
- Usunąć konta testowe; niespójność enumów ról; Cloudflare Worker / `agent-ai` jako proxy Doradcy.
- Resend SMTP, Sentry, kopie zapasowe (PITR), środowisko testowe.
- 2FA na Google, GitHub, Supabase.

- **Decyzje 3.12.2026 (pakiet):** korekta wagi/ceny po zapisie tylko kierownik albo właściciel, zawsze z powodem, wpis w dzienniku + powiadomienie właściciela; pracownik ma tylko „Cofnij” przez 30 s od zapisu. Limit ponad cennik domyślnie 3% (ustawia właściciel) — powyżej obowiązkowy powód + alert. Kolejność etapów jak w ROADMAP § Etapy 101–909. Otwarte (nie blokują 101): zdjęcie dowodu tylko do odczytu numeru i kasowane (RODO, prawnik; 404); kto płaci SMS klienta, token kwitu 30 dni (717); zdjęcia tabliczek wag od pilotów robi właściciel (808).
- **Portal klienta w chmurze pokazuje 0 zł** (RLS bez SELECT dla `client`, filtr po tablicach) — naprawa w 717. **Nie pokazujemy portalu pilotom przed 717.** Kontroler/marketing/księgowa mają kopię pulpitu pracownika — 707 (na pilotażu można ukryć).

## 8. Testy i jakość
- `npm test` = `tests/lint.mjs` (pełna kompilacja, 0 ostrzeżeń) + `tests/datalayer.test.mjs` + `tests/e2e.mjs` + `tests/audit.mjs` (audyt obliczeń: kontrolowany zestaw danych, niezależne przeliczenie pulpitu, przyjęć, magazynu, Papierów, PCC i historii, filtr metalu w Przyjęciach, przecinek w polach cen — 23 sprawdzenia) (Playwright, 17 sprawdzeń: menu, wszystkie ekrany Szefa bez błędów JS, brak poziomego przewijania na 390 px, FPO A4/80 mm, stały klient po tablicy, zapis przyjęcia + dziennik, CSV, kopia bez sesji, role).
- `tests/leak.mjs` (od 1.12, w `npm test`): szczelność cen sprzedaży metodą różnicową — te same dane z cenami sprzedaży ×1,37; każdy ekran/zakładka/szczegół przyjęcia/dokument FPO/kontekst AI roli bez uprawnień musi wyglądać identycznie. Plus słowa marża/zysk/cena sprzedaży i szerokość ≤ 390 px na każdym ekranie. Kontrole u właściciela pilnują, że test w ogóle działa. Wyjątki tylko w `ALLOW` (decyzje właściciela). Przeglądarka testowa z `prefers-reduced-motion` (bez count-up).
- `tests/audit_plac.mjs` (od 3.12, w `npm test`): audyt Placu — netto = brutto − tara − tara pojemnika (− kolor zdjęty z auta), grupowanie kolorów, progi limitu i zdjęć, tara historyczna, numer karty, wypłata z karty = FPO o sumie Σ zaokrąglonych pozycji, PCC per transakcja, tablica dwóch klientów bez autopodpięcia (20 sprawdzeń). e2e blok 15/15b: pełna wizyta Stal + Kolor, dwie kasy naraz, pracownik bez korekty, korekta kierownika. Bloki 1–14 e2e i pomiar tapnięć kreatora działają z `plac.szczelne=false` (ustawienie właściciela); `tests/field.mjs` mierzy też kasę stałego klienta przez Plac (próg ≤ 6 tapnięć, ≤ 10 s).
- `tests/format.mjs` (od 1.12, w `npm test`): każdy ekran każdej roli, ciemny i jasny — maks. 1 złota liczba, zero złota u ról bez zysku, ceny z przecinkiem, bez dat ISO. Wspólne przechodzenie ekranów: `tests/_crawl.mjs`.
- `tests/field.mjs` (od 2.12, 8888; `npm run test:teren`, osobne zadanie CI „teren”, STRICT): każda rola, 390 px, jasny i ciemny — kontrast AA na faktycznym tle, cele dotyku ≥ 48 px, strefa kciuka, tapnięcia przyjęcia stałego klienta (≤ 10, ≤ 20 s). Nowe przyciski: min. 48 px (reguła globalna `:where(.sk-root)` daje min-height; szerokość ikon ustaw ręcznie). Tekst na szmaragdzie: `--onAccent`, nigdy `#fff`. Kolory tekstu tylko z tokenów (`var(--…)`), nie hex z ciemnego motywu.
- GitHub Actions uruchamia testy na każdym pushu do `main` (3 równoległe zadania: e2e, ekrany, teren).
- Po zmianach UI: zrzuty ekranów telefon (390 px) i laptop (1440 px), tryb ciemny i jasny, każda rola.
