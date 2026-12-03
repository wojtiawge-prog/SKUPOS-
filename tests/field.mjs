// SkupOS — „Dzień w skupie” (8888): przegląd terenowy liczony automatycznie, 390 px, każda rola, jasny (słońce) i ciemny motyw.
//  • kontrast tekstu WCAG AA (4,5:1; duży tekst ≥ 24 px albo ≥ 18,7 px pogrubiony: 3:1) — kolor tekstu vs FAKTYCZNE tło pod nim,
//  • cele dotyku: każdy przycisk / pole / zakładka min. 48 × 48 px (rękawice; Apple 44, Google 48),
//  • strefa kciuka: główna akcja („Przyjęcie”) w dolnej części ekranu na starcie,
//  • przyjęcie od stałego klienta: liczba tapnięć i szacowany czas (model KLM) — cel ≤ 10 tapnięć, ≤ 20 s.
// Uruchom: npm run build && node tests/field.mjs     OUT=docs/redesign/8888/pomiar-po.json zapisuje wynik
// STRICT=1 → kod wyjścia ≠ 0, gdy cokolwiek nie spełnia progu (w npm test).
import { chromium } from "playwright";
import fs from "node:fs";
import { crawler, URL } from "./_crawl.mjs";

const ROLES = (process.env.ROLES || "owner,operator,pracownik,kierowca,controller,marketing,accountant").split(",");
const THEMES = (process.env.THEMES || "light,dark").split(",");
const MIN = 48;

