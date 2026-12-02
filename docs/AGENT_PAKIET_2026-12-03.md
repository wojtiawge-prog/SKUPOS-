# SkupOS — pakiet dla agenta (3.12.2026)

> Jedna wiadomość = cały plan. Przeczytaj wszystko, potem zrób kroki z sekcji 0.
> Przegląd ze zrzutami wszystkich pulpitów: https://claude.ai/artifact/5BbWsJLVem352aZv41dmZS
> Zasady z `CLAUDE.md` obowiązują bez zmian: każda zmiana = `npm run build` → `npm test` → zrzuty 390/1440 (ciemny + jasny, każda dotknięta rola) → commit z paczką → podbicie `CACHE` w `sw.js` → raport „zrobione / dalej / 1 decyzja”. Nic na produkcję bez „wdrażamy”. Migracje: plik + test, na SKUPOS-prod dopiero po „potwierdzam”, nigdy DROP bez zgody. Obliczeń pieniędzy (CLAUDE.md § Pieniądze) nie psujemy — audyt 23/23 musi przechodzić.

---

## 0. Co robisz TERAZ (w tej kolejności)

1. Jeśli masz rozpoczęty krok (np. hardening S1–S17) — dokończ go i zapisz stan.
2. Dopisz do `ROADMAP.md` sekcję **„Etapy 101–909 + 717/727”** (tabela: komenda | etap | zakres | gotowe, gdy — z tego pliku) i komendy do `CLAUDE.md` § 5. Dopisz do `CLAUDE.md` § 7 decyzje z sekcji 2.
3. **Wykonaj etap 101** (sekcja 4) — autonomicznie, przez noc. Rano krótki raport ze zrzutami.
4. Nie zaczynaj kolejnego etapu bez mojej komendy.

---

## 1. Komendy i kolejność

Nowa seria nie koliduje z 111–999 ani 1111–9999. Jedna komenda = cały etap w jednej sesji (albo kilku, jeśli trzeba — wtedy raport po każdej).

| Komenda | Etap | Kiedy |
|---|---|---|
| 101 | Przyjęcie szczelne + funkcja „Plac” | przed 22.12 — **obowiązkowo** |
| 303 | Kasa per punkt, statusy wypłaty, zamknięcie dnia | przed 22.12 — **obowiązkowo** |
| 202 | Odciągi i jakość materiału | przed 22.12 |
| 404 | Prawo i bezpieczeństwo placu | przed 22.12, jeśli starczy czasu |
| 8888 | Przegląd terenowy (bez zmian, ROADMAP) | przed 22.12 |
| 9999 | Próba generalna GO / NO-GO (bez zmian, ROADMAP) | przed 22.12 |
| 505 | Licznik oszczędności + raport pilotażu | w pilotażu (22.12–5.01) |
| 606 | Pulpit właściciela 2.0 | w pilotażu |
| 717 | Panel klienta, który działa | w pilotażu |
| 707 | Pulpity ról (kontroler, księgowa, marketing, kierowca) | po pilotażu |
| 727 | Panel klienta: firmy i lojalność | po pilotażu |
| 808 | Waga → SkupOS (Web Serial) + mostek wagi z kamerami | po pilotażu |
| 909 | Automatyzacje | po pilotażu |

Kolejność przy braku czasu: **101 → 303 → 202 → 404**. Bez 101 i 303 pilotaż nie startuje.

---

## 2. Decyzje właściciela (zapisz w CLAUDE.md § 7)

- **Korekta wagi/ceny po zapisie:** tylko kierownik albo właściciel, zawsze z powodem, wpis w dzienniku + powiadomienie do właściciela. Pracownik ma tylko „Cofnij” przez 30 s od zapisu.
- **Limit ponad cennik:** domyślnie 3% (ustawialny przez właściciela). Powyżej — obowiązkowy powód + alert do właściciela.
- **Kolejność etapów:** jak w sekcji 1.
- **Otwarte (nie blokują 101):** (a) zdjęcie dowodu — propozycja: tylko do odczytu numeru, potem kasowane (RODO, czeka na prawnika; dotyczy 404); (b) kto płaci SMS logowania klienta i ważność tokenu kwitu — propozycja 30 dni (dotyczy 717); (c) zdjęcia tabliczek wag od pilotów — robi właściciel (dotyczy 808).

