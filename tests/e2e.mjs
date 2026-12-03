// SkupOS — testy end-to-end (Playwright). Uruchom: npm run build && npm test
// Lokalnie z własną przeglądarką: PW_CHROME=/ścieżka/do/chrome npm test
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL = "file://" + path.join(root, "index.html");
let failed = 0, passed = 0;
const ok = (name, cond, info = "") => { if (cond) { passed++; console.log("  ✓", name); } else { failed++; console.log("  ✗", name, info); } };

const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
// Chrome przy stronach file:// zapisuje localStorage asynchronicznie — zapis tuż przed reload/goto potrafi zginąć (migające testy).
// Każda strona: przed przeładowaniem / ponownym wejściem 0,5 s na zapis + strażnik, który wykrywa zgubioną pamięć.
let przywrocono = 0;
{ const _nc = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await _nc(o); const _np = c.newPage.bind(c);
    c.newPage = async () => { const p = await _np(); const r = p.reload.bind(p), g = p.goto.bind(p);
      // Gdy Chrome zgubi pamięć (strażnik __e2e zniknął), przywróć stan sprzed przeładowania i wczytaj jeszcze raz — tak działa przeglądarka na https.
      const safe = async (go) => {
        const snap = await p.evaluate(() => { localStorage.setItem("__e2e", String(Date.now())); return Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])); }).catch(() => null);
        await p.waitForTimeout(500); let res = await go();
        if (snap && !(await p.evaluate(() => !!localStorage.getItem("__e2e")).catch(() => true))) {
          przywrocono++; await p.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, snap);
          await p.waitForTimeout(500); res = await go();
        }
        return res;
      };
      p.reload = (x) => safe(() => r(x));
      p.goto = (u, x) => (p.url() === "about:blank" ? g(u, x) : safe(() => g(u, x)));
      return p; };
    return c; }; }
// bloki 1–14 testują kreator przyjęcia bez kart wizyt (właściciel może wyłączyć „Szczelne przyjęcie”); blok 15 = Plac (101), szczelne włączone
async function fresh(role, opt0 = {}) {
  const { szczelne, ...opt } = opt0;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, ...opt });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1200);
  if (!szczelne) { await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("sk_set_v2") || "{}"); s.plac = { ...(s.plac || {}), szczelne: false }; localStorage.setItem("sk_set_v2", JSON.stringify(s)); }); if (!role) { await p.reload(); await p.waitForTimeout(1500); } }
  if (role) {
    await p.evaluate((role) => { const u = JSON.parse(localStorage.getItem("sk_users_v2")); u.push({ id: "u_t", login: role, pass: "x", name: "Test " + role, role }); localStorage.setItem("sk_users_v2", JSON.stringify(u)); localStorage.setItem("sk_session_v2", JSON.stringify("u_t")); }, role);
    await p.reload(); await p.waitForTimeout(1500);
  }
  return { ctx, p, errs };
}
const txCount = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2") || "[]").length);