// pomiar jednego stanu ekranu (strona albo otwarty arkusz)
export const measureField = async (p) => { // najpierw koniec animacji (arkusz w trakcie wjazdu ma przezroczystość — fałszywy zły kontrast)
  await p.evaluate(() => Promise.race([Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))])).catch(() => {});
  // framer-motion animuje przezroczystość w JS (getAnimations go nie widzi) — czekaj, aż otwarty arkusz i jego kontenery mają pełną widoczność
  await p.evaluate(() => new Promise((res) => { const t0 = Date.now(); const stable = () => { const dl = [...document.querySelectorAll('[role="dialog"]')].pop(); for (let a = dl || document.querySelector(".sk-main"); a; a = a.parentElement) { const o = +getComputedStyle(a).opacity; if (o > 0.02 && o < 0.98) return false; } return true; }; const tick = () => (stable() || Date.now() - t0 > 3000 ? res() : setTimeout(tick, 100)); tick(); })).catch(() => {});
  return p.evaluate((MIN) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const dlg = [...document.querySelectorAll('[role="dialog"]')].filter(vis).pop();
  const root = dlg || document.body;
  const parse = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const mix = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
  // tło pod elementem: warstwy od elementu w górę aż do pierwszego kryjącego koloru; gradient = jego najciemniejszy/najjaśniejszy kolor (gorszy przypadek liczony osobno)
  const bgOf = (el) => {
    const layers = []; let opacity = 1;
    for (let a = el; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      opacity *= +s.opacity;
      const img = s.backgroundImage;
      if (img && img.includes("gradient")) { const cols = (img.match(/rgba?\([^)]+\)/g) || []).map(parse).filter((c) => c && c.a > 0.5); if (cols.length) { layers.push({ grad: cols }); break; } }
      const c = parse(s.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; }
    }
    const rootBg = parse(getComputedStyle(document.querySelector(".sk-root") || document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    const flatten = (pick) => { let base = rootBg.a >= 0.99 ? rootBg : { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) { const L = layers[i]; base = L.grad ? { ...pick(L.grad), a: 1 } : mix(L, base); } return base; };
    return { bgs: [flatten((g) => g[0]), flatten((g) => g[g.length - 1])], opacity };
  };
  const disabled = (el) => !!el.closest("button:disabled,[aria-disabled=true],fieldset:disabled,[inert]");
  // ── kontrast
  const bad = []; let checked = 0; const seen = new Set();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode; const txt = n.nodeValue.replace(/\s+/g, " ").trim(); if (!txt || txt.length < 2) continue;
    const el = n.parentElement; if (!el || seen.has(el) || !vis(el) || disabled(el) || el.closest("[aria-hidden=true],svg,script,style")) continue;
    seen.add(el);
    const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.right < 0 || r.left > innerWidth) continue;
    const s = getComputedStyle(el); const fg0 = parse(s.color); if (!fg0) continue;
    const { bgs, opacity } = bgOf(el); if (opacity < 0.1) continue;
    let full = 1; for (let a = el; a; a = a.parentElement) full *= +getComputedStyle(a).opacity; if (full < 0.1) continue; // element w całości niewidoczny (np. ekran pod arkuszem w trakcie wyjścia)
    const px = parseFloat(s.fontSize), bold = +s.fontWeight >= 700;
    const need = px >= 24 || (px >= 18.66 && bold) ? 3 : 4.5;
    const worst = Math.min(...bgs.map((bg) => ratio(mix({ ...fg0, a: fg0.a * opacity }, bg), bg)));
    checked++;
    if (worst + 1e-6 < need) bad.push({ t: txt.slice(0, 40), r: Math.round(worst * 100) / 100, need, px: Math.round(px), fg: s.color, ...(window.__fieldDbg ? { chain: (() => { const c = []; for (let a = el; a && c.length < 9; a = a.parentElement) { const z = getComputedStyle(a); c.push(`${a.tagName}.${String(a.className || "").slice(0, 28)} bg=${z.backgroundColor} img=${z.backgroundImage.slice(0, 30)} op=${z.opacity}`); } return c; })() } : {}) });
  }
  // ── cele dotyku
  const small = []; let targets = 0;
  const q = "button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=radio],[role=switch],[role=checkbox],summary";
  const tSeen = new Set();
  root.querySelectorAll(q).forEach((el) => {
    if (!vis(el) || disabled(el) || el.disabled || el.closest("[aria-hidden=true]")) return;
    let box = el;
    if (el.matches("input[type=checkbox],input[type=radio]")) box = el.closest("label") || el;
    if (tSeen.has(box)) return; tSeen.add(box);
    const s = getComputedStyle(box);
    if (el.tagName === "A" && s.display === "inline" && el.closest("p")) return; // link w zdaniu — wyjątek WCAG 2.5.8
    const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > document.documentElement.scrollHeight) return;
    targets++;
    const m = Math.min(r.width, r.height);
    if (m < MIN - 0.5) small.push({ t: (el.getAttribute("aria-label") || el.innerText || el.placeholder || el.tagName).replace(/\s+/g, " ").trim().slice(0, 36), w: Math.round(r.width), h: Math.round(r.height) });
  });
  return { contrast: { checked, bad }, touch: { targets, small } };
  }, MIN);
};

