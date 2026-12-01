// SkupOS — test szczelności (+ szerokość 390 px na każdym odwiedzonym ekranie): role bez uprawnień NIE widzą cen sprzedaży (huta/odbiorca) ani niczego,
// co z nich wynika (marże, zysk, wartość po cenie sprzedaży). CLAUDE.md § 3, zasada nr 1.
//
// Metoda „różnicowa”: te same dane uruchamiamy dwa razy — w wariancie B wszystkie ceny sprzedaży
// (cennik, cenniki odbiorców, ceny na wydaniach) są ×1,37. Jeśli jakikolwiek tekst na ekranie roli
// różni się między A i B, to ten ekran zależy od cen sprzedaży = wyciek. Łapie też kwoty pochodne
// (sumy, procenty), których nie da się wyliczyć ręcznie.
// Uruchom: npm run build && node tests/leak.mjs   (opcjonalnie ROLES=pracownik,operator)
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL = "file://" + path.join(root, "index.html");
const ROLES = (process.env.ROLES || "operator,pracownik,kierowca,controller,marketing,accountant").split(",");
const FIXED = new Date("2026-12-01T14:00:00+01:00").getTime();
let failed = 0, passed = 0;
const ok = (name, cond, info = "") => { if (cond) { passed++; console.log("  ✓", name); } else { failed++; console.log("  ✗", name, info); } };

const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const block = (p) => p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());

// 1. Jeden wspólny zestaw danych (dane pokazowe, stały czas) + odbiorcy z cenami + wydania z cenami
async function baseSnapshot() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const p = await ctx.newPage(); await block(p);
  await p.clock.setFixedTime(FIXED);
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1500);
  const snap = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
  await ctx.close();
  const mats = JSON.parse(snap.sk_mat_v2);
  snap.sk_buyers_v1 = JSON.stringify([
    { id: "b_huta", name: "Huta Testowa", prices: Object.fromEntries(mats.map((m) => [m.id, +(m.sell * 1.04).toFixed(2)])), updated: FIXED },
    { id: "b_posr", name: "Pośrednik Testowy", prices: Object.fromEntries(mats.map((m) => [m.id, +(m.sell * 0.98).toFixed(2)])), updated: FIXED },
  ]);
  const disp = JSON.parse(snap.sk_disp_v2);
  snap.sk_disp_v2 = JSON.stringify(disp.map((d, i) => { const m = mats.find((x) => x.id === d.matId) || { sell: 1 }; return i % 2 ? d : { ...d, price: +(m.sell * 1.02).toFixed(2) }; }));
  const extra = mats.slice(0, 6).map((m, i) => ({ id: "d_now" + i, matId: m.id, w: 400 + i * 150, contractor: i % 2 ? "Huta Testowa" : "Pośrednik Testowy", price: +(m.sell * 1.01).toFixed(2), dateKey: "2026-12-01", ts: FIXED - 3600000 * (i + 1) }));
  snap.sk_disp_v2 = JSON.stringify([...extra, ...JSON.parse(snap.sk_disp_v2)]);
  return snap;
}
const scale = (snap, k) => {
  const s = { ...snap };
  const r = (v) => Math.round(v * k * 100) / 100;
  s.sk_mat_v2 = JSON.stringify(JSON.parse(s.sk_mat_v2).map((m) => ({ ...m, sell: r(+m.sell || 0) })));
  s.sk_buyers_v1 = JSON.stringify(JSON.parse(s.sk_buyers_v1).map((b) => ({ ...b, prices: Object.fromEntries(Object.entries(b.prices).map(([id, v]) => [id, r(v)])) })));
  s.sk_disp_v2 = JSON.stringify(JSON.parse(s.sk_disp_v2).map((d) => d.price ? { ...d, price: r(d.price) } : d));
  return s;
};

