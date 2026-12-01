// SkupOS — wspólne narzędzie testów: stały zestaw danych + przejście przez WSZYSTKIE ekrany roli (390 px).
// Używają: tests/leak.mjs (szczelność cen sprzedaży), tests/format.mjs (złoto, format PL).
// Każdy odwiedzony ekran → measure(page) → { t: tekst, w: szerokość, ...co zwróci extra }.
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const URL = "file://" + path.join(root, "index.html");
export const FIXED = new Date("2026-12-01T14:00:00+01:00").getTime();
export const norm = (t) => String(t || "").replace(/\s+/g, " ").trim();
const block = (p) => p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());

export function crawler(browser, { theme = "dark", width = 390 } = {}) {
  const newCtx = () => browser.newContext({ viewport: { width, height: 844 }, reducedMotion: "reduce" });

  // Jeden wspólny zestaw danych (dane pokazowe, stały czas) + odbiorcy z cenami + wydania z cenami (też w bieżącym miesiącu)
  async function baseSnapshot() {
    const ctx = await newCtx(); const p = await ctx.newPage(); await block(p);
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
    const withPrice = disp.map((d, i) => { const m = mats.find((x) => x.id === d.matId) || { sell: 1 }; return i % 2 ? d : { ...d, price: +(m.sell * 1.02).toFixed(2) }; });
    const extra = mats.slice(0, 6).map((m, i) => ({ id: "d_now" + i, matId: m.id, w: 400 + i * 150, contractor: i % 2 ? "Huta Testowa" : "Pośrednik Testowy", price: +(m.sell * 1.01).toFixed(2), dateKey: "2026-12-01", ts: FIXED - 3600000 * (i + 1) }));
    snap.sk_disp_v2 = JSON.stringify([...extra, ...withPrice]);
    snap.sk_theme = theme;
    return snap;
  }

  // Przejście przez ekrany: start, dolny pasek, zakładki, menu Szef/Więcej, Doradca (kontekst AI), szczegóły przyjęcia, dokument FPO
  async function crawl(role, snap, extra = async () => ({})) {
    const ctx = await newCtx(); const p = await ctx.newPage(); await block(p);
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
    const measure = async (withInputs) => ({
      t: norm(await p.evaluate((wi) => document.body.innerText + (wi ? " | " + [...document.querySelectorAll("input,textarea,select")].map((e) => e.value + "/" + (e.placeholder || "")).join(";") : ""), withInputs)),
      w: await p.evaluate(() => document.documentElement.scrollWidth),
      ...(await extra(p)),
    });
    const grab = async (name) => {
      await settle();
      out[name] = await measure(true);
      const tabs = await p.locator('[role="tab"]').allInnerTexts();
      for (const t of tabs) {
        const loc = p.locator('[role="tab"]', { hasText: t }).first();
        if (!(await loc.isVisible().catch(() => false))) continue;
        await loc.click({ timeout: 2000 }).catch(() => {}); await settle();
        out[name + " › " + t] = await measure(false);
      }
    };
    const reload = async () => { await p.reload(); await p.waitForTimeout(1400); };
    const navClick = async (label) => { await p.keyboard.press("Escape"); await p.locator("nav button", { hasText: label }).first().click({ timeout: 3000 }); };
    await grab("start");
    const navs = (await p.locator("nav button").allInnerTexts()).map((s) => s.trim()).filter(Boolean);
    for (const n of navs) {
      if (/^Przyjęcie$/.test(n)) { try { await navClick(n); await grab("kreator"); } catch (e) { } await reload(); continue; }
      try { await navClick(n); await grab(n); } catch (e) { out["!" + n] = { t: "nie da się kliknąć", w: 0 }; await reload(); }
    }
    const menu = navs.find((n) => /Szef|Więcej|Menu/.test(n));
    if (menu) {
      await reload(); await navClick(menu); await settle();
      const items = (await p.locator(".sk-kat-item").allInnerTexts()).map((t) => t.split("\n")[0].trim());
      for (const it of items) {
        await reload();
        try { await navClick(menu); await settle(); await p.locator(".sk-kat-item").filter({ hasText: it }).first().click({ timeout: 3000 }); await grab("menu › " + it); }
        catch (e) { out["!menu › " + it] = { t: "nie da się kliknąć", w: 0 }; continue; }
        if (/Doradca/.test(it)) { // co wysyłamy do AI
          try {
            await p.getByText("Prezes (CEO)").first().click({ timeout: 2000 }); await settle();
            const ta = p.locator("textarea").last(); await ta.fill("Ile zarabiamy?"); await ta.press("Enter"); await p.waitForTimeout(1200);
          } catch (e) { }
          out["AI › kontekst wysłany do modelu"] = { t: ai.length ? norm(ai[ai.length - 1]) : "(brak zapytania)", w: 0, ai: true };
        }
      }
    }
    for (const start of ["start", "menu › Przyjęcia"]) {
      await reload();
      try {
        if (start !== "start") { if (!menu) continue; await navClick(menu); await settle(); await p.locator(".sk-kat-item").filter({ hasText: "Przyjęcia" }).first().click({ timeout: 2500 }); await settle(); }
        const card = p.locator("button.rounded-card.text-left").first();
        if (!(await card.count())) continue;
        await card.click({ timeout: 2500 }); await settle();
        out[start + " › szczegóły przyjęcia"] = await measure(false);
        const doc = p.locator("button", { hasText: /^\s*Dokument\s*$/ }).first();
        if (await doc.count()) { await doc.evaluate((b) => b.click()); await settle(); out[start + " › dokument FPO/KPO"] = { ...(await measure(false)), doc: true }; }
      } catch (e) { if (process.env.KEYS) console.log("    (szczegóły:", start, e.message.split("\n")[0], ")"); }
    }
    await ctx.close();
    return { screens: out, errs: errs.join(" | ") };
  }
  return { baseSnapshot, crawl };
}
