# Redesign SkupOS — plan (etap 0)

Gałąź: `redesign-v2` · punkt powrotu: tag `pre-redesign` (lokalnie; push tagów blokuje proxy sesji — commit `f`-owy na `main` przed redesignem to też punkt powrotu).

## Stack i ograniczenia
- Aplikacja: jeden plik `app.js` (React 18, `React.createElement`, style inline, ~6000 linii) + `cloud.js` (logowanie, synchronizacja) + `datalayer.js`. Brak routera: zakładki `tab` w stanie `App`.
- Nowe: Tailwind 3.4 **bez preflight** (stare ekrany ze stylami inline nie dostają resetu), framer-motion, clsx/tailwind-merge (styl shadcn/ui). Nowe komponenty w `ui/*.jsx` (JSX), migracja ekran po ekranie.
- Tokeny: jedno źródło prawdy = zmienne CSS w bloku `CSS` w `app.js` (`.sk-root` / `.sk-light`) + `tailwind.config.cjs` czyta te same zmienne (`--c-*`, RGB).
- Logika biznesowa, obliczenia, baza, RLS, Edge Functions, autoryzacja: **bez zmian**.

## Inwentarz ekranów × role (stan przed)
| Ekran (zakładka) | Właściciel | Kierownik | Pracownik | Kierowca | Księgowy | Marketing | Kontroler |
|---|---|---|---|---|---|---|---|
| Dziś (Pulpit / KierowcaHome) | ✓ | ✓ | ✓ | ✓ (odbiory) | ✓ | ✓ | ✓ |
| Przyjęcie (formularz FPO/KPO) | ✓ | ✓ | ✓ | – | – | – | – |
| Ceny (cennik) + Konkurencja | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| Magazyn + Wywozy | ✓ | ✓ | ✓ | Wywozy | – | – | – |
| Przyjęcia (lista) | ✓ | ✓ | ✓ | – | ✓ | – | ✓ |
| Wynik (inteligencja cen) | ✓ | – | – | – | – | – | – |
| Papiery i podatki (PCC-4, BDO, eksport) | ✓ | – | – | – | ✓ | – | – |
| Zadania | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Zgłoszenia (prośby klientów) | ✓ | ✓ | – | – | – | – | – |
| Eksport, kopia, dziennik | ✓ | – | – | – | – | – | – |
| Podpowiedzi (nadzorca) | ✓ | – | – | – | ✓ | ✓ | – |
| Doradca AI | ✓ | – | – | – | ✓ | ✓ | – |
| Punkty skupu (tylko chmura) | ✓ | – | – | – | – | – | – |
| Menu „Szef/Więcej” (+ motyw, duży tekst, wyloguj) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Dokument przyjęcia (FPO/KPO, wydruk A4/80 mm) | ✓ | ✓ | ✓ | – | ✓ | – | ✓ |
| Portal klienta (`/klient/`) | klient | | | | | | |

Powtórzenia przed: „Wypłacono dziś” w karcie hero i w liście; pasek cen huty + cennik; miesiąc w karcie + w Papierach; 2× lista ostatnich przyjęć (pulpit i Przyjęcia).

## Kolejność
1. Fundament: tokeny, Inter, promienie, kolory metali, Tailwind + framer-motion w buildzie.
2. Szkielet: sidebar zwijany z pillem + grupa „Więcej”, dolny pasek + FAB, Ctrl+K, bottom sheet dla wszystkich arkuszy.
3. Kluczowe: pulpit właściciela, pulpit pracownika, kreator przyjęcia, Przyjęcia, portal klienta.
4. Pozostałe ekrany: wspólne atomy (`Card`, przyciski, pola, sekcje) na nowych tokenach + poprawki tam, gdzie zrzut pokaże problem.
5. QA: testy e2e, zrzuty po (wszystkie role × trasy × 390/1440), brak marż u pracownika, reduced motion, PWA.