console.log("SkupOS e2e");
{ // 1. Start, nawigacja, wszystkie ekrany Szefa bez błędów
  const { ctx, p, errs } = await fresh();
  const nav = await p.evaluate(() => [...document.querySelectorAll("nav button")].map((b) => b.innerText.trim()));
  ok("menu: Dziś, Ceny, Przyjęcie, Magazyn, Szef", JSON.stringify(nav) === JSON.stringify(["Dziś", "Ceny", "Przyjęcie", "Magazyn", "Szef"]), JSON.stringify(nav));
  ok("brak przycisku fałszywej wagi", !(await p.locator('[title="Odczyt z wagi"]').count()));
  ok("karta 'Ten miesiąc — ile zarabiam'", await p.getByText("Ten miesiąc — ile zarabiam").isVisible());
  for (const it of ["Przyjęcia", "Wynik", "Papiery i podatki", "Zadania", "Zgłoszenia", "Eksport, kopia, dziennik", "Podpowiedzi", "Doradca AI"]) {
    await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(300);
    await p.locator(".sk-kat-item").filter({ hasText: new RegExp("^" + it.replace(/[,]/g, "\\$&") ) }).first().click(); await p.waitForTimeout(500);
  }
  const W = await p.evaluate(() => document.documentElement.scrollWidth);
  ok("nic nie wychodzi poza ekran (390 px)", W <= 391, "szerokość " + W);
  ok("zero błędów JS na wszystkich ekranach", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // FPO: wydruk wg wzoru Dz.U. 2013 poz. 1607 — A4 (2 egz.) i 80 mm
  const { ctx, p, errs } = await fresh();
  await p.getByRole("button", { name: "Nowe przyjęcie" }).click(); await p.waitForTimeout(500);
  ok("kreator: lista stałych klientów na start", await p.getByText("Najczęściej przyjeżdżają").isVisible().catch(() => false));
  await p.getByRole("button", { name: /^Nowy klient/ }).click(); await p.waitForTimeout(400);
  await p.getByPlaceholder("Imię").fill("Jan"); await p.getByPlaceholder("Nazwisko").fill("Kowalski");
  await p.getByPlaceholder("Adres zamieszkania (wymagany)").fill("ul. Polna 1, 00-001 Wieś");
  await p.getByPlaceholder("Nr dowodu").fill("ABC123456");
  // kreator: Klient → Metal → Waga → Podsumowanie
  await p.getByRole("button", { name: /Dalej: towar/ }).click(); await p.waitForTimeout(400);
  await p.locator("button").filter({ hasText: /zł\/kg$/ }).first().click(); await p.waitForTimeout(400);
  await p.locator("input[aria-label='Masa w kg']").fill("12.5");
  await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click();
  await p.getByRole("button", { name: "Rury i rynny" }).click();
  await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); }));
  await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1600);
  const a4 = await p.locator(".fpo-a4 .fpo-egz").count(), w80 = await p.locator(".fpo-80 .fpo-egz").count();
  ok("FPO: po 2 egzemplarze A4 i 80 mm", a4 === 2 && w80 === 2, a4 + "/" + w80);
  const txt = await p.locator(".fpo-a4 .fpo-egz").first().textContent();
  ok("FPO: pola wzoru (masa w Mg, produkt, oświadczenie, uwagi, podpisy)", ["Masa odpadów [Mg]", "0,013", "Rury i rynny", "nie pochodzą z kradzieży", "4. Uwagi", "Data i podpis przyjmującego odpady", "ABC123456"].every((t) => txt.includes(t)), txt.slice(0, 200));
  await p.emulateMedia({ media: "print" });
  await p.evaluate(() => document.body.setAttribute("data-druk", "a4"));
  await p.pdf({ path: "/tmp/fpo_a4.pdf", format: "A4" });
  await p.evaluate(() => document.body.setAttribute("data-druk", "80"));
  await p.pdf({ path: "/tmp/fpo_80.pdf", preferCSSPageSize: true });
  ok("FPO: brak błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // 2. Przyjęcie od stałego klienta + numer + dziennik
  const { ctx, p, errs } = await fresh();
  const n0 = await txCount(p);
  await p.getByRole("button", { name: "Nowe przyjęcie" }).click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: /^Nowy klient/ }).click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: "Firma" }).click();
  await p.getByPlaceholder("np. SK 12345").fill("WZ 4521A"); await p.waitForTimeout(300);
  const staly = await p.getByText("Stały klient").isVisible().catch(() => false);
  ok("rozpoznanie stałego klienta po tablicy", staly);
  if (staly) { await p.getByText("Stały klient").click(); await p.waitForTimeout(300); }
  await p.getByRole("button", { name: "Krok 4: Podsumowanie" }).click(); await p.waitForTimeout(400);
  // każda pozycja: dotknij → duża waga → 150 → Dalej (wraca do podsumowania)
  const k = await p.locator("button[aria-label^='Zmień wagę']").count();
  for (let i = 0; i < k; i++) {
    await p.locator("button[aria-label^='Zmień wagę']").nth(i).click(); await p.waitForTimeout(350);
    await p.locator("input[aria-label='Masa w kg']").fill("150");
    await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(350);
  }
  // dane pokazowe są losowe: stały klient może być osobą fizyczną (FPO) — wtedy wymagane źródło pochodzenia
  const zr = p.getByRole("button", { name: "Własne gospodarstwo domowe" });
  if (await zr.count()) await zr.click();
  await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); }));
  await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1600);
  const n1 = await txCount(p);
  ok("przyjęcie zapisane", n1 === n0 + 1, n1 === n0 ? await p.evaluate(() => (document.body.innerText.match(/(Dodaj co najmniej|Uzupełnij|Wskaż|Przekazujący musi)[^\n]*/) || [""])[0]) : "");
  const log = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_audit_v1") || "[]"));
  ok("wpis w dzienniku zmian", log[0] && log[0].a === "Przyjęcie", JSON.stringify(log[0] || null));
  ok("zero błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // 3. Eksport CSV i kopia
  const { ctx, p } = await fresh();
  await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(300);
  await p.locator(".sk-kat-item").filter({ hasText: /^Eksport, kopia, dziennik/ }).first().click(); await p.waitForTimeout(500);
  const [d1] = await Promise.all([p.waitForEvent("download"), p.getByText("Przyjęcia (każda pozycja)").click()]);
  const csv = fs.readFileSync(await d1.path(), "utf8");
  ok("CSV: BOM + średniki + polskie znaki", csv.charCodeAt(0) === 0xfeff && csv.includes(";") && /Wartość zł/.test(csv));
  const [d2] = await Promise.all([p.waitForEvent("download"), p.getByText("Pobierz pełną kopię").click()]);
  const j = JSON.parse(fs.readFileSync(await d2.path(), "utf8"));
  ok("kopia zawiera dane i nie zawiera sesji", j.app === "SkupOS" && j.data.sk_tx_v2 && !j.data.sk_session_v2);
  await ctx.close();
}
{ // 4. Role
  const { ctx, p } = await fresh("pracownik");
  const nav = await p.evaluate(() => [...document.querySelectorAll("nav button")].map((b) => b.innerText.trim()));
  ok("pracownik ma przycisk Przyjęcie", nav.includes("Przyjęcie"), JSON.stringify(nav));
  ok("pracownik nie widzi panelu Szef", !nav.includes("Szef"));
  await ctx.close();
  const k = await fresh("kierowca");
  ok("kierowca widzi swoje odbiory", await k.p.getByText("Twoje odbiory").isVisible());
  await k.ctx.close();
}
{ // 5. Dane pokazowe tylko w podglądzie — w chmurze wrzuciłyby fikcyjne przyjęcia do prawdziwej bazy
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
  await p.goto(URL); await p.waitForTimeout(1500);
  const wStart = await p.evaluate(() => document.documentElement.scrollWidth);
  ok("pusty start: mieści się w 390 px", wStart <= 390, wStart + " px");
  ok("podgląd: karta 'Załaduj dane pokazowe' jest (kontrola)", await p.getByText("Załaduj dane pokazowe").isVisible());
  const openSettings = async () => { await p.locator("button:has(svg.lucide-settings)").first().evaluate((b) => b.click()); await p.getByText("Uprawnienia ról").first().waitFor({ timeout: 3000 }); };
  let sOk = true; try { await openSettings(); } catch (e) { sOk = false; console.log("    ", e.message.split("\n")[0]); }
  ok("podgląd: ustawienia mają sekcję 'Dane pokazowe' (kontrola)", sOk && await p.getByText("Dane pokazowe (demo)").count() > 0);
  await p.keyboard.press("Escape"); await p.reload(); await p.waitForTimeout(1500);
  // przełączenie na tryb chmury (bez prawdziwej bazy: ta sama aplikacja, APP_MODE = właściciel w chmurze)
  await p.evaluate(() => { window.APP_MODE = "owner"; });
  await p.locator("nav button", { hasText: "Ceny" }).click(); await p.waitForTimeout(300);
  ok("chmura, pusta firma: pokazuje się kreator pierwszego uruchomienia", await p.getByRole("dialog", { name: "Pierwsze uruchomienie" }).isVisible());
  await p.getByRole("button", { name: "Zrobię później" }).click(); await p.waitForTimeout(300);
  await p.locator("nav button", { hasText: "Dziś" }).click(); await p.waitForTimeout(500);
  ok("chmura: brak karty 'Pokaż apkę w akcji'", !(await p.getByText("Pokaż apkę w akcji").count()));
  ok("chmura: brak przycisku 'Załaduj dane pokazowe'", !(await p.getByText("Załaduj dane pokazowe").count()));
  ok("chmura: brak przełącznika profili", !(await p.locator(".sk-switch").count()) && !(await p.getByText("Przełącz profil").count()));
  let cOk = true; try { await openSettings(); } catch (e) { cOk = false; console.log("    ", e.message.split("\n")[0]); }
  ok("chmura: ustawienia otwarte", cOk);
  ok("chmura: ustawienia bez sekcji 'Dane pokazowe' i 'Wyczyść wszystkie dane'", !(await p.getByText("Dane pokazowe (demo)").count()) && !(await p.getByText("Wyczyść wszystkie dane").count()));
  await ctx.close();
  const c = await fresh(); // portal klienta: szerokość
  await c.p.evaluate(() => localStorage.setItem("sk_session_v2", JSON.stringify("u_klient"))); await c.p.reload(); await c.p.waitForTimeout(1500);
  const wK = await c.p.evaluate(() => document.documentElement.scrollWidth);
  ok("portal klienta: mieści się w 390 px", wK <= 390, wK + " px");
  await c.ctx.close();
}
{ // 6. Magazyn (3333): hero + 2 KPI, krótki ekran, arkusze metalu i „Kiedy wywozić”, wydanie z karty metalu
  const { ctx, p } = await fresh();
  await p.locator("nav button", { hasText: "Magazyn" }).first().click(); await p.waitForTimeout(700);
  const sh = await p.evaluate(() => document.documentElement.scrollHeight);
  ok("Magazyn: ≤ 1,5 ekranu przewijania na 390 px", sh - 844 <= 1.5 * 844, `${sh} px`);
  ok("Magazyn: hero „Na placu” + „Zysk na placu” + „Do wywozu”", await p.getByText("Na placu", { exact: true }).isVisible() && await p.getByText("Zysk na placu").first().isVisible() && await p.getByText("Do wywozu").isVisible());
  const first = p.locator('[aria-label$="— szczegóły"]').first();
  const matName = (await first.getAttribute("aria-label")).replace(" — szczegóły", "");
  await first.click(); await p.waitForTimeout(500);
  ok("Magazyn: arkusz metalu (średnia cena, kupione za)", await p.getByRole("dialog").getByText("Średnio płaciłeś").isVisible());
  await p.getByRole("dialog").getByRole("button", { name: /Wydaj ten metal/ }).click(); await p.waitForTimeout(500);
  const selTxt = await p.locator("select").first().evaluate((s) => s.options[s.selectedIndex].text).catch(() => "");
  ok("Magazyn: „Wydaj ten metal” podstawia ten metal w wydaniu", selTxt.startsWith(matName), `${matName} vs ${selTxt}`);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  await p.locator('[aria-label^="Gotowe do wywozu"]').click(); await p.waitForTimeout(500);
  ok("Magazyn: „Kiedy wywozić” = konsolidacja transportu", await p.getByRole("dialog").getByText("Konsolidacja transportu do huty").isVisible());
  await ctx.close();
}
{ // 7. Wynik (4444): marża miesiąca + 3 KPI, zysk per odbiorca sumuje się do marży, alarm jako 1 karta, bez WIELKICH liter
  const { ctx, p } = await fresh();
  await p.evaluate(() => { // wydania z cenami w bieżącym miesiącu u 2 odbiorców
    const m = JSON.parse(localStorage.getItem("sk_mat_v2")), d = JSON.parse(localStorage.getItem("sk_disp_v2") || "[]");
    const t = new Date(), k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const ex = m.slice(0, 4).map((x, i) => ({ id: "e2e_w" + i, matId: x.id, w: 500 + i * 250, contractor: i % 2 ? "Huta A" : "Pośrednik B", price: +(x.sell * 1.02).toFixed(2), dateKey: k, ts: Date.now() - i * 3600e3 }));
    localStorage.setItem("sk_disp_v2", JSON.stringify([...ex, ...d]));
  });
  await p.reload(); await p.waitForTimeout(1300);
  await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(400);
  await p.locator(".sk-kat-item").filter({ hasText: "Wynik" }).first().click(); await p.waitForTimeout(800);
  const txt = await p.evaluate(() => document.querySelector(".sk-main").innerText);
  ok("Wynik: hero „Marża zrealizowana” + Sprzedaż / Koszt / Niesprzedane", /Marża zrealizowana/.test(txt) && /Sprzedaż/.test(txt) && /Koszt/.test(txt) && /Niesprzedane/.test(txt));
  const pz = (s) => { s = s.replace(/[\s ]/g, ""); const m = s.match(/([+−-]?)([\d,]+)(tys\.)?zł/); if (!m) return NaN; let v = parseFloat(m[2].replace(",", ".")); if (m[3]) v *= 1000; return m[1] === "−" || m[1] === "-" ? -v : v; };
  const hero = pz((txt.match(/Marża zrealizowana\s*\n\s*([^\n]+)/) || [])[1] || "");
  const buyers = [...txt.matchAll(/(Huta A|Pośrednik B)\s*\n\s*([^\n]+)/g)].map((m) => pz(m[2]));
  const sum = buyers.reduce((a, v) => a + v, 0);
  ok("Wynik: zysk per odbiorca (2 karty) sumuje się do marży miesiąca", buyers.length >= 2 && Math.abs(sum - hero) <= 120, `odbiorcy ${buyers.join(" + ")} = ${sum} vs ${hero}`);
  const shouty = (txt.match(/\b[A-ZĄĆĘŁŃÓŚŹŻ]{5,}\b/g) || []).filter((w) => !/^(BLIK|PLN)$/.test(w));
  ok("Wynik: bez WIELKICH liter na wejściu", !shouty.length, shouty.join(", "));
  const sh = await p.evaluate(() => document.documentElement.scrollHeight);
  ok("Wynik: ≤ 1,5 ekranu przewijania na 390 px", sh - 844 <= 1.5 * 844, `${sh} px`);
  await p.locator('[aria-label="Alarm marży — szczegóły"]').click(); await p.waitForTimeout(500);
  ok("Wynik: alarm marży otwiera arkusz „Zdrowie marży”", await p.getByRole("dialog").getByText("Zdrowie marży — wszystkie materiały").isVisible());
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await p.getByRole("button", { name: /Prognozy AI/ }).click(); await p.waitForTimeout(400);
  await p.getByRole("dialog").getByText("Prognozuj ceny (AI)").click(); await p.waitForTimeout(600);
  ok("Wynik: prognoza bez notowań mówi, co zrobić (nie wysyła pustego zapytania)", await p.getByRole("dialog").getByText(/Najpierw wpisz notowania/).isVisible());
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  // strzałki miesięcy
  const next = p.getByRole("button", { name: "Następny miesiąc" }), prev = p.getByRole("button", { name: "Poprzedni miesiąc" });
  ok("Wynik: w bieżącym miesiącu „następny” zablokowany", await next.isDisabled());
  const heroNow = await p.evaluate(() => (document.querySelector(".sk-main").innerText.match(/Marża zrealizowana\s*\n\s*([^\n]+)/) || [])[1]);
  await prev.click(); await p.waitForTimeout(500);
  const t2 = await p.evaluate(() => document.querySelector(".sk-main").innerText);
  const pm = new Date(); pm.setDate(1); pm.setMonth(pm.getMonth() - 1);
  const pmName = pm.toLocaleDateString("pl-PL", { month: "long" });
  const heroPrev = (t2.match(/Marża zrealizowana\s*\n\s*([^\n]+)/) || [])[1];
  ok("Wynik: ← pokazuje poprzedni miesiąc (inna marża, przycisk „bieżący”)", t2.includes(pmName) && heroPrev && heroPrev !== heroNow && await p.getByRole("button", { name: "bieżący" }).isVisible(), `${pmName}: ${heroPrev} vs ${heroNow}`);
  for (let i = 0; i < 24 && !(await prev.isDisabled()); i++) { await prev.click(); await p.waitForTimeout(150); }
  ok("Wynik: ← zatrzymuje się na pierwszym miesiącu z danymi", await prev.isDisabled());
  await p.getByRole("button", { name: "bieżący" }).click(); await p.waitForTimeout(300);
  ok("Wynik: „bieżący” wraca do tego miesiąca", await next.isDisabled());
  await ctx.close();
}
{ // 8. Punkty + numeracja (5555): wybór wspólna/osobna, prefiks punktu; zapis przyjęcia bierze numer z bazy (atrapa chmury)
  const intakeFPO = async (p) => {
    await p.getByRole("button", { name: "Nowe przyjęcie" }).click(); await p.waitForTimeout(500);
    await p.getByRole("button", { name: /^Nowy klient/ }).click(); await p.waitForTimeout(300);
    await p.getByPlaceholder("Imię").fill("Jan"); await p.getByPlaceholder("Nazwisko").fill("Kowalski");
    await p.getByPlaceholder("Adres zamieszkania (wymagany)").fill("ul. Polna 1, 00-001 Wieś");
    await p.getByRole("button", { name: /Dalej: towar/ }).click(); await p.waitForTimeout(300);
    await p.locator("button").filter({ hasText: /zł\/kg$/ }).first().click(); await p.waitForTimeout(300);
    await p.locator("input[aria-label='Masa w kg']").fill("10");
    await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(300);
    await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click();
    await p.getByRole("button", { name: "Rury i rynny" }).click();
    await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); }));
    const btn = p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last();
    await btn.click(); await btn.click({ timeout: 300 }).catch(() => {}); // podwójne tapnięcie (rękawice)
    await p.waitForTimeout(1600);
    return p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2"))[0]);
  };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
  await p.addInitScript(() => { // atrapa chmury: API punktów + rezerwacja numeru (tryb sterowany przez window.__numMode)
    window.__calls = []; window.__numMode = "ok"; let n = 0;
    if (!localStorage.getItem("sk_set_v2")) localStorage.setItem("sk_set_v2", JSON.stringify({ onb: { done: 1 }, plac: { szczelne: false } })); // ten blok testuje numerację, nie kreator 7777 (blok 11) ani Plac (blok 15)
    window.__cloudPunkty = { add: async () => ({}), update: async (id, patch) => { window.__calls.push(["update", id, patch]); }, assign: async () => {}, setNumeracja: async (v) => { window.__calls.push(["numeracja", v]); localStorage.setItem("sk_num_punkt", v ? "1" : "0"); } };
    window.__cloudNumer = { rezerwuj: async (rodzaj, punkt) => { window.__calls.push(["rezerwuj", rodzaj, punkt]); if (window.__numMode === "offline") return { offline: true }; if (window.__numMode === "stara") return { stara: true }; n++; return { nr: `${rodzaj}/KOS/2026/12/${String(n).padStart(4, "0")}` }; } };
  });
  await p.goto(URL); await p.waitForTimeout(1300);
  await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1000);
  await p.evaluate(() => { localStorage.setItem("sk_punkty", JSON.stringify([{ id: "pk1", nazwa: "Kościerzyna", aktywny: true }, { id: "pk2", nazwa: "Kartuzy", prefix: "KAR", aktywny: true }])); localStorage.setItem("sk_num_0007", "1"); localStorage.setItem("sk_num_punkt", "0"); });
  await p.reload(); await p.waitForTimeout(1300);
  await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(400);
  await p.locator(".sk-kat-item").filter({ hasText: "Punkty skupu" }).first().click(); await p.waitForTimeout(600);
  await p.getByRole("radio", { name: /Wspólna dla całej firmy/ }).waitFor({ timeout: 8000 }).catch(() => {});
  ok("Punkty: wybór numeracji „Wspólna” / „Osobna w każdym punkcie” (z przykładem numeru)", await p.getByRole("radio", { name: /Wspólna dla całej firmy/ }).isVisible() && await p.getByRole("radio", { name: /Osobna w każdym punkcie.*FPO\/KOS\// }).isVisible());
  ok("Punkty: domyślnie zaznaczona wspólna", (await p.getByRole("radio", { name: /Wspólna/ }).getAttribute("aria-checked")) === "true");
  await p.getByRole("radio", { name: /Osobna w każdym punkcie/ }).click(); await p.waitForTimeout(400);
  const c1 = await p.evaluate(() => window.__calls);
  ok("Punkty: „Osobna” zapisuje ustawienie firmy (numeracja_per_punkt = true)", c1.some((c) => c[0] === "numeracja" && c[1] === true) && (await p.getByRole("radio", { name: /Osobna/ }).getAttribute("aria-checked")) === "true");
  const pref = p.getByLabel("Prefiks punktu Kościerzyna");
  ok("Punkty: pole prefiksu z podpowiedzią KOS (3 litery z nazwy)", await pref.isVisible() && (await pref.getAttribute("placeholder")) === "KOS");
  await pref.fill("ko-ś1"); await pref.blur(); await p.waitForTimeout(300);
  const c2 = await p.evaluate(() => window.__calls);
  ok("Punkty: prefiks tylko A–Z/0–9, max 5, zapis do bazy", (await pref.inputValue()) === "KO1" && c2.some((c) => c[0] === "update" && c[1] === "pk1" && c[2].prefix === "KO1"), await pref.inputValue());
  // zapis przyjęcia w trybie chmury (APP_MODE = właściciel w chmurze)
  await p.evaluate(() => { window.APP_MODE = "owner"; });
  await p.locator("nav button", { hasText: "Dziś" }).click(); await p.waitForTimeout(400);
  const t1 = await intakeFPO(p);
  const rez = (await p.evaluate(() => window.__calls)).filter((c) => c[0] === "rezerwuj");
  ok("Przyjęcie w chmurze: numer z bazy (rezerwuj_numer), nie z telefonu", t1.no === "FPO/KOS/2026/12/0001", t1.no);
  ok("Przyjęcie: podwójne tapnięcie „Zapisz” = 1 rezerwacja, 1 przyjęcie", rez.length === 1, String(rez.length));
  await p.keyboard.press("Escape"); await p.goto(URL); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.APP_MODE = "owner"; window.__numMode = "offline"; });
  const t2 = await intakeFPO(p);
  ok("Przyjęcie bez sieci: zapis bez numeru (nada baza przy synchronizacji)", t2.no === "" && t2.nrPoSync === true, JSON.stringify({ no: t2.no, f: t2.nrPoSync }));
  ok("Przyjęcie bez sieci: dokument mówi „numer po synchronizacji”", await p.getByText("numer po synchronizacji").first().isVisible().catch(() => false));
  await p.keyboard.press("Escape"); await p.goto(URL); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.APP_MODE = "owner"; window.__numMode = "stara"; });
  const t3 = await intakeFPO(p);
  const mm = (() => { const d = new Date(); return `FPO/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/`; })();
  ok("Przyjęcie przy starej bazie (bez 0007): numer lokalny w formacie miesiąca", t3.no.startsWith(mm), t3.no);
  await ctx.close();
}
{ // 9. Numer lokalny (podgląd): kolejny po najwyższym w TYM miesiącu, nie „liczba przyjęć + 8”
  const { ctx, p } = await fresh();
  const mm = (() => { const d = new Date(); return `FPO/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/`; })();
  await p.evaluate((pre) => { const t = JSON.parse(localStorage.getItem("sk_tx_v2")); t.unshift({ ...t[0], id: "e2e_n", no: pre + "0041", ts: Date.now() }); localStorage.setItem("sk_tx_v2", JSON.stringify(t)); }, mm);
  await p.reload(); await p.waitForTimeout(1200);
  await p.getByRole("button", { name: "Nowe przyjęcie" }).click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: /^Nowy klient/ }).click(); await p.waitForTimeout(300);
  await p.getByPlaceholder("Imię").fill("Jan"); await p.getByPlaceholder("Nazwisko").fill("Nowy");
  await p.getByPlaceholder("Adres zamieszkania (wymagany)").fill("ul. Polna 1, 00-001 Wieś");
  await p.getByRole("button", { name: /Dalej: towar/ }).click(); await p.waitForTimeout(300);
  await p.locator("button").filter({ hasText: /zł\/kg$/ }).first().click(); await p.waitForTimeout(300);
  await p.locator("input[aria-label='Masa w kg']").fill("10");
  await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(300);
  await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click();
  await p.getByRole("button", { name: "Rury i rynny" }).click();
  await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); }));
  await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1500);
  const no = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2"))[0].no);
  ok("Podgląd: numer = najwyższy w miesiącu + 1 (0041 → 0042)", no === mm + "0042", no);
  await ctx.close();
}
{ // 10. Punkty w widoku (6666): przełącznik u właściciela, liczby per punkt, suma punktów = Wszystkie, pracownik przypięty, Ctrl+K
  const { ctx, p, errs } = await fresh(null, { reducedMotion: "reduce" }); // bez count-up: odczyt liczb od razu końcowy
  const pz = (s) => { s = String(s || "").replace(/[\s ]/g, ""); const m = s.match(/([\d,]+)(tys\.|mln)?zł/); if (!m) return NaN; let v = parseFloat(m[1].replace(",", ".")); if (m[2] === "tys.") v *= 1e3; if (m[2] === "mln") v *= 1e6; return v; };
  const sw = p.getByRole("group", { name: "Wybór punktu skupu" });
  ok("Punkty: przełącznik u właściciela (Wszystkie + 4 punkty z danych pokazowych)", await sw.isVisible() && (await sw.getByRole("button").count()) === 5);
  const h44 = await sw.getByRole("button").first().evaluate((b) => b.getBoundingClientRect().height);
  ok("Punkty: przyciski przełącznika ≥ 44 px (rękawice)", h44 >= 44, h44 + " px");
  await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(300);
  await p.locator(".sk-kat-item").filter({ hasText: "Przyjęcia" }).first().click(); await p.waitForTimeout(600);
  const paid = async () => pz(await p.evaluate(() => (document.querySelector(".sk-main").innerText.match(/Wypłacono\s*\n\s*([^\n]+)/) || [])[1]));
  const all = await paid();
  const per = [];
  for (const n of ["Kościerzyna", "Kartuzy", "Bytów", "Chojnice"]) { await sw.getByRole("button", { name: n }).click(); await p.waitForTimeout(450); per.push(await paid()); }
  const sum = per.reduce((a, v) => a + v, 0);
  ok("Punkty: każdy punkt ma inne liczby niż „Wszystkie”", per.every((v) => v > 0 && v < all), `${per.join(" / ")} vs ${all}`);
  ok("Punkty: suma 4 punktów = „Wszystkie” (Przyjęcia · Wypłacono)", Math.abs(sum - all) <= 250 + all * 0.002, `${sum} vs ${all}`);
  const raw = await p.evaluate(() => { const t = JSON.parse(localStorage.getItem("sk_tx_v2")); const v = (x) => (x.pos || []).reduce((a, q) => a + Math.round((+q.w || 0) * (+q.p || 0) * 100) / 100, 0); const o = {}; t.forEach((x) => { o[x.punkt || "-"] = (o[x.punkt || "-"] || 0) + v(x); }); return o; });
  ok("Punkty: każde przyjęcie z danych pokazowych ma punkt (zero „bez punktu”)", !raw["-"], JSON.stringify(raw));
  // Papiery i Wynik liczą z wybranego punktu
  const papiery = async () => { await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(300); await p.locator(".sk-kat-item").filter({ hasText: "Papiery" }).first().click(); await p.waitForTimeout(600); return p.evaluate(() => document.querySelector(".sk-main").innerText); };
  await sw.getByRole("button", { name: "Kościerzyna" }).click(); await p.waitForTimeout(300);
  const papK = await papiery();
  await sw.getByRole("button", { name: "Wszystkie punkty" }).click(); await p.waitForTimeout(500);
  const papA = await p.evaluate(() => document.querySelector(".sk-main").innerText);
  ok("Punkty: Papiery (PCC/BDO) liczą z wybranego punktu", papK !== papA);
  // Ctrl+K
  await p.keyboard.press("Control+k"); await p.waitForTimeout(400);
  await p.keyboard.type("Bytów"); await p.waitForTimeout(300);
  const hit = p.getByRole("dialog", { name: "Szukaj" }).getByRole("button", { name: /Punkt: Bytów/ });
  ok("Ctrl+K: znajduje punkt „Bytów”", await hit.isVisible());
  await hit.click(); await p.waitForTimeout(400);
  ok("Ctrl+K: wybór punktu przełącza widok na Bytów", (await sw.getByRole("button", { name: "Bytów" }).getAttribute("aria-pressed")) === "true");
  // pracownik przypięty do Kartuz — widok właściciela (Bytów zapamiętany) nie może go filtrować
  await p.evaluate(() => { const u = JSON.parse(localStorage.getItem("sk_users_v2")); u.push({ id: "u_kar", login: "kar", pass: "x", name: "Kasia", role: "pracownik", punkt: "pk_kar" }); localStorage.setItem("sk_users_v2", JSON.stringify(u)); localStorage.setItem("sk_session_v2", JSON.stringify("u_kar")); });
  await p.reload(); await p.waitForTimeout(1400);
  ok("Pracownik punktu: brak przełącznika, widzi „Punkt: Kartuzy”", !(await p.getByRole("group", { name: "Wybór punktu skupu" }).count()) && await p.getByLabel("Twój punkt: Kartuzy").isVisible());
  const myTx = await p.evaluate(() => { const t = JSON.parse(localStorage.getItem("sk_tx_v2")); return t.filter((x) => x.punkt === "pk_kar").length; });
  ok("Pracownik punktu: dane pokazowe mają przyjęcia Kartuz", myTx > 0, String(myTx));
  ok("Punkty: brak błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // 11. Pierwsze uruchomienie w chmurze (7777): świeża firma → kreator 3 kroki → pierwsze przyjęcie; puste ekrany bez zer; powitanie pracownika
  const cloudCtx = async (seed) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
    await p.addInitScript((seed) => { // atrapa chmury: aplikacja jak po zalogowaniu (APP_MODE ≠ local), baza = funkcje window.__cloud*
      Object.defineProperty(window, "APP_MODE", { get: () => "owner", set() {}, configurable: true }); window.__atrapaChmury = true;
      window.__zapr = []; window.__cloudZapros = async (rola) => { window.__zapr.push(rola); return "K7P2QX"; };
      let n = 0; window.__cloudNumer = { rezerwuj: async (rodzaj) => { n++; return { nr: `${rodzaj}/2026/12/${String(n).padStart(4, "0")}` }; } };
      if (!sessionStorage.getItem("__s")) { localStorage.clear(); sessionStorage.setItem("__s", "1"); for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); }
    }, seed);
    await p.goto(URL); await p.waitForTimeout(1500);
    return { ctx, p, errs };
  };
  // blok 11 sprawdza kreator 7777 z klasycznym przyjęciem; przy włączonym Placu (domyślnie) „pierwsze przyjęcie” otwiera nowe auto — blok 15
  const owner = { sk_set_v2: JSON.stringify({ plac: { szczelne: false } }), sk_co_v2: JSON.stringify({ name: "Skup Nowak", nip: "", bdo: "", addr: "" }), sk_users_v2: JSON.stringify([{ id: "u_o", login: "o", pass: "", name: "Wojtek", role: "owner" }]), sk_session_v2: JSON.stringify("u_o") };
  const kreator = (p) => p.getByRole("dialog", { name: "Pierwsze uruchomienie" });
  { const { ctx, p, errs } = await cloudCtx(owner);
    ok("Chmura, nowa firma: kreator otwiera się sam (krok 1 z 3)", await kreator(p).isVisible() && await p.getByText("Krok 1 z 3").isVisible());
    await p.getByLabel("NIP").fill("1234567890"); await p.getByLabel("Adres skupu").fill("ul. Przemysłowa 4, 83-400 Kościerzyna");
    await p.getByRole("button", { name: "Dalej" }).click(); await p.waitForTimeout(300);
    ok("Kreator: zły NIP (suma kontrolna) zatrzymuje z komunikatem", await p.getByRole("alert").isVisible() && await p.getByText("Krok 1 z 3").isVisible());
    await p.getByLabel("NIP").fill("526-025-09-95"); await p.getByLabel("Numer BDO (zalecany)").fill("000 123 456");
    await p.getByRole("button", { name: "Dalej" }).click(); await p.waitForTimeout(400);
    const co = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_co_v2")));
    ok("Kreator krok 1: dane FPO zapisane (NIP i BDO bez kresek/spacji)", co.nip === "5260250995" && co.bdo === "000123456" && co.addr.includes("Kościerzyna"), JSON.stringify(co));
    ok("Kreator krok 2: cennik z grupami metali", await p.getByText("Krok 2 z 3").isVisible() && await kreator(p).getByText("Żelazo i stal").isVisible());
    await p.getByLabel("Złom stalowy wsadowy — płacisz zł/kg").fill("1,25"); await p.getByLabel("Złom stalowy wsadowy — huta zł/kg").fill("1,52");
    await p.getByRole("button", { name: "Zatwierdź cennik" }).click(); await p.waitForTimeout(400);
    const mats = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_mat_v2")));
    const fe1 = mats.find((m) => m.id === "m_fe1");
    ok("Kreator krok 2: wpisane ceny zapisane (przecinek → liczba)", fe1.buy === 1.25 && fe1.sell === 1.52, JSON.stringify(fe1));
    ok("Kreator krok 2: przykładowe ceny huty NIE przechodzą do prawdziwej firmy", mats.filter((m) => m.id !== "m_fe1").every((m) => !m.sell), mats.filter((m) => m.sell).map((m) => m.n).join(", "));
    await p.getByRole("radio", { name: /Kierownik/ }).click(); await p.getByRole("button", { name: "Wygeneruj kod" }).click(); await p.waitForTimeout(300);
    ok("Kreator krok 3: kod zaproszenia z bazy dla wybranej roli", await p.getByLabel("Kod zaproszenia").innerText() === "K7P2QX" && (await p.evaluate(() => window.__zapr))[0] === "operator");
    await p.getByRole("button", { name: /Gotowe — pierwsze przyjęcie/ }).click(); await p.waitForTimeout(600);
    ok("Kreator: „Gotowe” zamyka kreator i otwiera przyjęcie", !(await kreator(p).count()) && await p.getByRole("button", { name: /^Nowy klient/ }).isVisible());
    await p.getByRole("button", { name: /^Nowy klient/ }).click(); await p.waitForTimeout(300);
    await p.getByPlaceholder("Imię").fill("Jan"); await p.getByPlaceholder("Nazwisko").fill("Kowalski"); await p.getByPlaceholder("Adres zamieszkania (wymagany)").fill("ul. Polna 1, 00-001 Wieś");
    await p.getByRole("button", { name: /Dalej: towar/ }).click(); await p.waitForTimeout(300);
    await p.locator("button").filter({ hasText: /zł\/kg$/ }).first().click(); await p.waitForTimeout(300);
    await p.locator("input[aria-label='Masa w kg']").fill("100"); await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(300);
    await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click(); await p.getByRole("button", { name: "Rury i rynny" }).click();
    await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); }));
    await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1600);
    const t = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2") || "[]"));
    ok("Pierwsze przyjęcie w nowej firmie: zapisane z numerem z bazy i ceną z kreatora", t.length === 1 && t[0].no === "FPO/2026/12/0001" && t[0].pos[0].price === 1.25, JSON.stringify(t[0] && { no: t[0].no, p: t[0].pos[0].price }));
    await p.keyboard.press("Escape"); await p.reload(); await p.waitForTimeout(1400);
    ok("Po ukończeniu: kreator nie wraca, brak „Dokończ ustawienia”", !(await kreator(p).count()) && !(await p.getByText("Dokończ ustawienia").count()));
    ok("Kreator: brak błędów JS", errs.length === 0, errs.join(" | "));
    await ctx.close(); }
  { const { ctx, p, errs } = await cloudCtx(owner);
    await p.getByRole("button", { name: "Zrobię później" }).click(); await p.waitForTimeout(400);
    ok("„Później”: pulpit pokazuje „Dokończ ustawienia · zostały 3 kroki” zamiast zer", await p.getByText("Dokończ ustawienia").isVisible() && await p.getByText(/zostały 3 kroki/).isVisible() && !(await p.getByText("Zarobisz na dzisiejszym skupie").count()));
    await p.locator("nav button", { hasText: "Ceny" }).click(); await p.waitForTimeout(400);
    ok("„Później”: cennik oznaczony „Ceny przykładowe”", await p.getByText("Ceny przykładowe.").isVisible());
    // puste ekrany: żadnego „0 zł” / „0 kg” na żadnym ekranie świeżej firmy
    const zera = (txt) => (txt.match(/(^|[\s(])0(,0+)? ?(zł|kg|t)(?=$|[\s.,·)])/gm) || []).length;
    ok("Puste ekrany: detektor zer działa (kontrola)", zera("Tonaż dziś\n0 kg\nGotówka 0,00 zł · (0 t)") === 3 && zera("10 zł · 20 kg · 0,5 t · nr 0") === 0);
    const zle = [];
    const check = async (name) => { await p.waitForTimeout(450); const txt = await p.evaluate(() => document.querySelector(".sk-main") ? document.querySelector(".sk-main").innerText : document.body.innerText); const z = zera(txt); if (z) zle.push(`${name}: ${z}`); };
    for (const n of ["Dziś", "Ceny", "Magazyn"]) { await p.locator("nav button", { hasText: n }).first().click(); await check(n); }
    await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(300);
    const items = (await p.locator(".sk-kat-item").allInnerTexts()).map((x) => x.split("\n")[0].trim());
    for (const it of items) { await p.keyboard.press("Escape"); await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(250); await p.locator(".sk-kat-item").filter({ hasText: it }).first().click().catch(() => {}); await check(it); }
    ok(`Puste ekrany: zero „0 zł / 0 kg” na ${items.length + 3} ekranach świeżej firmy`, zle.length === 0 && items.length > 5, zle.join(" · "));
    await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(250); await p.locator(".sk-kat-item").filter({ hasText: "Przyjęcia" }).first().click(); await p.waitForTimeout(400);
    ok("Puste Przyjęcia: „Jeszcze żadnego przyjęcia” + 1 przycisk (nie „Nic nie pasuje”)", await p.getByText("Jeszcze żadnego przyjęcia").isVisible() && !(await p.getByText("Nic nie pasuje").count()) && await p.locator(".sk-main").getByRole("button", { name: "Nowe przyjęcie" }).isVisible());
    await p.reload(); await p.waitForTimeout(1400);
    ok("„Później”: przy kolejnym uruchomieniu kreator wraca (firma wciąż bez przyjęć)", await kreator(p).isVisible());
    ok("Puste ekrany: brak błędów JS", errs.length === 0, errs.join(" | "));
    await ctx.close(); }
  { // firma sprzed 7777 (ma przyjęcia, nigdy nie widziała kreatora) — zero nagabywania; podgląd — zero kreatora
    const seed = { ...owner, sk_tx_v2: JSON.stringify([{ id: "x1", no: "FPO/2026/12/0008", kind: "FPO", ts: Date.now() - 864e5, pos: [{ matId: "m_fe1", g: "FE", w: 50, price: 1.2 }], payment: "gotowka" }]) };
    const { ctx, p } = await cloudCtx(seed);
    ok("Istniejąca firma z przyjęciami: brak kreatora i brak „Dokończ ustawienia”", !(await kreator(p).count()) && !(await p.getByText("Dokończ ustawienia").count()));
    await p.locator("nav button", { hasText: "Ceny" }).click(); await p.waitForTimeout(300);
    ok("Istniejąca firma: cennik bez paska „Ceny przykładowe”", !(await p.getByText("Ceny przykładowe.").count()));
    await ctx.close(); }
  { const { ctx, p } = await fresh();
    await p.evaluate(() => { localStorage.setItem("sk_tx_v2", "[]"); }); await p.reload(); await p.waitForTimeout(1300);
    ok("Podgląd (local): kreator się nie pokazuje", !(await kreator(p).count()));
    await ctx.close(); }
  { // pracownik nowej firmy: powitanie do pierwszego przyjęcia
    const seed = { ...owner, sk_set_v2: JSON.stringify({ onb: { done: 1 }, plac: { szczelne: false } }), sk_users_v2: JSON.stringify([{ id: "u_o", login: "o", pass: "", name: "Wojtek", role: "owner" }, { id: "u_k", login: "k", pass: "", name: "Kasia Nowak", role: "pracownik" }]), sk_session_v2: JSON.stringify("u_k") };
    const { ctx, p, errs } = await cloudCtx(seed);
    ok("Pracownik: powitanie „Witaj w zespole, Kasia” + „Twoje pierwsze”", await p.getByText("Witaj w zespole, Kasia").isVisible() && await p.getByText("Twoje pierwsze — zacznij tutaj").isVisible());
    ok("Pracownik: bez kreatora właściciela i bez zerowych liczników", !(await kreator(p).count()) && !(await p.getByText("Przyjęcia dziś").count()));
    // prawdziwe pierwsze przyjęcie pracownika (bez przeładowania strony)
    await p.getByRole("button", { name: "Rozpocznij przyjęcie" }).click(); await p.waitForTimeout(500);
    await p.getByRole("button", { name: /^Nowy klient/ }).click(); await p.waitForTimeout(300);
    await p.getByPlaceholder("Imię").fill("Jan"); await p.getByPlaceholder("Nazwisko").fill("Kowalski"); await p.getByPlaceholder("Adres zamieszkania (wymagany)").fill("ul. Polna 1, 00-001 Wieś");
    await p.getByRole("button", { name: /Dalej: towar/ }).click(); await p.waitForTimeout(300);
    await p.locator("button").filter({ hasText: /zł\/kg$/ }).first().click(); await p.waitForTimeout(300);
    await p.locator("input[aria-label='Masa w kg']").fill("40"); await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(300);
    await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click(); await p.getByRole("button", { name: "Rury i rynny" }).click();
    await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); }));
    await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1600);
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    const nT = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2") || "[]").length);
    ok("Pracownik: po pierwszym przyjęciu powitanie znika od razu, wraca zwykły pulpit", nT === 1 && !(await p.getByText("Witaj w zespole").count()) && await p.getByText("Przyjęcia dziś").isVisible(), String(nT));
    ok("Pracownik: brak błędów JS", errs.length === 0, errs.join(" | "));
    await ctx.close(); }
}
{ // 12. Podpowiedzi (8888): cena sprzedaży tylko u właściciela — alert „Strata” i skan AI bez cen huty dla marketingu
  const { ctx, p, errs } = await fresh();
  // przyjęcie kupione drożej niż cena sprzedaży (to wyzwala alert „Strata”)
  await p.evaluate(() => { const m = JSON.parse(localStorage.getItem("sk_mat_v2")); const t = JSON.parse(localStorage.getItem("sk_tx_v2")); const x = m[0];
    t.unshift({ ...t[0], id: "e2e_strata", ts: Date.now(), pos: [{ matId: x.id, n: x.n, g: x.g, w: 100, price: +(x.sell * 1.5).toFixed(2) }] }); localStorage.setItem("sk_tx_v2", JSON.stringify(t)); });
  const open = async () => { await p.locator("nav button", { hasText: /Szef|Więcej/ }).click(); await p.waitForTimeout(300); await p.locator(".sk-kat-item").filter({ hasText: "Podpowiedzi" }).first().click(); await p.waitForTimeout(600); };
  await p.reload(); await p.waitForTimeout(1300); await open();
  ok("Podpowiedzi właściciel: widzi „Strata” (kontrola, że test działa)", await p.getByText("Strata", { exact: true }).isVisible());
  ok("Podpowiedzi: zgrupowane, bez ściany kart (maks. 2 pozycje na grupę przed „Pokaż wszystkie”)", (await p.getByRole("button", { name: /Pokaż wszystkie/ }).count()) >= 1);
  const sell = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_mat_v2"))[0].sell.toFixed(2).replace(".", ","));
  await p.evaluate(() => { const u = JSON.parse(localStorage.getItem("sk_users_v2")); u.push({ id: "u_m", login: "m", pass: "x", name: "Ola Marketing", role: "marketing" }); localStorage.setItem("sk_users_v2", JSON.stringify(u)); localStorage.setItem("sk_session_v2", JSON.stringify("u_m")); });
  await p.reload(); await p.waitForTimeout(1300); await open();
  const txt = await p.evaluate(() => document.querySelector(".sk-main").innerText);
  ok("Podpowiedzi marketing: brak alertu „Strata” i ceny sprzedaży", !/\bStrata\b/.test(txt) && !txt.includes(`sprzedaż ${sell}`), sell);
  let body = "";
  await p.route("https://api.anthropic.com/**", async (r) => { body = r.request().postData() || ""; await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ content: [{ type: "text", text: "ok" }] }) }); });
  await p.getByRole("button", { name: /Skan AI/ }).click(); await p.waitForTimeout(900);
  ok("Skan AI marketing: do modelu idzie cennik bez cen sprzedaży", body.length > 0 && body.includes("skup ") && !/sprzeda[żz] \d/.test(body), body.slice(0, 120));
  ok("Podpowiedzi: brak błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // 13. Stały klient FPO (8888): źródło pochodzenia podpowiedziane z poprzedniego przyjęcia, oświadczenie zawsze ręcznie
  const { ctx, p, errs } = await fresh();
  const id = await p.evaluate(() => { const t = JSON.parse(localStorage.getItem("sk_tx_v2")).filter((x) => x.osoba && x.zrodlo); return t.length; });
  ok("Dane pokazowe: FPO mają źródło pochodzenia (jak w prawdziwej firmie)", id > 0, String(id));
  await p.locator("nav button", { hasText: "Przyjęcie" }).click(); await p.waitForTimeout(400);
  let found = false;
  for (let i = 0; i < 10 && !found; i++) {
    await p.locator("button", { hasText: /wizyt/ }).nth(i).click(); await p.waitForTimeout(300);
    await p.locator("button").filter({ hasText: /zł\/kg$/ }).first().click(); await p.waitForTimeout(250);
    for (const d of ["1", "0"]) await p.getByRole("button", { name: "Cyfra " + d }).click();
    await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(350);
    if (await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).count()) { found = true; break; }
    await p.getByRole("button", { name: "Zamknij" }).first().click(); await p.waitForTimeout(300);
    await p.locator("nav button", { hasText: "Przyjęcie" }).click(); await p.waitForTimeout(400);
  }
  ok("Stały klient FPO: źródło podpowiedziane („jak ostatnio”), do zmiany", found && await p.getByText(/jak ostatnio/).isVisible());
  ok("Stały klient FPO: oświadczenie NIE jest zaznaczone za klienta", found && !(await p.locator("input[type=checkbox]").first().isChecked()));
  ok("Stały klient FPO: brak błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // 14. Cennik (decyzja 2.12): wariant ukryty, „Pokazuj klientom”, „jak ostatnio”, migawka + autor, ręczna zmiana ceny, Ceny specjalne, magazyn
  const { ctx, p, errs } = await fresh();
  await p.locator("nav button", { hasText: "Ceny" }).first().click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: /Dodaj pozycję lub wariant/ }).click(); await p.waitForTimeout(400);
  await p.getByLabel("Metal bazowy").selectOption("m_fe5"); // Blacha mieszana
  await p.getByLabel("Nazwa pozycji").fill("Blacha — czysta"); await p.getByLabel("Cena skupu nowej pozycji").fill("1,15");
  ok("Cennik: wariant domyślnie ukryty przed klientami", (await p.getByRole("switch").getAttribute("aria-checked")) === "false");
  await p.getByRole("button", { name: "Dodaj do cennika" }).click(); await p.waitForTimeout(500);
  const m = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_mat_v2")).find((x) => x.n === "Blacha — czysta"));
  ok("Cennik: wariant zapisany (cena z przecinkiem, wariant od, ukryty)", m && m.buy === 1.15 && m.wariantOd === "m_fe5" && m.pub === false && m.id.startsWith("m_w_"), JSON.stringify(m));
  ok("Cennik: wariant stoi pod metalem bazowym ze znacznikiem „tylko u nas”", await p.locator(".sk-main").getByText("Blacha — czysta").isVisible() && (await p.locator(".sk-main").getByText("tylko u nas").count()) >= 1);
  // portal klienta (podgląd): ukrytych wariantów nie ma
  const pub = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_mat_v2")).filter((x) => x.pub === false).map((x) => x.n));
  await p.evaluate(() => { localStorage.setItem("sk_session_v2", JSON.stringify("u_klient")); }); await p.reload(); await p.waitForTimeout(1500);
  const txtKl = await p.evaluate(() => document.body.innerText);
  await p.getByText(/Cennik|Ceny/).first().click().catch(() => {}); await p.waitForTimeout(500);
  const txtKl2 = await p.evaluate(() => document.body.innerText);
  ok("Portal klienta: brak ukrytych wariantów (żeliwo — jakość, blacha — czysta)", pub.length >= 2 && pub.every((n) => !txtKl.includes(n) && !txtKl2.includes(n)), pub.join(", "));
  // pracownik: przyjęcie po wariancie + ręczna podwyżka; autor i migawka
  await p.evaluate(() => { const u = JSON.parse(localStorage.getItem("sk_users_v2")); u.push({ id: "u_e2e_k", login: "kasia", pass: "x", name: "Kasia Test", role: "pracownik" }); localStorage.setItem("sk_users_v2", JSON.stringify(u)); localStorage.setItem("sk_session_v2", JSON.stringify("u_e2e_k")); });
  await p.reload(); await p.waitForTimeout(1500);
  const kl = await p.evaluate(() => { const t = JSON.parse(localStorage.getItem("sk_tx_v2")).find((x) => x.pos.some((q) => q.matId === "m_w_zel_j")); return t.firma ? t.firma.nazwa : t.osoba.nazwisko; });
  await p.locator("nav button", { hasText: "Przyjęcie" }).click(); await p.waitForTimeout(400);
  await p.getByPlaceholder(/Nazwisko lub tablica/).fill(kl); await p.waitForTimeout(300); await p.locator("button", { hasText: /wizyt/ }).first().click(); await p.waitForTimeout(400);
  ok("Przyjęcie: „Jak ostatnio u tego klienta” podsuwa wariant", await p.getByRole("button", { name: "Jak ostatnio: Żeliwo — jakość" }).isVisible());
  await p.getByRole("button", { name: "Jak ostatnio: Żeliwo — jakość" }).click(); await p.waitForTimeout(300);
  for (const d of ["2", "0", "0"]) await p.getByRole("button", { name: "Cyfra " + d }).click();
  await p.getByRole("button", { name: /^\+?\s*Metal$/ }).click(); await p.waitForTimeout(300);
  const metalBtn = p.locator(".fixed.inset-0 button").filter({ hasText: /^Blacha mieszana/ }).first(); await metalBtn.click(); await p.waitForTimeout(300);
  for (const d of ["1", "0", "0"]) await p.getByRole("button", { name: "Cyfra " + d }).click();
  await p.getByTitle("Zmień cenę dla tej pozycji").click(); await p.waitForTimeout(200);
  await p.locator('input[inputmode="decimal"]').first().fill("1,10"); await p.keyboard.press("Enter").catch(() => {}); await p.waitForTimeout(200);
  await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(400);
  if (await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).count()) { if (!(await p.getByText(/jak ostatnio/).count())) await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click(); await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); })); }
  await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1500);
  const t0 = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2"))[0]);
  const pw = t0.pos.find((q) => q.matId === "m_w_zel_j"), pr = t0.pos.find((q) => q.matId === "m_fe5");
  ok("Zapis: autor przyjęcia = zalogowany pracownik", t0.kto === "u_e2e_k", t0.kto);
  ok("Zapis: wariant ukryty z migawką (cena bazowa żeliwa 1,30, cennik 1,45)", pw && pw.ukryty === true && pw.bazowa === 1.3 && pw.cennik === 1.45, JSON.stringify(pw));
  ok("Zapis: ręczna zmiana ceny wykrywalna (zapłacono 1,10 przy cenniku 1,00)", pr && pr.price === 1.1 && pr.cennik === 1, JSON.stringify(pr));
  // właściciel: Ceny specjalne — Kasia z obiema pozycjami i niezależnie przeliczoną dopłatą
  await p.keyboard.press("Escape"); await p.evaluate(() => localStorage.setItem("sk_session_v2", JSON.stringify("u_owner"))); await p.reload(); await p.waitForTimeout(1500);
  await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(300); await p.locator(".sk-kat-item").filter({ hasText: "Wynik" }).first().click(); await p.waitForTimeout(500);
  await p.getByText("Ceny specjalne").click(); await p.waitForTimeout(500);
  const dlg = p.getByRole("dialog", { name: "Ceny specjalne" });
  const kasia = dlg.getByRole("button", { name: /Kasia Test/ });
  ok("Ceny specjalne: pracownik widoczny z imienia", await kasia.isVisible());
  await kasia.click(); await p.waitForTimeout(300);
  const oczek = (200 * (1.45 - 1.3) + 100 * (1.1 - 1.0)).toFixed(2).replace(".", ",");
  const tk = await dlg.innerText();
  ok("Ceny specjalne: dopłata Kasi = 200×(1,45−1,30) + 100×(1,10−1,00) = " + oczek + " zł", tk.includes("30,00 zł") && tk.includes("10,00 zł") && tk.includes("ukryty wariant") && tk.includes("ręczna zmiana ceny"), oczek);
  // magazyn: wariant liczy się jako żeliwo (jedna kupa), nie osobny materiał
  const st = await p.evaluate(() => { const t = JSON.parse(localStorage.getItem("sk_tx_v2")); const w = (id) => t.reduce((a, x) => a + x.pos.filter((q) => q.matId === id).reduce((b, q) => b + q.w, 0), 0); return { zel: w("m_fe4"), war: w("m_w_zel_j") }; });
  await p.keyboard.press("Escape"); await p.locator("nav button", { hasText: "Magazyn" }).first().click(); await p.waitForTimeout(500);
  const mag = await p.evaluate(() => document.querySelector(".sk-main").innerText);
  const ix = mag.indexOf("Żeliwo — jakość");
  ok("Magazyn: wariant nie jest osobnym materiałem na placu", ix < 0 && st.war > 0, JSON.stringify(st) + " | " + mag.slice(0, 200).replace(/\n/g, " / ") + " …" + mag.slice(Math.max(0, ix - 150), ix + 40).replace(/\n/g, " / "));
  ok("Cennik: brak błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // 15. Plac (101): karta wizyty Stal+Kolor → brutto → 2 kolory → tara → kasa → jedno FPO → wypłacona; bez karty nie zważysz; druga wypłata odrzucona
  const { ctx, p, errs } = await fresh(null, { szczelne: true });
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const foto = async () => { await p.locator('.sk-waz input[type=file]').setInputFiles({ name: "w.png", mimeType: "image/png", buffer: PNG }); await p.waitForTimeout(400); };
  const metal = async (re) => { const b = p.locator(".sk-waz button").filter({ hasText: re }).first(); if (!(await b.count())) { await p.getByRole("button", { name: /Więcej metali/ }).click(); await p.waitForTimeout(250); } await p.locator(".sk-waz button").filter({ hasText: re }).first().click(); await p.waitForTimeout(250); };
  const cyfry = async (s) => { for (const d of s) await p.getByRole("button", { name: d === "," ? "Cyfra ," : "Cyfra " + d }).click(); };
  // stały klient FPO z historii + jego wcześniejsza wizyta (tara 1800 kg); ustawienie „zdjęcie zawsze”, bez zdjęcia kabiny (sprawdzamy regułę „zawsze”)
  const P = await p.evaluate(() => {
    const KL = (plate, nazwisko) => { const tx = JSON.parse(localStorage.getItem("sk_tx_v2")); const wz = tx.find((x) => x.osoba && x.osoba.adres && x.zrodlo && x.pos && x.pos.length);
    tx.unshift({ ...wz, id: "kl_" + nazwisko, no: "FPO/2026/11/9" + nazwisko.length, ts: Date.now() - 5 * 86400000, plate, punkt: "pk_kos", osoba: { ...wz.osoba, imie: "Jan", nazwisko }, kind: "FPO" });
    localStorage.setItem("sk_tx_v2", JSON.stringify(tx)); return plate; };
    const t = { plate: KL("GD 7E2E1", "Testowy") };
    const w = JSON.parse(localStorage.getItem("sk_plac_v1")).filter((x) => x.plate !== t.plate);
    w.push({ id: "e2e_hist", no: 60, kolor: 3, plate: t.plate, typ: "stal", status: "wyplacona", punkt: "pk_kos", ts: Date.now() - 3 * 86400000, kto: "u_demo_ania", alerty: [], waz: [{ id: "e2e_h1", rodzaj: "tara", w: 1800, ts: Date.now() - 3 * 86400000, kto: "u_demo_ania" }] });
    localStorage.setItem("sk_plac_v1", JSON.stringify(w));
    const s = JSON.parse(localStorage.getItem("sk_set_v2") || "{}"); s.plac = { ...(s.plac || {}), szczelne: true, zdjecia: "zawsze", kabina: false }; localStorage.setItem("sk_set_v2", JSON.stringify(s));
    return t.plate;
  });
  await p.reload(); await p.waitForTimeout(1500);
  // „+” w dolnym pasku = nowa karta auta, nie kreator z wagą luzem
  await p.getByRole("button", { name: "Nowe auto" }).first().click(); await p.waitForTimeout(500);
  ok("Plac: „+” zakłada kartę auta (nie ma kreatora z wagą luzem)", await p.getByLabel("Tablica rejestracyjna").isVisible() && !(await p.getByText(/Krok \d z 4/).count()));
  await p.getByLabel("Tablica rejestracyjna").fill(P);
  ok("Plac (właściciel, wszystkie punkty): bez wyboru placu karta się nie założy", await p.getByText("Który plac?").isVisible() && await p.getByRole("button", { name: "Stal + Kolor" }).isDisabled());
  await p.getByRole("button", { name: "Kościerzyna", exact: true }).last().click(); await p.getByRole("button", { name: "Stal + Kolor" }).click(); await p.waitForTimeout(500);
  const W0 = await p.evaluate((P) => JSON.parse(localStorage.getItem("sk_plac_v1")).find((x) => x.plate === P && x.status === "otwarta"), P);
  ok("Plac: karta z numerem 1–99 i typem Stal + Kolor", W0 && W0.no >= 1 && W0.no <= 99 && W0.typ === "oba" && (await p.getByText("Daj kierowcy kartkę nr").isVisible()), JSON.stringify(W0 && { no: W0.no, typ: W0.typ }));
  await p.getByRole("button", { name: "Gotowe" }).click(); await p.waitForTimeout(400);
  // drugi raz to samo auto → zablokowane
  await p.getByRole("button", { name: "Nowe auto" }).first().click(); await p.waitForTimeout(400); await p.getByLabel("Tablica rejestracyjna").fill(P); await p.waitForTimeout(200);
  ok("Plac: to samo auto drugi raz — blokada („już jest na placu”)", await p.getByText(/już jest na placu/).isVisible() && await p.getByRole("button", { name: "Stal + Kolor" }).isDisabled());
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  // „Waż” = najpierw wybór karty
  await p.getByRole("button", { name: "Waż", exact: true }).click(); await p.waitForTimeout(400);
  ok("Plac: „Waż” najpierw pyta o kartę (bez karty nie zważysz)", await p.getByText("Które auto ważysz?").isVisible());
  await p.getByRole("button", { name: `Waż kartę ${W0.no}, ${P}` }).click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: /Waż brutto/ }).click(); await p.waitForTimeout(400);
  await cyfry("3200"); await p.getByRole("button", { name: "Zapisz", exact: true }).click(); await p.waitForTimeout(250);
  ok("Plac: zdjęcie „zawsze” — zapis bez zdjęcia odrzucony", await p.getByText(/Zrób zdjęcie/).isVisible() && !(await p.getByRole("button", { name: "Tak", exact: true }).count()));
  await foto(); await p.getByRole("button", { name: "Zapisz", exact: true }).click(); await p.waitForTimeout(300);
  ok("Plac: potwierdzenie przed zapisem („… → nr X, tablica?”)", await p.getByText(new RegExp(`→ nr ${W0.no}, ${P.replace(/\s/g, "\\s")}\\?`)).isVisible());
  await p.getByRole("button", { name: "Tak", exact: true }).click(); await p.waitForTimeout(500);
  // kolor 1: mosiądz w Koszu 3 (tara 24), był na aucie przy brutto → odejmie się od stali
  await p.getByRole("button", { name: "Waż", exact: true }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: `Waż kartę ${W0.no}, ${P}` }).click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: /Waż kolor/ }).click(); await p.waitForTimeout(400);
  await metal(/^Mosiądz/);
  await p.locator(".sk-waz button").filter({ hasText: /^Kosz 3/ }).click(); await cyfry("70"); await foto();
  await p.getByRole("button", { name: "Zapisz", exact: true }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Tak", exact: true }).click(); await p.waitForTimeout(500);
  // kolor 2: miedź mix 28,50 przy cenniku 27,00 (+5,6% > 3%) → bez powodu nie zapisze
  await p.getByRole("button", { name: "Waż", exact: true }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: `Waż kartę ${W0.no}, ${P}` }).click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: /Waż kolejny kolor/ }).click(); await p.waitForTimeout(400);
  await metal(/^Miedź mix/);
  await p.getByTitle("Zmień cenę").click(); await p.getByLabel("Cena za kg").fill("28,50"); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
  await p.locator(".sk-waz input[type=checkbox]").uncheck(); await cyfry("30"); await foto();
  await p.getByRole("button", { name: "Zapisz", exact: true }).click(); await p.waitForTimeout(250);
  ok("Plac: cena ponad cennik > 3% — bez powodu nie zapisze", await p.getByText(/wybierz powód/).isVisible());
  await p.locator(".sk-waz button", { hasText: "Stały klient" }).click(); await p.getByRole("button", { name: "Zapisz", exact: true }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: "Tak", exact: true }).click(); await p.waitForTimeout(500);
  // tara 1700 przy historii 1800 → alert
  await p.getByRole("button", { name: "Waż", exact: true }).click(); await p.waitForTimeout(300); await p.getByRole("button", { name: `Waż kartę ${W0.no}, ${P}` }).click(); await p.waitForTimeout(400);
  await p.getByRole("button", { name: /Waż tarę/ }).click(); await p.waitForTimeout(400); await cyfry("1700"); await foto();
  await p.getByRole("button", { name: "Zapisz", exact: true }).click(); await p.waitForTimeout(300);
  ok("Plac: tara historyczna — „zwykle 1 800 kg, dziś 1 700 kg (−100 kg)”", await p.getByText(/zwykle 1\s?800 kg, dziś 1\s?700 kg \(−100 kg\)/).isVisible());
  await p.getByRole("button", { name: "Tak", exact: true }).click(); await p.waitForTimeout(600);
  const W1 = await p.evaluate((id) => JSON.parse(localStorage.getItem("sk_plac_v1")).find((x) => x.id === id), W0.id);
  ok("Plac: po tarze karta sama idzie do kasy; alerty tary i ceny zapisane", W1.status === "do_wyplaty" && W1.alerty.some((a) => a.typ === "tara") && W1.alerty.some((a) => a.typ === "cena" && /Stały klient/.test(a.txt)), JSON.stringify({ st: W1.status, al: W1.alerty.map((a) => a.typ) }));
  ok("Plac: zdjęcia w IndexedDB, w karcie tylko znacznik", W1.waz.every((z) => z.foto === "idb"), JSON.stringify(W1.waz.map((z) => z.foto)));
  // dwie kasy naraz (dwie karty przeglądarki): obie otwierają tę samą kartę, płaci jedna
  const p2 = await ctx.newPage(); await p2.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort()); await p2.goto(URL); await p2.waitForTimeout(1500);
  for (const q of [p, p2]) { await q.locator("nav button:visible", { hasText: "Szef" }).click(); await q.waitForTimeout(300); await q.locator(".sk-kat-item", { hasText: "Plac" }).first().click(); await q.waitForTimeout(400); await q.getByRole("button", { name: "Do kasy", exact: true }).click(); await q.waitForTimeout(400); await q.getByRole("button", { name: `Wypłać kartę ${W0.no}, ${P}` }).click(); await q.waitForTimeout(700); }
  ok("Kasa: dane stałego klienta z karty (po tablicy), wagi zablokowane", await p.getByText(/Kasa · karta/).isVisible() && !(await p.getByRole("button", { name: /Dodaj metal/ }).count()) && !(await p.getByRole("button", { name: "Usuń pozycję" }).count()));
  for (const q of [p, p2]) { if (!(await q.getByText("jak ostatnio").count()) && await q.getByRole("button", { name: "Własne gospodarstwo domowe" }).count()) await q.getByRole("button", { name: "Własne gospodarstwo domowe" }).click(); await q.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); })); }
  const n0 = await txCount(p);
  await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1600);
  const t = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2"))[0]);
  const W2 = await p.evaluate((id) => JSON.parse(localStorage.getItem("sk_plac_v1")).find((x) => x.id === id), W0.id);
  const stal = t.pos.find((q) => q.g === "FE"), mos = t.pos.find((q) => q.n === "Mosiądz"), cu = t.pos.find((q) => q.n === "Miedź mix");
  // netto stali = 3200 − 1700 − (70 − 24 mosiądz był na aucie) = 1454; mosiądz 70 − 24 = 46; miedź 30 × 28,50
  ok("Kasa: jedno FPO na całą wizytę — stal netto 1454 kg, mosiądz 46 kg (−Kosz 3), miedź 30 kg × 28,50", t.kind === "FPO" && t.wizyta === W0.id && t.pos.length === 3 && stal && stal.w === 1454 && stal.brutto === 3200 && stal.tara === 1700 && stal.zAuta === 46 && mos && mos.w === 46 && mos.taraPoj === 24 && cu && cu.w === 30 && cu.price === 28.5 && cu.powod === "Stały klient", JSON.stringify(t.pos.map((q) => [q.n, q.w, q.price])));
  ok("Kasa: karta wypłacona; przyjęcie w punkcie karty, cena i wagowy z ważenia", W2.status === "wyplacona" && W2.txId === t.id && t.punkt === "pk_kos" && cu.cennik === 27 && cu.kto && (await txCount(p)) === n0 + 1, JSON.stringify({ st: W2.status }));
  await p2.waitForTimeout(800); await p2.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p2.waitForTimeout(1200);
  ok("Kasa: druga wypłata tej samej karty odrzucona (druga kasa)", (await p2.getByText(/druga wypłata niemożliwa/).isVisible()) && (await txCount(p2)) === n0 + 1);
  await p2.close();
  await p.getByRole("button", { name: "Zamknij" }).first().click().catch(() => {}); await p.keyboard.press("Escape").catch(() => {}); await p.waitForTimeout(400);
  ok("Plac: wypłacona karta znika z placu", !(await p.getByRole("button", { name: new RegExp(`^Karta ${W0.no}, `) }).count()));
  ok("Plac: brak błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
}
{ // 15b. Plac: pracownik nie zmieni zapisanej wagi (tylko „Cofnij” 30 s), korekta kierownika z powodem → dziennik + alert
  const { ctx, p, errs } = await fresh("pracownik", { szczelne: true });
  await p.locator("nav button:visible", { hasText: "Plac" }).click(); await p.waitForTimeout(500);
  await p.locator(".sk-plac button[aria-label^='Karta 1, ']").first().click(); await p.waitForTimeout(500);
  ok("Pracownik: brak korekty i anulowania zapisanego ważenia", !(await p.getByRole("button", { name: /^Korekta:/ }).count()) && !(await p.getByRole("button", { name: /^Cofnij/ }).count()) && !(await p.getByRole("button", { name: "Anuluj kartę" }).count()));
  ok("Pracownik na Placu: brak cen sprzedaży i marży", !/marż|huta|sprzeda/i.test(await p.locator("body").innerText()));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  // świeże ważenie pracownika → „Cofnij” jest (30 s), potem znika
  await p.evaluate(() => { const w = JSON.parse(localStorage.getItem("sk_plac_v1")); const c = w.find((x) => x.no === 6 && x.punkt === "pk_kos"); c.waz.push({ id: "e2e_c", rodzaj: "brutto", matId: "m_fe1", n: "Złom stalowy wsadowy", g: "FE", w: 2000, price: 1.2, cennik: 1.2, ts: Date.now(), kto: "u_t" }); localStorage.setItem("sk_plac_v1", JSON.stringify(w)); });
  await p.reload(); await p.waitForTimeout(1500); await p.locator("nav button:visible", { hasText: "Plac" }).click(); await p.waitForTimeout(400);
  await p.locator(".sk-plac button[aria-label^='Karta 6, ']").first().click(); await p.waitForTimeout(400);
  ok("Pracownik: „Cofnij” przez 30 s od swojego zapisu", await p.getByRole("button", { name: /^Cofnij \d+ s/ }).isVisible());
  ok("Plac (pracownik): brak błędów JS", errs.length === 0, errs.join(" | "));
  await ctx.close();
  const k = await fresh("operator", { szczelne: true });
  await k.p.locator("nav button:visible", { hasText: "Plac" }).click(); await k.p.waitForTimeout(400);
  await k.p.locator(".sk-plac button[aria-label^='Karta 1, GKS 12345']").first().click(); await k.p.waitForTimeout(400);
  await k.p.getByRole("button", { name: /^Korekta:/ }).first().click(); await k.p.getByLabel("Poprawna masa").fill("3400");
  ok("Kierownik: korekta bez powodu zablokowana", await k.p.getByRole("button", { name: "Zapisz korektę" }).isDisabled());
  await k.p.getByLabel("Powód korekty").fill("Źle odczytana waga"); await k.p.getByRole("button", { name: "Zapisz korektę" }).click(); await k.p.waitForTimeout(500);
  const kc = await k.p.evaluate(() => { const w = JSON.parse(localStorage.getItem("sk_plac_v1")).find((x) => x.no === 1 && x.punkt === "pk_kos"); const z = w.waz[0]; const log = JSON.parse(localStorage.getItem("sk_audit_v1") || "[]"); return { w: z.w, kor: z.korekty, al: w.alerty.map((a) => a.typ), log: log[0] && log[0].a }; });
  ok("Kierownik: korekta zapisana z historią (przed/po/powód), alert do właściciela, wpis w dzienniku", kc.w === 3400 && kc.kor && kc.kor[0].przed === 3450 && kc.kor[0].powod === "Źle odczytana waga" && kc.al.includes("korekta") && kc.log === "Korekta ważenia", JSON.stringify(kc));
  await k.ctx.close();
}
if (przywrocono) console.log(`  (Chrome file:// zgubił pamięć przy przeładowaniu ${przywrocono}× — przywrócona przez test, nie przez aplikację)`);
await browser.close();
console.log(`\n${passed} OK, ${failed} błędów`);
process.exit(failed ? 1 : 0);