export async function intakeTaps(browser) {
  const out = [];
  for (const want of ["KPO", "FPO"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const p = await ctx.newPage(); await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
    await p.goto(URL); await p.waitForTimeout(1400);
    await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1200);
    // pomiar kreatora bez kart wizyt (właściciel może wyłączyć „Szczelne przyjęcie”); Plac mierzy placTaps()
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("sk_set_v2") || "{}"); s.plac = { ...(s.plac || {}), szczelne: false }; localStorage.setItem("sk_set_v2", JSON.stringify(s)); }); await p.reload(); await p.waitForTimeout(1400);
    let res = null;
    for (let i = 0; i < 8 && !res; i++) {
      await p.evaluate(() => { window.__taps = 0; window.__screens = 1; if (!window.__tapL) { window.__tapL = true; document.addEventListener("pointerdown", () => { window.__taps++; }, true); } });
      await p.locator("nav button", { hasText: "Przyjęcie" }).click(); await p.waitForTimeout(350);
      await p.locator("button", { hasText: /wizyt/ }).nth(i).click(); await p.waitForTimeout(350);
      await p.locator("button").filter({ hasText: /zł\/kg$/ }).first().click(); await p.waitForTimeout(300);
      for (const d of ["1", "5", "0"]) await p.getByRole("button", { name: "Cyfra " + d }).click();
      await p.getByRole("button", { name: "Dalej", exact: true }).click(); await p.waitForTimeout(350);
      const isFpo = (await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).count()) > 0;
      if ((want === "FPO") !== isFpo) { await p.keyboard.press("Escape"); await p.getByRole("button", { name: "Zamknij" }).first().click().catch(() => {}); await p.waitForTimeout(300); continue; }
      let extra = [];
      if (isFpo) {
        // źródło: stały klient ma je podpowiedziane z poprzedniego przyjęcia (8888) — tapnięcie tylko, gdy nic nie jest wybrane
        if (!(await p.getByText("jak ostatnio").count())) { await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click(); extra.push("źródło"); }
        const cb = p.locator("input[type=checkbox]:not(:checked)");
        const n = await cb.count();
        for (let k = 0; k < n; k++) { await p.locator("input[type=checkbox]:not(:checked)").first().click({ force: true }).catch(() => {}); extra.push("oświadczenie"); }
        // „rodzaj odpadu” jest opcjonalny — najkrótsza poprawna ścieżka go pomija
      }
      const n0 = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2") || "[]").length);
      await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1400);
      const n1 = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2") || "[]").length);
      const taps = await p.evaluate(() => window.__taps);
      // KLM (Card, Moran, Newell): tapnięcie = wskazanie 1,1 s + dotyk 0,2 s; nowy ekran = decyzja 1,35 s (5 ekranów: klient, metal, waga, podsumowanie, zapis)
      const screens = 4 + (isFpo ? 1 : 0);
      res = { rodzaj: want, zapisane: n1 === n0 + 1, taps, czas_s: Math.round((taps * 1.3 + screens * 1.35) * 10) / 10, dodatkowe: extra };
    }
    out.push(res || { rodzaj: want, zapisane: false, taps: null, czas_s: null, dodatkowe: ["nie znaleziono klienta tego rodzaju"] });
    await ctx.close();
  }
  return out;
}