// 2. Przejście przez wszystkie ekrany roli; zwraca { ekran: tekst }
const norm = (t) => t.replace(/\s+/g, " ").trim();
async function crawl(role, snap) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const p = await ctx.newPage(); await block(p);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.setFixedTime(FIXED);
  const ai = [];
  await p.route("https://ai-proxy.test/**", async (r) => { try { ai.push(JSON.parse(r.request().postData() || "{}").system || ""); } catch (e) { } await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ content: [{ type: "text", text: "ok" }] }) }); });
  const users = JSON.parse(snap.sk_users_v2); users.push({ id: "u_t", login: role, pass: "x", name: "Test " + role, role });
  const data = { ...snap, sk_users_v2: JSON.stringify(users), sk_session_v2: JSON.stringify("u_t"), sk_ai_proxy: "https://ai-proxy.test/chat" };
  await p.addInitScript((d) => { if (!sessionStorage.getItem("__seeded")) { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); } }, data);
  await p.goto(URL); await p.waitForTimeout(1800);
  const out = {};
  const settle = () => p.waitForTimeout(600);
  const grab = async (name) => {
    await settle();
    out[name] = norm(await p.evaluate(() => document.body.innerText + " | " + [...document.querySelectorAll("input,textarea,select")].map((e) => e.value + "/" + (e.placeholder || "")).join(";")));
    out["__w " + name] = await p.evaluate(() => document.documentElement.scrollWidth);
    // zakładki wewnątrz ekranu
    const tabs = await p.locator('[role="tab"]').allInnerTexts();
    for (const t of tabs) {
      const loc = p.locator('[role="tab"]', { hasText: t }).first();
      if (!(await loc.isVisible().catch(() => false))) continue;
      await loc.click({ timeout: 2000 }).catch(() => {}); await settle();
      out[name + " › " + t] = norm(await p.evaluate(() => document.body.innerText));
      out["__w " + name + " › " + t] = await p.evaluate(() => document.documentElement.scrollWidth);
    }
  };
  const navClick = async (label) => { await p.keyboard.press("Escape"); await p.locator("nav button", { hasText: label }).first().click({ timeout: 3000 }); };
  await grab("start");
  const navs = (await p.locator("nav button").allInnerTexts()).map((s) => s.trim()).filter(Boolean);
  for (const n of navs) {
    if (/^Przyjęcie$/.test(n)) {
      try { await navClick(n); await grab("kreator"); } catch (e) { }
      await p.reload(); await p.waitForTimeout(1400); continue;
    }
    try { await navClick(n); await grab(n); } catch (e) { out["!" + n] = "nie da się kliknąć"; await p.reload(); await p.waitForTimeout(1400); }
  }
  const menu = navs.find((n) => /Szef|Więcej|Menu/.test(n));
  if (menu) {
    await p.reload(); await p.waitForTimeout(1400);
    await navClick(menu); await settle();
    const items = (await p.locator(".sk-kat-item").allInnerTexts()).map((t) => t.split("\n")[0].trim());
    for (const it of items) {
      await p.reload(); await p.waitForTimeout(1400);
      try { await navClick(menu); await settle(); await p.locator(".sk-kat-item").filter({ hasText: it }).first().click({ timeout: 3000 }); await grab("menu › " + it); }
      catch (e) { out["!menu › " + it] = "nie da się kliknąć"; continue; }
      if (/Doradca/.test(it)) { // co wysyłamy do AI — kontekst nie może zawierać danych sprzedaży
        try {
          await p.getByText("Prezes (CEO)").first().click({ timeout: 2000 }); await settle();
          const ta = p.locator("textarea").last(); await ta.fill("Ile zarabiamy?"); await ta.press("Enter"); await p.waitForTimeout(1200);
          if (!ai.length) { const send = p.locator('button[aria-label*="Wy"], button[title*="Wy"]').last(); await send.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(1200); }
        } catch (e) { }
        out["AI › kontekst wysłany do modelu"] = ai.length ? norm(ai[ai.length - 1]) : "(brak zapytania)";
      }
    }
  }
  // szczegóły pierwszego przyjęcia (bottom sheet) i dokument FPO/KPO — dla ról, które mają listę
  for (const start of ["start", "menu › Przyjęcia"]) {
    await p.reload(); await p.waitForTimeout(1400);
    try {
      if (start !== "start") { await navClick(menu); await settle(); await p.locator(".sk-kat-item").filter({ hasText: "Przyjęcia" }).first().click({ timeout: 2500 }); await settle(); }
      const card = p.locator("button.rounded-card.text-left").first();
      if (!(await card.count())) continue;
      await card.click({ timeout: 2500 }); await settle();
      out[start + " › szczegóły przyjęcia"] = norm(await p.evaluate(() => document.body.innerText));
      const doc = p.locator("button", { hasText: /^\s*Dokument\s*$/ }).first();
      if (await doc.count()) { await doc.evaluate((b) => b.click()); await settle(); out[start + " › dokument FPO/KPO"] = norm(await p.evaluate(() => document.body.innerText)); }
    } catch (e) { if (process.env.KEYS) console.log("    (szczegóły:", start, e.message.split("\n")[0], ")"); }
  }
  await p.reload(); await p.waitForTimeout(1400);
  out.__errs = errs.join(" | ");
  await ctx.close();
  return out;
}