---

## 3. Znalezione problemy (napraw przy okazji wskazanych etapów)

- **Portal klienta w chmurze zawsze pokazuje 0 zł** — RLS nie daje roli `client` SELECT na `transakcje`/`pozycje`, a `ClientApp` (`app.js` ~5486) filtruje po tablicach wpisanych przez klienta. Naprawa w 717. **Nie pokazujemy portalu pilotom przed 717.**
- **Kontroler, marketing, księgowa** mają kopię pulpitu pracownika — 707 (na pilotażu można te role ukryć).
- **Kasa jedna na firmę** (znany błąd z 6666) — 303.
- Drobne (zrób w 101): dane pokazowe kierowcy z Pomorza (Kościerzyna, Kartuzy, Bytów, Chojnice) zamiast Śląska; czerwony pasek „PILNY ODBIÓR” wielkimi literami → bursztynowy chip bez WIELKICH liter; pływający przycisk „Właściciel” na 1440 px zasłania listę (sprawdź, że w chmurze go nie ma, w podglądzie przesuń); „Witaj w zespole” znika po pierwszym przyjęciu w punkcie / nie dla kierownika, gdy punkt ma przyjęcia.

---

## 4. Etap 101 — Przyjęcie szczelne + „Plac”

**Zasada:** każde auto na placu ma JEDNĄ otwartą kartę wizyty i każde ważenie MUSI trafić do konkretnej karty. Nie ma ważenia „luzem”. Kasa wypłaca kartę raz, jednym FPO.

Realia: mały skup (2–3 tys. m²), jedna najazdowa na stal, kolor ważony na małej wadze w kontenerze, kasa w kontenerze, 1–2 osoby, w sobotę 20 aut naraz (stal / kolor / stal + kolor). Bez inwestycji w sprzęt.

### 4.1 Karta wizyty („+ Auto”, ~5 s)
- Tablica (duża klawiatura, po 3 znakach podpowiedź stałych klientów) albo skan QR z portalu klienta (gdy będzie 717), albo „Bez auta” (pieszy/wózek).
- Typ jednym tapnięciem: **Stal · Kolor · Stal + Kolor**.
- Duży numer karty 1–99 (pracownik daje kierowcy kartkę z tym numerem) + **stały kolor tła karty**.
- Tablica ≠ tożsamość: służy do otwarcia karty i podpowiedzi; osobę i tak potwierdza kasa (dowód, FPO).

### 4.2 Ekran wagowego = siatka kafli aut na placu
- Kafel: numer, tablica, kropki stal/kolor, czego brakuje („czeka na tarę”), czas na placu. Najstarsze u góry.
- Tylko 3 przyciski: **„+ Auto”, „Waż”, „Do kasy”**.
- Działa na 1 urządzeniu (jedna osoba robi wszystko) i na kilku naraz (wagowy telefon + kasa PC) — lista na żywo (realtime).

### 4.3 Ważenie
- **Stal (najazdowa):** kafel → „Brutto” → zapis → auto „czeka na tarę” → po rozładunku „Tara” → netto liczy się samo.
- **Kolor (kontener):** kafel albo numer z kartki → metal z siatki (8 najczęstszych dużymi kaflami) → masa → zapis; dowolna liczba ważeń na tę samą kartę, dowolna kolejność względem stali.
- **Biblioteka tar:** pojemniki z numerem i tarą (Szef → Wagi i tary); wybór „Kosz 3” odejmuje tarę.
- **Pole wagi zablokowane, dopóki nie wybrano karty.**
- Ekran ważenia: numer i tablica wielkimi literami na pół ekranu, kolor tła karty.
- Potwierdzenie przed zapisem: „46 kg mosiądzu → nr 14, GD 12345?” + duże „Tak”.
- „Cofnij” przez 30 s; potem korekta tylko kierownik/właściciel z powodem (sekcja 2).
- **Limit ponad cennik** 3% → powód + alert.

