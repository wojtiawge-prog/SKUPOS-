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
async function fresh(role, opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, ...opt });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1200);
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
    window.__cloudPunkty = { add: async () => ({}), update: async (id, patch) => { window.__calls.push(["update", id, patch]); }, assign: async () => {}, setNumeracja: async (v) => { window.__calls.push(["numeracja", v]); localStorage.setItem("sk_num_punkt", v ? "1" : "0"); } };
    window.__cloudNumer = { rezerwuj: async (rodzaj, punkt) => { window.__calls.push(["rezerwuj", rodzaj, punkt]); if (window.__numMode === "offline") return { offline: true }; if (window.__numMode === "stara") return { stara: true }; n++; return { nr: `${rodzaj}/KOS/2026/12/${String(n).padStart(4, "0")}` }; } };
  });
  await p.goto(URL); await p.waitForTimeout(1300);
  await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1000);
  await p.evaluate(() => { localStorage.setItem("sk_punkty", JSON.stringify([{ id: "pk1", nazwa: "Kościerzyna", aktywny: true }, { id: "pk2", nazwa: "Kartuzy", prefix: "KAR", aktywny: true }])); localStorage.setItem("sk_num_0007", "1"); localStorage.setItem("sk_num_punkt", "0"); });
  await p.reload(); await p.waitForTimeout(1300);
  await p.locator("nav button", { hasText: "Szef" }).click(); await p.waitForTimeout(400);
  await p.locator(".sk-kat-item").filter({ hasText: "Punkty skupu" }).first().click(); await p.waitForTimeout(600);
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
await browser.close();
console.log(`\n${passed} OK, ${failed} błędów`);
process.exit(failed ? 1 : 0);