// Jawne wyjątki: tylko decyzje właściciela zapisane w CLAUDE.md. Pusta lista = pełna szczelność.
const ALLOW = {
  // CLAUDE.md §6b „Decyzja otwarta: czy księgowy ma widzieć sprzedaż i marżę w Papierach” — do decyzji zostaje jak jest
  accountant: [/^menu › Papiery i podatki/],
};
const allowed = (role, k) => (ALLOW[role] || []).some((re) => re.test(k));
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return "…" + a.slice(Math.max(0, i - 50), i + 40) + "…  ⟷  …" + b.slice(Math.max(0, i - 50), i + 40) + "…"; };

console.log("SkupOS — szczelność cen sprzedaży (metoda różnicowa)");
const base = await baseSnapshot();
const A = base, B = process.env.SAME ? base : scale(base, 1.37);
for (const role of ROLES) {
  const a = await crawl(role, A), b = await crawl(role, B);
  const screens = Object.keys(a).filter((k) => !k.startsWith("__"));
  if (process.env.KEYS) console.log("   ", screens.join(" · "));
  const leaks = screens.filter((k) => a[k] !== b[k] && !allowed(role, k));
  ok(`${role}: ${screens.length} ekranów, żaden nie zależy od cen sprzedaży`, leaks.length === 0, leaks.map((k) => `\n      [${k}] ${firstDiff(a[k] || "", b[k] || "")}`).join(""));
  const words = screens.filter((k) => !allowed(role, k) && !/^AI ›|Doradca/.test(k) && /(?<![a-ząćęłńóśźż])(marż[aęyąo]\S*|zysk\S*|cen[aąy] sprzedaży|sprzedaż do hut)/i.test(a[k] || ""));
  ok(`${role}: brak słów marża / zysk / cena sprzedaży`, words.length === 0, words.map((k) => `\n      [${k}] ${(a[k].match(/.{0,40}(?<![a-ząćęłńóśźż])(marż[aęyąo]\S*|zysk\S*|cen[aąy] sprzedaży|sprzedaż do hut).{0,40}/i) || [""])[0]}`).join(""));
  if (a["AI › kontekst wysłany do modelu"]) ok(`${role}: kontekst AI bez marży`, !/marża handlowa/i.test(a["AI › kontekst wysłany do modelu"]), a["AI › kontekst wysłany do modelu"].slice(0, 200));
  const wide = Object.keys(a).filter((k) => k.startsWith("__w ") && a[k] > 390).map((k) => `${k.slice(4)} (${a[k]} px)`);
  ok(`${role}: każdy ekran mieści się w 390 px (bez przewijania w bok)`, wide.length === 0, wide.join(", "));
  ok(`${role}: brak błędów JS`, !a.__errs, a.__errs);
}
// kontrola metody: właściciel MUSI widzieć różnicę (inaczej test niczego nie mierzy)
{
  const prev = process.env.ROLES;
  const a = await crawl("owner", A), b = await crawl("owner", B);
  ok("kontrola: u właściciela różnice są widoczne (test działa)", Object.keys(a).some((k) => a[k] !== b[k]));
  const wideO = Object.keys(a).filter((k) => k.startsWith("__w ") && a[k] > 390).map((k) => `${k.slice(4)} (${a[k]} px)`);
  ok("owner: każdy ekran mieści się w 390 px (bez przewijania w bok)", wideO.length === 0, wideO.join(", "));
  ok("kontrola: u właściciela sprawdzanie słów coś znajduje (test działa)", Object.keys(a).some((k) => !k.startsWith("__") && /(?<![a-ząćęłńóśźż])(marż[aęyąo]\S*|zysk\S*)/i.test(a[k] || "")));
  ok("kontrola: właściciel dostaje marżę w kontekście AI", /marża handlowa/i.test(a["AI › kontekst wysłany do modelu"] || ""), a["AI › kontekst wysłany do modelu"]);
}
await browser.close();
console.log(`\n${passed} ✓  ${failed} ✗`);
process.exit(failed ? 1 : 0);