### 4.4 Zdjęcia
- Ustawienie właściciela: zdjęcie obowiązkowe **zawsze / tylko kolory / powyżej X zł** (domyślnie: kolory zawsze).
- Najazdowa: **zdjęcie kabiny obowiązkowe przy brutto i przy tarze** (pasażerowie, którzy wysiadają przed tarą, to typowy trik).
- Podpowiedź w aparacie: „złap ładunek i wyświetlacz wagi”.

### 4.5 Tara historyczna (anty-oszustwo bez kamer)
- SkupOS pamięta tarę auta po tablicy (średnia z ostatnich wizyt).
- Odchylenie > 50 kg (ustawialne) → alert dla wagowego i właściciela: „GD 12345 zwykle 1840 kg, dziś 1690 kg (−150 kg)”.
- Nowe auto bez historii — brak alertu, tara zapisuje się do historii.

### 4.6 Do kasy
- Gdy wszystko z typu wizyty zważone (albo „Do kasy” ręcznie) → karta w kolejce kasy na żywo.
- Statusy wizyty: **otwarta → do wypłaty → wypłacona** (część kasowa w 303, ale statusy i kolejkę zrób już tu).
- Kasa: dane klienta (stały z historii / nowy wpisany) → **jedno FPO na całą wizytę** (stal netto + kolory, A4 i 80 mm, źródło pochodzenia i oświadczenia dla osoby fizycznej) → wypłata → wypłacona. **Drugiej wypłaty tej samej karty nie da się zrobić.**
- Alert: karta otwarta dłużej niż X min (domyślnie 40).

### 4.7 Stały klient
- Cel: **≤ 10 s i ≤ 6 tapnięć** dla stałego klienta (podpowiedź ostatnich metali, płatność i wydruk domyślne). Zmierz skryptem jak w 8888.

### 4.8 Dane
- Migracja bez DROP: tabela wizyt (`wizyty`: numer, tablica, typ, status, punkt_id, czasy, klient_id), brutto/tara/tara_pojemnika/odciąg w pozycjach, biblioteka tar, historia tar po tablicy, powody korekt. RLS per firma i punkt (jak 0007). Pracownik nie zmieni zapisanej wagi.
- Tryb podglądu (local) z danymi pokazowymi: kilka aut na placu w różnych stanach.

### 4.9 Gotowe, gdy
- e2e: wizyta Stal+Kolor (brutto → 2 ważenia koloru → tara → do kasy → jedno FPO → wypłacona); druga wypłata odrzucona; zapis bez karty niemożliwy; zapis bez zdjęcia odrzucony przy ustawieniu „zawsze”; pracownik nie zmieni zapisanej wagi; alert tary historycznej; limit ponad cennik wymaga powodu.
- Audyt obliczeń: netto = brutto − tara − tara pojemnika; suma FPO = suma pozycji; PCC liczone per transakcja jak dotąd.
- `tests/leak.mjs` i `tests/format.mjs` bez nowych wyjątków.
- Zrzuty: siatka kafli z 8 autami, ekran ważenia, kolejka kasy — 390 i 1440 px, ciemny i jasny.

---

## 5. Etap 303 — Kasa per punkt i zamknięcie dnia
- Naprawa: stan kasy osobno dla każdego punktu (`punkt_id` w kasie, migracja bez DROP).
- Otwarcie dnia (kwota startowa), KP/KW, wypłaty z kart wizyt schodzą same.
- Zamknięcie dnia: przeliczenie nominałów, rozbieżność od razu do właściciela, kto zamknął.
- Alert „w kasie ponad X zł — zrób wpłatę do banku”.
- **Alert dzień przed szczytem:** „jutro (piątek) zwykle wypłacasz ~15 tys. zł — przygotuj gotówkę, w tym drobne” (średnia z historii dzień tygodnia).
- Raport dnia z kasą wysyłany automatycznie o 20:00 (na pulpicie zamiast dwóch dużych przycisków zostaje 1 linijka).
- Gotowe, gdy: suma kas punktów = kasa firmy; zamknięcie z różnicą tworzy alert; pracownik widzi tylko kasę swojego punktu.

