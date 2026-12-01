# Etykiety pieniędzy — co dokładnie liczy każda liczba (2222, 1.12.2026)

Jedna zasada: **złoto tylko na jednej liczbie na ekranie** i tylko wtedy, gdy to zysk. Wydatki, podatki, wartości magazynu — kolor tekstu.
Obliczenia się NIE zmieniły (CLAUDE.md § Pieniądze, audyt 23/23). Zmieniły się nazwy, kolory i puste stany.

| Ekran | Etykieta (było → jest) | Co liczy | Kolor |
|---|---|---|---|
| Pulpit — hero | „Dzisiejszy zysk” → **„Zarobisz na dzisiejszym skupie”** | waga dzisiejszych przyjęć × (cena odniesienia − cena zapłacona). Cena odniesienia: cennik sprzedaży, a gdy brak — najwyższa wiarygodna cena odbiorcy (`refSellPrice`). To zysk **do zrealizowania** przy sprzedaży, nie gotówka. | złoto |
| Pulpit — „Ten miesiąc” | „Marża na sprzedanym” → **„Marża zrealizowana”** | `calcWynik`: sprzedaż w miesiącu − koszt sprzedanego towaru (średnia cena skupu). Gdy w miesiącu nie było sprzedaży: „Pojawi się po pierwszym wywozie” zamiast „0 zł”. | tekst (czerwień przy stracie) |
| Pulpit — „Zysk 7 dni” | bez zmian | suma „Zarobisz…” z 7 dni | tekst (słupki złote — tło, nie liczba) |
| Pulpit / Przyjęcia — wiersz przyjęcia | „· +1473 zł” | zysk do zrealizowania na tym przyjęciu | szary (było złoto ×40) |
| Szczegóły przyjęcia | „zysk +1023 zł” przy pozycji | zysk do zrealizowania na pozycji | szary |
| Arkusz „Zarobisz dziś — per odbiorca” | „Wg Twojego cennika” | ta sama liczba co hero pulpitu | złoto (jedyne w arkuszu) |
| Magazyn | „Zysk z towaru na placu” → **„Zysk na placu”** | stan × (cena sprzedaży − średni realny koszt zakupu); materiały bez ceny sprzedaży pominięte | złoto |
| Magazyn › Konsolidacja | „Zysk po transporcie” | zysk na placu − koszt kursów | tekst (było zielone); tylko właściciel |
| Papiery — hero | „Marża na sprzedanym” → **„Marża zrealizowana”** | jak na pulpicie, za wybrany miesiąc; pusty stan gdy brak sprzedaży | złoto |
| Papiery › Więcej liczb | „Zysk po kosztach KUP” | marża zrealizowana − koszty uzyskania przychodu | tekst (było złoto) |
| Papiery — PCC | „PCC 2% do zapłaty” | per transakcja, `pccOf` | tekst (było szmaragd = „dobrze”) |
| Doradca › Analiza | „Poprzedni miesiąc” (wydatki na skup) | suma przyjęć poprzedniego miesiąca | tekst (było złoto); kwoty skrócone („985,4 tys. zł”) |

Dlaczego „Zarobisz na dzisiejszym skupie”, a nie „Dzisiejszy zysk”: w pierwszym tygodniu pilotażu, zanim skup cokolwiek sprzeda do huty, pulpit pokazywał „zysk 10 tys.” i „marża 0 zł” jednocześnie. Teraz obie liczby mówią prawdę o tym, czym są: jedna — ile zarobisz na tym, co dziś kupiłeś; druga — ile już zarobiłeś na tym, co sprzedałeś.

## Format polski (wszystkie ekrany)
- Ceny z przecinkiem: „1,20 zł/kg”, procenty „7,6%”. Pliki dla urzędów i księgowej (PCC-4 .txt/.csv, raporty .txt) bez zmian.
- Daty: „1 gru”, z rokiem tylko gdy inny niż bieżący (`dataPL` w `app.js`, w `ui/` jako `L.dataPL`).
- Pilnuje: `tests/format.mjs` (każdy ekran każdej roli, ciemny i jasny).