// Plac (101): stały klient przy kasie — karta zważona → „Do kasy” → karta → dane z historii po tablicy → zapis (cel ≤ 6 tapnięć, ≤ 10 s)
export async function placTaps(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const p = await ctx.newPage(); await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
  await p.goto(URL); await p.waitForTimeout(1400);
  await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1300);
  const out = [];
  for (const want of ["KPO", "FPO"]) {
    // karta „do wypłaty” z tablicą stałego klienta danego rodzaju (z historii przyjęć)
    const ok = await p.evaluate((want) => {
      // stały klient z unikalną tablicą (dane pokazowe są losowe, a kasa podpina klienta tylko po jednoznacznej tablicy)
      const tx = JSON.parse(localStorage.getItem("sk_tx_v2") || "[]");
      const wz = tx.find((x) => (want === "FPO" ? x.osoba && x.osoba.adres && x.zrodlo : x.firma && x.firma.nip));
      if (!wz) return false;
      const t = { ...wz, id: "ft_" + want, ts: Date.now() - 60000, plate: want === "FPO" ? "GD 7FPO1" : "GD 7KPO1", punkt: "pk_kos", ...(want === "FPO" ? { osoba: { ...wz.osoba, nazwisko: "Terenowy" } } : { firma: { ...wz.firma, nazwa: "Terenowa Sp. z o.o." } }) };
      tx.unshift(t); localStorage.setItem("sk_tx_v2", JSON.stringify(tx));
      const w = JSON.parse(localStorage.getItem("sk_plac_v1") || "[]");
      const T = Date.now();
      w.unshift({ id: "pt_" + want, no: want === "FPO" ? 41 : 42, kolor: 0, plate: t.plate, typ: "kolor", status: "do_wyplaty", punkt: "pk_kos", ts: T - 600000, doKasyTs: T - 60000, kto: "u_demo_ania", alerty: [],
        waz: [{ id: "pz_" + want, rodzaj: "kolor", matId: "m_br1", n: "Mosiądz", g: "CU", w: 52, price: 18, cennik: 18, ts: T - 300000, kto: "u_demo_ania", foto: "demo" }] });
      localStorage.setItem("sk_plac_v1", JSON.stringify(w)); return true;
    }, want);
    if (!ok) { out.push({ rodzaj: want, zapisane: false, taps: null, czas_s: null, dodatkowe: ["brak stałego klienta"] }); continue; }
    await p.reload(); await p.waitForTimeout(1500);
    await p.locator("nav button:visible", { hasText: /Plac|Szef/ }).first().click(); await p.waitForTimeout(300);
    if (await p.locator(".sk-kat-item", { hasText: "Plac" }).count()) { await p.locator(".sk-kat-item", { hasText: "Plac" }).first().click(); await p.waitForTimeout(400); }
    await p.evaluate(() => { window.__taps = 0; if (!window.__tapL) { window.__tapL = true; document.addEventListener("pointerdown", () => { window.__taps++; }, true); } });
    const extra = [];
    await p.getByRole("button", { name: "Do kasy", exact: true }).click(); await p.waitForTimeout(350);
    await p.getByRole("button", { name: new RegExp(`^Wypłać kartę ${want === "FPO" ? 41 : 42},`) }).click(); await p.waitForTimeout(700);
    if (want === "FPO") {
      if (!(await p.getByText("jak ostatnio").count()) && (await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).count())) { await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click(); extra.push("źródło"); }
      const n = await p.locator("input[type=checkbox]:not(:checked)").count();
      for (let k = 0; k < n; k++) { await p.locator("input[type=checkbox]:not(:checked)").first().click({ force: true }).catch(() => {}); extra.push("oświadczenie"); }
    }
    const n0 = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2") || "[]").length);
    await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click().catch(() => {}); await p.waitForTimeout(1400);
    const n1 = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2") || "[]").length);
    const taps = await p.evaluate(() => window.__taps);
    const screens = 3; // kolejka kasy, podsumowanie, dokument
    out.push({ rodzaj: "Plac " + want, zapisane: n1 === n0 + 1, taps, czas_s: Math.round((taps * 1.3 + screens * 1.35) * 10) / 10, dodatkowe: extra });
    await p.keyboard.press("Escape").catch(() => {}); await p.getByRole("button", { name: "Zamknij" }).first().click().catch(() => {}); await p.waitForTimeout(300);
  }
  await ctx.close();
  return out;
}