## 6. Etap 202 — Odciągi i jakość
- Potrącenie w pozycji: kg albo %, powód z listy (woda, plastik/izolacja, ziemia, olej, inny metal, inne) + zdjęcie.
- Odciąg na FPO A4 i 80 mm (masa przed i po).
- Karta wzorców gatunków (zdjęcie + opis przy wyborze metalu: miedź I / II / złom miedzi, mosiądz, chłodnice…).
- Podpowiedź „ten klient zwykle przywozi: …” + ostrzeżenie, gdy dziś droższy gatunek niż zwykle.
- Statystyka odciągów per dostawca i per pracownik (tylko właściciel).
- Gotowe, gdy: FPO z odciągiem zgodne z wzorem; audyt rozszerzony o odciągi.

## 7. Etap 404 — Prawo i bezpieczeństwo placu
- Lista towarów podejrzanych (włazy/kratki, trakcja i szyny, brąz cmentarny, kable z oznaczeniami operatorów) → dodatkowe pytanie o pochodzenie + zdjęcie obowiązkowe + opcjonalna blokada do zgody szefa (ryzyko: art. 292 KK, paserstwo nieumyślne).
- Limity osoby fizycznej: alert, gdy ten sam klient X razy dziś albo duże ilości kabla.
- Wagi: numer, data ważności legalizacji, alert 30 dni przed; codzienny test wzorcem 10 kg (2 tapnięcia, wynik w dzienniku).
- „Teczka kontroli” jednym kliknięciem: FPO z okresu, KPO, legalizacja, ewidencja BDO.
- Zdjęcie dowodu: po decyzji (a) z sekcji 2.
- Gotowe, gdy: przyjęcie towaru z listy wymaga pytania i zdjęcia; alert legalizacji na pulpicie właściciela i kierownika.

## 8. Etap 505 — Licznik oszczędności (w pilotażu)
- Karta właściciela „SkupOS w tym miesiącu”: zarejestrowane odciągi (kg i zł), zatrzymane korekty, alerty tary historycznej, wykryte różnice kasy, przyjęcia ze zdjęciem, średni czas przyjęcia. Każda liczba z danych, z rozwinięciem „skąd”. Zero przykładowych liczb.
- Raport PDF po 14 dniach pilotażu z logo skupu — argument do podpisania umowy.
- Punkt odniesienia: dane z 1. dnia pilotażu.

## 9. Etap 606 — Pulpit właściciela 2.0 (w pilotażu)
- Blok „Wymaga Twojej uwagi” (maks. 3, reszta w arkuszu): korekty, ceny ponad limit, odciągi, kasa, tara historyczna, legalizacja, towary podejrzane.
- „Kto ile płaci”: pracownik względem cennika (% i zł) → przyjęcia.
- Mini „Na placu → czas na wywóz” z zyskiem.
- „Zespół” → Szef; „Kontrole i terminy” → do bloku uwagi.
- Kierownik: widok zmiany (kto na placu, przyjęcia i tony na osobę) + „do zatwierdzenia”.
- Prognoza szczytu: „piątek 14–17 zwykle 25 aut — weź drugą osobę” (średnia z historii).
- Gotowe, gdy: maks. 1 złota liczba i maks. 3 KPI; pulpit ≤ 1,5 ekranu na 390 px.

## 10. Etap 717 — Panel klienta, który działa (w pilotażu)

**Twarde zasady:** klient widzi tylko przyjęcia przypisane do SWOJEJ karty (przypisanie robi skup, nigdy klient przez wpisanie tablicy); zero cen sprzedaży, marż, odbiorców i danych innych klientów (`tests/leak.mjs` z rolą `client`); portal markowy dla skupu (logo i nazwa duże, „SkupOS” mały dopisek), nigdy cen innych skupów; żadnych rankingów klientów, czatu, forum; push/SMS z ceną tylko za zgodą (art. 398 PKE), zgoda z datą, wypisanie jednym tapnięciem; przy cenach „orientacyjna, ostateczna po ważeniu”.

