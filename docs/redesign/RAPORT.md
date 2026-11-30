# Redesign SkupOS — raport na rano (30.11.2026)

**Porównanie przed / po (każdy ekran, telefon + komputer):** https://wojtiawge-prog.github.io/SKUPOS-/docs/redesign/porownanie.html
**Aplikacja:** https://wojtiawge-prog.github.io/SKUPOS-/ (na telefonie zamknij i otwórz, żeby wczytała nową wersję)

## Stan
- Build ✓ · lint (pełna kompilacja, 0 ostrzeżeń) ✓ · testy e2e 17/17 ✓ · **0 błędów JS** na wszystkich 52 trasach × 7 ról × 390/1440 px.
- Pełny scenariusz przeszedł: przyjęcie FPO jako pracownik (kreator, klawiatura, 2 metale, błąd walidacji, zapis, dokument FPO A4/80 mm), zysk per odbiorca jako właściciel, portal klienta.
- Logika, obliczenia, baza, RLS, Edge Functions, autoryzacja: **bez zmian** (wyjątek bezpieczeństwa niżej).

## Co zrobione
**Fundament:** tokeny „kolory pieniędzy” (ciemny domyślny: #0A0F0D / #121A16 / #18221D, szmaragd #10B981, złoto #D4A537 tylko na zysk, metale wg briefu), Inter, promienie 12–16, cienie, ruch. Jedno źródło prawdy: zmienne CSS w `app.js` + `tailwind.config.cjs`. Jasny motyw („plac, słońce”) przerobiony na tę samą paletę z wysokim kontrastem.

**Biblioteka (`ui/`):** karta KPI ze sparkline i trendem, licznik count-up, chip metalu, chip filtra, karta przyjęcia, bottom sheet (przeciąganie, modal na komputerze), kreator kroków, klawiatura numeryczna, pusty stan, skeleton, przyciski.

**Szkielet:** sidebar zwijany 240 ↔ 72 px z płynnym „pill” (framer-motion), tooltipy, badge zgłoszeń, grupa „Więcej”; dolny pasek z centralnym „+ Przyjęcie”; **Ctrl+K** (sekcje, klienci po nazwisku/tablicy, przyjęcia po numerze, materiały); przejścia ekranów; wszystkie arkusze na nowym bottom sheet; `prefers-reduced-motion` dla CSS i framer-motion.

**Ekrany kluczowe (od zera):**
- Pulpit właściciela: „Dzisiejszy zysk” złotem (tap → zysk per odbiorca + najlepszy miks + struktura skupu), 3 KPI (tonaż, gotówka, zysk 7 dni), „Do zrobienia” tylko gdy trzeba działać, miesiąc z celem, ostatnie przyjęcia jako karty.
- Pulpit pracownika: wielki „Nowe przyjęcie”, liczniki dnia, zadania z odhaczaniem, ostatnie przyjęcia — bez cen sprzedaży i marż.
- Nowe przyjęcie: kreator Klient → Metal → Waga → Podsumowanie, duża klawiatura (telefon), stały klient po tablicy, błędy walidacji przenoszą do właściwego kroku, checkmark + wibracja po zapisie.
- Przyjęcia: karty, grupowanie po dniach z sumami, chipy (okres, FPO/KPO, metal), filtr klienta z Ctrl+K.
- Portal klienta: hero „Zarobione w tym miesiącu”, dostarczone kg, ostatnia wizyta; logowanie w nowych kolorach.

**Pozostałe ekrany** (Ceny, Konkurencja, Magazyn, Wywozy, Wynik, Papiery i podatki, Zadania, Zgłoszenia, Eksport/kopia, Podpowiedzi, Doradca AI, Kierowca, menu Szef, dokument FPO/KPO, portal klienta — zakładki): przeniesione na nowe tokeny i atomy (karty, przyciski, pola, nagłówki sekcji, arkusze), bez emoji, bez turkusowych akcentów.

## Mapa: stare miejsce → nowe miejsce
| Przed | Po |
|---|---|
| Karta „Wypłacono dziś” (hero) | Przyjęcia → karta „Wypłacono”; pulpit pokazuje teraz zysk |
| „Gotówka dziś” | KPI „Gotówka dziś” → tap: stan kasy rano → „Gotówka w kasie” |
| Przyjęć / masa dziś | KPI „Tonaż dziś” (+ licznik w hero) |
| Wartość magazynu | Magazyn → „Wartość (koszt skupu)” |
| Pasek cen skup/huta | Ceny (cennik) + arkusz „Zysk per odbiorca” |
| Wykres 14 dni | KPI „Zysk 7 dni” (słupki) + trend % w kartach |
| Cel miesiąca | Karta „Ten miesiąc — ile zarabiam” → „Ustaw cel” |
| Struktura skupu (paski metali) | Arkusz „Zysk per odbiorca” → „Struktura skupu dziś” |
| Kanał „Na żywo” | „Ostatnie przyjęcia” na pulpicie |
| Formularz przyjęcia (1 długi ekran) | Kreator 4 kroków (wszystkie pola i wymogi FPO/KPO zostały) |
| „Dodaj pozycję z cennika” / „Najczęściej skupowane” | Krok „Metal” (wyszukiwarka, chipy grup, cały cennik) |
| Pochodzenie, oświadczenie, płatność, zdjęcie towaru | Krok „Podsumowanie” |
| Filtr FPO/KPO w Przyjęciach | Chipy + nowe: okres, metal, klient |
| Desktop: dolny pasek przerobiony CSS-em | Prawdziwy sidebar (7 pozycji + „Więcej”) |
| Pływający przycisk „Przełącz profil” (test) | Menu Szef/Więcej (telefon), prawy dolny róg (komputer) |
| Raport dnia, Zespół, Kontrole i terminy | Bez zmian, pod pulpitem; terminy ≤ 7 dni także w „Do zrobienia” |

## Decyzje podjęte samodzielnie
1. **Tailwind bez preflight + migracja ekran po ekranie.** Stare ekrany mają style inline — reset by je rozbił. Nowe komponenty: JSX + Tailwind + framer-motion w `ui/`.
2. **Ciemny motyw domyślny** (brief), jasny zostaje jako opcja „plac, słońce” w menu.
3. **„Dzisiejszy zysk” = kg × (najlepsza cena odbiorcy, a gdy brak — cena z cennika − cena skupu).** To zysk do zrealizowania przy sprzedaży; `calcWynik` (marża na sprzedanym) bez zmian.
4. **Gotówka w kasie** potrzebuje stanu kasy rano — dodałem pole w ustawieniach (`cashStart`/`cashDay`). Bez wpisu karta pokazuje wypłaty gotówką z dziś.
5. **Trend „vs zwykle o tej porze”**: dzisiejszy zysk i tonaż porównuję ze średnią poprzednich dni do tej samej godziny — rano nie świeci się na czerwono tylko dlatego, że dzień trwa.
6. **Klawiatura numeryczna tylko na telefonie**; na komputerze pole wagi ma autofokus.
7. **Testy e2e dostosowane do kreatora** (te same sprawdzenia, nowa ścieżka kliknięć) + nowy `npm run lint`.
8. **Emoji usunięte z ekranów**; zostały w treściach dla klientów (SMS/posty marketingowe) i w promptach AI.
9. **Bezpieczeństwo (jedyna zmiana poza wyglądem):** pracownik widział „Wartość (ceny sprzedaży)” i „Zysk po transporcie” w konsolidacji transportu (Magazyn) — ukryte dla nie-właściciela. Pasek cen huty na pulpicie też tylko dla właściciela.
10. **Księgowy nadal widzi sprzedaż i marżę w „Papiery i podatki”** — potrzebne do podatków; uprawnień nie ruszałem. Twoja decyzja, czy tak zostaje.
11. **Tag `pre-redesign`** jest lokalnie; push tagów blokuje proxy sesji. Punkt powrotu = commit `d3bfe06`.

## Druga runda (30.11, przed południem)
- **Ceny:** tabela → karty pogrupowane po metalach, chipy filtrów, cena skupu duża, huta i marża pod spodem (tylko właściciel), kłódka zamiast edycji u pracownika. Usunięty fałszywy napis „notowania: dziś 8:00” (był na sztywno, niezależnie od danych).
- **Papiery i podatki:** 1 liczba hero (marża złotem) + 2 KPI; zysk po kosztach, dokumenty, FPO/KPO i magazyn po rozwinięciu „Więcej liczb”.
- **Zakładki** (Ceny/Konkurencja, Magazyn/Wywozy, itd.) z płynnym pillem.
- **Zysk złotem** także w Magazynie („Potencjalny zysk”) i Papierach; wszystkie zielenie ujednolicone do szmaragdu; menu „Szef” bez tęczy.
- **Kody BDO** jako neutralny chip z kropką metalu (czytelne w jasnym motywie).
- **Portal klienta:** zamiast sztywnego „saldo 0 zł · wszystko wypłacone” — prawda z danych: „wypłacone na miejscu” albo „w tym przelewem: X zł”.
- **Trend na pulpicie** porównuje dziś do tej godziny z poprzednimi dniami do tej samej godziny (bez absurdalnych +1000% na danych pokazowych).

## Znane problemy / czego nie zrobiłem
- Wynik, Magazyn (lista stanów), Doradca, Wywozy, Konkurencja, Zadania: nowe kolory i atomy, układ wewnątrz bez większej przebudowy — wyglądają spójnie, ale nie są jeszcze na komponentach z `ui/`.
- W danych pokazowych nie ma odbiorców → zysk liczy się z cennika. Dodaj 1–2 odbiorców w Magazynie, żeby zobaczyć „per odbiorca”.
- Chipy filtrów mają 36 px wysokości (poniżej 48 px) — świadomie, to nie są przyciski z placu; przyciski kreatora i klawiatura mają 52–60 px.
- Lint = pełna kompilacja esbuild (0 ostrzeżeń). ESLint nie był skonfigurowany w projekcie.
- Stare komponenty (`Intake`, `Transakcje`, `TxRow`) zostały w kodzie nieużywane — ułatwiają cofnięcie pojedynczego ekranu.

## TOP 10 do sprawdzenia rano na telefonie
1. Zamknij i otwórz aplikację → ciemny motyw, pulpit „Dzisiejszy zysk”, liczby się „przewijają”.
2. **Przyjęcie FPO w kreatorze od A do Z**: dane, tablica, metal, klawiatura, „Kolejny metal”, podsumowanie, zapis → dokument.
3. Stały klient: Firma → wpisz tablicę znanego klienta → „Stały klient” uzupełnia dane i towary.
4. Tap w „Dzisiejszy zysk” → arkusz per odbiorca; przeciągnij w dół, żeby zamknąć.
5. Tap w „Gotówka dziś” → wpisz stan kasy rano → karta pokazuje „Gotówka w kasie”.
6. Menu → „Przełącz profil” → Pracownik: sprawdź Dziś, Ceny, Magazyn, Przyjęcia — **nigdzie cen sprzedaży ani marż**.
7. Przyjęcia: chipy okresu/metalu, wyszukiwarka, otwarcie dokumentu.
8. Komputer: zwiń sidebar, najedź na ikonę (tooltip), Ctrl+K → „mied”.
9. Menu → Jasny motyw → czytelność w słońcu.
10. Portal klienta (`/klient/`) → logo, kolory, przycisk rejestracji.

## Jak cofnąć
- Całość: `git checkout d3bfe06` (= `pre-redesign`) albo revert merge'a na `main`.
- Gałąź z pracą: `redesign-v2`.