async function thumb(browser, snap, role) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const p = await ctx.newPage(); await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
  const users = JSON.parse(snap.sk_users_v2); users.push({ id: "u_t", login: role, pass: "x", name: "Test " + role, role });
  await p.addInitScript((d) => { if (!sessionStorage.getItem("__s")) { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.setItem("__s", "1"); } }, { ...snap, sk_users_v2: JSON.stringify(users), sk_session_v2: JSON.stringify("u_t") });
  await p.goto(URL); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const H = innerHeight;
    const cand = [...document.querySelectorAll("nav button, button")].filter((b) => /Przyjęcie|przyjęcie|Nowe przyjęcie|Nowe auto/.test((b.innerText || "") + " " + (b.getAttribute("aria-label") || ""))).map((b) => b.getBoundingClientRect()).filter((r) => r.width && r.height && r.top < H);
    const best = cand.sort((a, b) => b.bottom - a.bottom)[0];
    return best ? { y: Math.round(best.top + best.height / 2), H } : null;
  });
  await ctx.close();
  return r ? { ...r, wStrefie: r.y >= r.H * 0.55 } : null; // dolne 45% ekranu = naturalny zasięg kciuka przy trzymaniu jedną ręką
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const browser = await chromium.launch();
  const report = { data: new Date().toISOString().slice(0, 10), role: {}, przyjecie: null, kciuk: {} };
  let snapForThumb = null;
  for (const theme of THEMES) {
    const c = crawler(browser, { theme, width: 390 });
    const snap = await c.baseSnapshot(); if (theme === "light") snapForThumb = snap;
    for (const role of ROLES) {
      const { screens } = await c.crawl(role, snap, measureField);
      const agg = { ekrany: 0, tekstow: 0, kontrastZly: 0, celow: 0, celowMalych: 0, przyklady: { kontrast: {}, cele: {} } };
      for (const [name, s] of Object.entries(screens)) {
        if (!s.contrast) continue; agg.ekrany++;
        agg.tekstow += s.contrast.checked; agg.kontrastZly += s.contrast.bad.length; agg.celow += s.touch.targets; agg.celowMalych += s.touch.small.length;
        s.contrast.bad.forEach((b) => { const k = `${b.t} (${b.r}:1, ${b.px}px, ${b.fg})`; (agg.przyklady.kontrast[k] = agg.przyklady.kontrast[k] || []).push(name); });
        s.touch.small.forEach((b) => { const k = `${b.t} ${b.w}×${b.h}`; (agg.przyklady.cele[k] = agg.przyklady.cele[k] || []).push(name); });
      }
      report.role[`${role}/${theme}`] = agg;
      console.log(`${role.padEnd(10)} ${theme.padEnd(5)} ekrany ${String(agg.ekrany).padStart(3)} · kontrast źle ${agg.kontrastZly}/${agg.tekstow} (unikalne ${Object.keys(agg.przyklady.kontrast).length}) · cele < ${MIN}px ${agg.celowMalych}/${agg.celow} (unikalne ${Object.keys(agg.przyklady.cele).length})`);
    }
  }
  for (const role of ROLES) report.kciuk[role] = await thumb(browser, snapForThumb, role);
  report.przyjecie = [...(await intakeTaps(browser)), ...(await placTaps(browser))];
  console.log("kciuk:", Object.entries(report.kciuk).map(([r, v]) => `${r} ${v ? (v.wStrefie ? "OK" : "ZA WYSOKO") + " y=" + v.y : "brak"}`).join(" · "));
  console.log("przyjęcie stałego klienta:", report.przyjecie.map((x) => `${x.rodzaj}: ${x.taps} tapnięć, ~${x.czas_s} s${x.zapisane ? "" : " (NIE ZAPISANE)"}`).join(" · "));
  if (process.env.OUT) { fs.mkdirSync(process.env.OUT.replace(/\/[^/]+$/, ""), { recursive: true }); fs.writeFileSync(process.env.OUT, JSON.stringify(report, null, 1)); console.log("zapisano", process.env.OUT); }
  if (process.env.SHOW) for (const [k, v] of Object.entries(report.role)) { console.log("\n##", k); for (const [t, s] of Object.entries(v.przyklady.kontrast)) console.log("  K", t, "←", [...new Set(s)].slice(0, 3).join(", ")); for (const [t, s] of Object.entries(v.przyklady.cele)) console.log("  C", t, "←", [...new Set(s)].slice(0, 3).join(", ")); }
  await browser.close();
  if (process.env.STRICT) {
    const fail = Object.values(report.role).some((a) => a.kontrastZly || a.celowMalych) || Object.values(report.kciuk).some((v) => v && !v.wStrefie) || report.przyjecie.some((x) => !x.zapisane || x.taps > (/^Plac/.test(x.rodzaj) ? 6 : 10) || x.czas_s > (/^Plac/.test(x.rodzaj) ? 10 : 20));
    process.exit(fail ? 1 : 0);
  }
}