- **Dane:** migracja — powiązanie konta `client` z kartą klienta (`klienci.konto_id` albo `klient_konta`); funkcja `moje_przyjecia()` (security definer, ustawiony `search_path`) zwraca tylko przyjęcia klienta z `auth.uid()` i tylko pola dla klienta; `moj_cennik()` — ceny skupu. Testy PGlite: klient A nie widzi B ani innej firmy; bez powiązania = pusto; `client` dalej bez SELECT na `transakcje`.
- **Wejście przez kwit:** QR na kwicie 80 mm i A4 „Kwit i ceny w telefonie” z **jednorazowym niezgadywalnym tokenem** (nie numer FPO), ważnym 30 dni → widok tego kwitu bez logowania → „Zapisz moje kwity” → logowanie **numer telefonu + kod SMS** (bez hasła) → pierwsze logowanie z tokenu powiązuje konto z kartą z kwitu (karta ma już konto → potwierdzenie u pracownika). Plakat A4 z QR do cennika (Szef → Portal klienta). Kreator „Dodaj do ekranu głównego” (Android/iPhone, push na iPhonie tylko po dodaniu, iOS 16.4+).
- **Ekran startowy (stała kolejność):** 1) ceny dziś — 6 metali klienta (nowy: 6 najpopularniejszych) ze strzałką trendu + pełny cennik w arkuszu; 2) ostatni kwit (pusty stan 1 zdanie + 1 przycisk, nigdy „0 zł” jako hero); 3) duży przycisk „Wycena ze zdjęcia”; 4) godziny, adres, telefon, punkty.
- **Kwity:** lista + szczegół z podglądem FPO (bez danych wewnętrznych) + „Udostępnij / PDF”.
- **Alert cenowy:** „daj znać, gdy miedź > X zł/kg”, web push; SMS tylko gdy skup włączy i klient się zgodzi.
- **Wycena ze zdjęcia:** odpowiada pracownik/właściciel, nie AI; push po odpowiedzi.
- **Szef → Portal klienta:** włącz/wyłącz, logo, godziny, punkty, plakat, SMS (płatne), statystyka (zeskanowali QR / mają konto / mają alert). Karta klienta: „ma aplikację”, ręczne powiązanie/odłączenie (właściciel/kierownik, dziennik).
- **Gotowe, gdy:** e2e token kwitu → widok kwitu → logowanie (atrapa SMS) → powiązanie → start z cenami i kwitami → FPO; token otwiera tylko jeden kwit, wygasły = komunikat; leak i format dla `client`; zrzuty 390/1440.

## 11. Etap 707 — Pulpity ról (po pilotażu)
- **Kontroler** = pulpit nadużyć: przyjęcia bez zdjęcia, okrągłe wagi (100/200/500 kg), ten sam klient 3× dziś, korekty, odciągi wg pracownika, alerty tary, różnice kasy.
- **Księgowa** = terminy (PCC-4 do 7., JPK_V7 do 25., BDO) z licznikiem dni + braki dokumentów (FPO bez źródła/podpisu, „numer po synchronizacji”, KPO bez potwierdzenia) + paczka miesiąca jednym przyciskiem.
- **Marketing** = zmiany cen dziś + grafika 1080×1350 jednym przyciskiem + polecenia + uśpieni klienci (30 dni, akcje tylko za zgodą).
- **Kierowca** = masa szacunkowa + zdjęcie załadunku przy „Odebrane”, KPO z podpisem klienta na telefonie, kolejność trasy + jeden link nawigacji.
- **Pracownik** (dopisz już przy 101/606, jeśli tanio): ceny skupu dnia (top 6) na pulpicie, chipy stałych klientów.
- Gotowe, gdy: leak test dla każdej nowej karty.

## 12. Etap 727 — Panel klienta: firmy i lojalność (po pilotażu)
Najpierw firmy: 1) archiwum FPO/KPO/faktur + „Zestawienie za miesiąc” (PDF + CSV) dla księgowej; 2) zamów odbiór/kontener → Wywozy u kierowcy, status widoczny dla klienta; 3) kolejka na żywo „Na placu teraz: 2 auta” z danych „Plac” (bez nazw i tablic). Potem: 4) „Stały klient” — progi ustawia właściciel, pasek postępu, koszt programu widoczny dla właściciela, dopłata w cenie skupu na FPO; 5) polecenia — bonus po pierwszej dostawie poleconego > X kg, zatwierdza właściciel; 6) akcje z datą („Piątek miedziany +1 zł/kg 8–12”) → push do zgód + grafika.
Gotowe, gdy: zamówienie odbioru widoczne u kierowcy; zestawienie = suma kwitów (audyt); zasady liczenia zysku bez zmian.

## 13. Etap 808 — Waga i kamery (po pilotażu)
- **Web Serial** (Chrome PC/Android): „Pobierz wagę” zapisuje tylko stabilny odczyt; parsery 2–3 mierników z pilotażu (po zdjęciach tabliczek); wpis ręczny oznaczony i z powodem; iPhone — wpis ręczny + zdjęcie.
- **Mostek wagi (Raspberry Pi/ESP32) + kamery IP:** miernik RS-232/Ethernet → skrzynka → przy stabilnej wadze auto-zdjęcia (kabina + tablica na najazdowej, szalka w kontenerze) → „ważenie oczekujące” w „Placu”, wagowy tylko przypisuje do karty. Działa z każdym telefonem (przez serwer). Tryb awaryjny ręczny obowiązkowy.
- Prawo wagowe: zapis numeru ważenia z legalizowanego miernika jako wartość rozliczeniowa, ekran SkupOS pomocniczy — potwierdzić u producenta wagi/OUM przed sprzedażą.
- Monitoring: szablon tabliczki i klauzuli RODO, rozróżnienie zdjęć transakcji (dokumentacja) od nagrań (monitoring, art. 22² KP) — do prawnika.
- Wdrożenie: pilotaż sprzętowy w jednym punkcie dużego klienta, montaż przez lokalnego partnera.

## 14. Etap 909 — Automatyzacje (po pilotażu)
- Auto-cennik: zmiana ceny odbiorcy → podpowiedź ceny skupu przy marży docelowej (zatwierdza właściciel).
- Push/SMS o cenach do stałych klientów (tylko za zgodą).
- Auto-zlecenie wywozu przy progu tonażu metalu.
- Paczka miesiąca: PCC-4, ewidencja BDO, eksport dla biura.
- Automatyczny cennik (grafika 1080×1350) na grupę Facebook / kanał WhatsApp przy zmianie cen.
- Każda automatyzacja z wyłącznikiem i dziennikiem; nic nie wysyła się bez zgody.

## 15. Pomysły zapisane na później (bez komendy — nie rób bez polecenia)
- Skan MRZ dowodu aparatem w przeglądarce (bez zapisu zdjęcia; MRZ nie zawiera adresu — nowe dowody od 1.03.2015 nie mają adresu).
- Samorejestracja klienta przez QR w kolejce (adres, oświadczenia, źródło pochodzenia) — pracownik tylko porównuje z dowodem.
- Wirtualna kolejka z ekranem na bramie („obsługujemy nr 14, czekasz ~12 min”), płatność przelewem/BLIK z kwitu.
- Publiczna strona cennika skupu pod Google (skupos.pl/<skup>).
- Integracja API mObywatel (najpierw sprawdzić we wniosku zakres danych).

## 16. Czego NIE robimy
- Dostępu do danych po tablicy wpisanej przez klienta.
- Rankingów klientów, czatu, forum, porównań z innymi skupami.
- AI wyceniającej gatunek ze zdjęcia.
- Zapisywania zdjęć dowodów „na wszelki wypadek”.
- Drugiej wagi, kiosków, automatów do wypłat, ANPR — nie teraz.
- Pokazywania portalu klienta pilotom przed 717.
