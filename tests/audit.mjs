// SkupOS — audyt obliczeń: wstrzykuje pełny, kontrolowany zestaw danych (wszystkie rodzaje liczb),
// liczy wszystko NIEZALEŻNIE (osobny kod, nie z aplikacji) i porównuje z tym, co pokazują ekrany.
// Uruchom: npm run build && node tests/audit.mjs
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL = "file://" + path.join(root, "index.html");
let failed = 0, passed = 0;
const ok = (name, cond, info = "") => { if (cond) { passed++; console.log("  ✓", name); } else { failed++; console.log("  ✗", name, info); } };

/* ── niezależna arytmetyka ── */
const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const pad = (n) => String(n).padStart(2, "0");
const key = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const NOW = Date.now(), DAY = 864e5;
const todayK = key(NOW), monthK = todayK.slice(0, 7);
const startToday = new Date(new Date().setHours(0, 0, 0, 0)).getTime();
const minsToday = Math.max(1, Math.floor((NOW - startToday) / 60000));
const tsToday = (k) => startToday + Math.floor((minsToday * k) / 10) * 60000; // k=0..9 → rozłożone od północy do teraz

/* ── dane ── */
const M = [
  { id: "a_fe", n: "Stal A", g: "FE", buy: 1.10, sell: 1.40, stock: 0 },
  { id: "a_cu", n: "Miedź A", g: "CU", buy: 30.50, sell: 33.00, stock: 0 },
  { id: "a_al", n: "Alu A", g: "AL", buy: 6.00, sell: 7.50, stock: 0 },
  { id: "a_pb", n: "Ołów A", g: "PB", buy: 6.50, sell: 0, stock: 0 },      // brak ceny w cenniku → cena odbiorcy
  { id: "a_kab", n: "Kable A", g: "KAB", buy: 18.00, sell: 0, stock: 0 },  // brak jakiejkolwiek ceny sprzedaży
  { id: "a_ss", n: "Nierdzewka A", g: "SS", buy: 5.50, sell: 7.00, stock: 0 },
];
const mm = Object.fromEntries(M.map((m) => [m.id, m]));
const BUYERS = [
  { id: "b1", name: "Huta Dobra", prices: { a_fe: 1.50, a_cu: 34.0, a_pb: 7.80 } },
  { id: "b2", name: "Huta Pomyłka", prices: { a_pb: 45, a_fe: 21, a_al: 7.0 } }, // 45 zł/kg za ołów — pomyłka
];
const os = (i) => ({ imie: "Jan" + i, nazwisko: "Test", adres: "ul. Testowa " + i, dowod: "AAA00000" + i });
const fi = (i) => ({ nazwa: "Firma " + i, nip: "5260250274" });
let nr = 0;
const T = (ts, kind, payment, pos) => ({ id: "t" + ++nr, no: `${kind}/T/${nr}`, ts, kind, payment, plate: "", pos: pos.map(([matId, w, price]) => ({ matId, n: mm[matId].n, g: mm[matId].g, w, price })), ...(kind === "FPO" ? { osoba: os(nr), zrodlo: "Własne gospodarstwo domowe", osw: true } : { firma: fi(nr) }) });
const TX = [
  // dziś
  T(tsToday(1), "FPO", "gotowka", [["a_fe", 812.5, 1.10], ["a_cu", 12.35, 30.50]]),
  T(tsToday(3), "FPO", "przelew", [["a_pb", 230, 6.50], ["a_kab", 41.2, 18.00]]),
  T(tsToday(5), "KPO", "blik", [["a_al", 155, 6.20], ["a_ss", 300, 5.50]]),
  T(tsToday(7), "FPO", "gotowka", [["a_fe", 1000, 3.00]]),                     // dokładnie 3000,00 zł → bez PCC
  T(tsToday(8), "FPO", "gotowka", [["a_fe", 1000, 3.00], ["a_cu", 1, 0.01]]),  // 3000,01 zł → PCC 60 zł
  // ostatnie dni
  ...[1, 2, 3, 4, 5, 6, 8, 12, 20].flatMap((d) => [
    T(NOW - d * DAY - 3600e3, "FPO", d % 2 ? "gotowka" : "przelew", [["a_fe", 400 + d * 37.3, 1.10], ["a_al", 20 + d, 6.00]]),
    T(NOW - d * DAY - 7200e3, "KPO", "przelew", [["a_cu", 5 + d * 0.7, 30.50], ["a_pb", 60 + d * 3, 6.40]]),
  ]),
  // poprzedni miesiąc
  T(NOW - 45 * DAY, "FPO", "gotowka", [["a_fe", 2500, 1.05], ["a_ss", 120, 5.40]]),
  T(NOW - 50 * DAY, "KPO", "przelew", [["a_cu", 80, 29.00]]),
].sort((a, b) => b.ts - a.ts);
const DISP = [
  { id: "d1", matId: "a_fe", w: 2000, contractor: "Huta Dobra", price: 1.45, dateKey: todayK, ts: NOW - 60000 },
  { id: "d2", matId: "a_cu", w: 50, contractor: "Huta Dobra", dateKey: todayK, ts: NOW - 120000 },          // bez ceny → cena z cennika 33
  { id: "d3", matId: "a_fe", w: 1500, contractor: "Huta Dobra", price: 1.30, dateKey: key(NOW - 45 * DAY), ts: NOW - 45 * DAY },
];

/* ── wartości oczekiwane (niezależnie) ── */
const lv = (p) => r2(p.w * p.price);
const tot = (t) => r2(t.pos.reduce((a, p) => a + lv(p), 0));
const mass = (t) => t.pos.reduce((a, p) => a + p.w, 0);
const sus = (s, b) => s > 0 && b > 0 && ((s > b * 2.5 && s - b > 2) || s < b * 0.7);
const susHigh = (s, b) => s > 0 && b > 0 && s > b * 2.5 && s - b > 2;
const ref = (id) => { const m = mm[id]; if (m.sell > 0 && !susHigh(m.sell, m.buy)) return m.sell; const c = BUYERS.map((b) => b.prices[id]).filter((p) => p > 0 && !susHigh(p, m.buy)); return c.length ? Math.max(...c) : 0; };
const profitTx = (t) => r2(t.pos.reduce((a, p) => a + (ref(p.matId) > 0 ? r2(p.w * (ref(p.matId) - p.price)) : 0), 0));
const inDay = (k) => TX.filter((t) => key(t.ts) === k);
const today = inDay(todayK);
const E = {};
E.heroProfit = today.reduce((a, t) => a + profitTx(t), 0);
E.kgToday = today.reduce((a, t) => a + mass(t), 0);
E.cashToday = today.filter((t) => t.payment === "gotowka").reduce((a, t) => a + tot(t), 0);
const last7 = [...Array(7)].map((_, i) => key(NOW - i * DAY));
E.profit7 = TX.filter((t) => last7.includes(key(t.ts))).reduce((a, t) => a + profitTx(t), 0);
// średni koszt (wszystkie przyjęcia)
const agg = {}; TX.forEach((t) => t.pos.forEach((p) => { const x = agg[p.matId] || (agg[p.matId] = { w: 0, v: 0 }); x.w += p.w; x.v += lv(p); }));
const avgC = (id) => (agg[id] && agg[id].w > 0 ? agg[id].v / agg[id].w : mm[id].buy);
const W = (mk) => { const txs = TX.filter((t) => key(t.ts).startsWith(mk)); const ds = DISP.filter((d) => d.dateKey.startsWith(mk));
  const skup = r2(txs.reduce((a, t) => a + tot(t), 0)); let sp = 0, ko = 0; ds.forEach((d) => { const pr = d.price != null ? d.price : mm[d.matId].sell; sp += r2(d.w * pr); ko += d.w * avgC(d.matId); });
  return { skup, sprzedaz: r2(sp), koszt: r2(ko), marza: r2(r2(sp) - r2(ko)) }; };
E.W = W(monthK);
// magazyn
const stock = {}; TX.forEach((t) => t.pos.forEach((p) => { stock[p.matId] = (stock[p.matId] || 0) + p.w; })); DISP.forEach((d) => { stock[d.matId] = (stock[d.matId] || 0) - d.w; });
const stRows = M.filter((m) => (stock[m.id] || 0) > 0);
E.magCost = r2(stRows.reduce((a, m) => a + stock[m.id] * avgC(m.id), 0));
const priced = stRows.filter((m) => m.sell > 0 && !susHigh(m.sell, avgC(m.id)));
E.magSell = r2(priced.reduce((a, m) => a + stock[m.id] * m.sell, 0));
E.magProfit = r2(priced.reduce((a, m) => a + stock[m.id] * (m.sell - avgC(m.id)), 0));
// Papiery (miesiąc)
const inM = TX.filter((t) => key(t.ts).startsWith(monthK));
E.papTot = r2(inM.reduce((a, t) => a + tot(t), 0));
const prog = (ts) => (key(ts) >= "2026-11-03" ? 3000 : 1000);
E.pcc = inM.filter((t) => t.kind === "FPO").reduce((a, t) => a + (tot(t) > prog(t.ts) ? Math.round(Math.round(tot(t)) * 0.02) : 0), 0);
// Przyjęcia 7 dni
const from7 = key(NOW - 6 * DAY);
const tx7 = TX.filter((t) => key(t.ts) >= from7);
E.list7 = r2(tx7.reduce((a, t) => a + tot(t), 0)); E.list7kg = tx7.reduce((a, t) => a + mass(t), 0);
E.list7cu = r2(tx7.reduce((a, t) => a + t.pos.filter((p) => p.matId === "a_cu").reduce((s, p) => s + lv(p), 0), 0)); E.list7cuKg = tx7.reduce((a, t) => a + t.pos.filter((p) => p.matId === "a_cu").reduce((s, p) => s + p.w, 0), 0);
E.suspicious = [["Huta Pomyłka", "a_pb"], ["Huta Pomyłka", "a_fe"]].length;

/* ── odczyt ekranów ── */
const parseZl = (s) => { s = String(s).replace(/ | /g, " ").trim(); const m = s.match(/(-?[\d\s]+(?:,\d+)?)\s*(mln|tys\.)?\s*(zł|t|kg)?/); if (!m) return NaN; let v = parseFloat(m[1].replace(/\s/g, "").replace(",", ".")); if (m[2] === "mln") v *= 1e6; if (m[2] === "tys.") v *= 1e3; if (m[3] === "t") v *= 1000; return v; };
const tolOf = (s) => (/mln/.test(s) ? 60000 : /tys\./.test(s) ? 60 : /\bt\b/.test(s) ? 60 : 1.01);
const near = (name, shown, exp) => { const v = parseZl(shown); ok(`${name}: ${shown} ≈ ${Math.round(exp * 100) / 100}`, Math.abs(v - exp) <= tolOf(shown), `odczyt ${v}`); };

const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
await p.goto(URL); await p.waitForTimeout(1500);
await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1200);
await p.evaluate(({ M, TX, DISP, BUYERS }) => { localStorage.setItem("sk_mat_v2", JSON.stringify(M)); localStorage.setItem("sk_tx_v2", JSON.stringify(TX)); localStorage.setItem("sk_disp_v2", JSON.stringify(DISP)); localStorage.setItem("sk_buyers_v1", JSON.stringify(BUYERS)); localStorage.removeItem("sk_profit_v1"); localStorage.removeItem("sk_profit_over_v2"); localStorage.removeItem("sk_history_v1"); }, { M, TX, DISP, BUYERS });
await p.reload(); await p.waitForTimeout(2600);
const cardVal = (label) => p.evaluate((label) => { const el = [...document.querySelectorAll("div,span")].find((e) => e.childElementCount === 0 && e.textContent.trim() === label); if (!el) return null; let c = el; for (let i = 0; i < 4 && c; i++) { c = c.parentElement; const v = c && c.querySelector("[class*='clamp'], .text-kpi, .text-hero, [class*='text-[20px]'], [class*='text-[18px]'], [class*='font-size: 21'], [class*='fontSize']"); if (v && v.textContent.match(/\d/)) return v.textContent; } return null; }, label);

console.log("SkupOS audyt obliczeń");
// Pulpit
near("Pulpit · dzisiejszy zysk (cennik, bez pomyłek odbiorcy)", await p.locator("[aria-label^='Zarobisz na dzisiejszym skupie'] .text-hero").textContent(), E.heroProfit);
near("Pulpit · tonaż dziś", await cardVal("Tonaż dziś"), E.kgToday);
near("Pulpit · gotówka dziś", await cardVal("Gotówka dziś"), E.cashToday);
near("Pulpit · zysk 7 dni", await cardVal("Zysk 7 dni"), E.profit7);
near("Pulpit · marża na sprzedanym (miesiąc)", await cardVal("Marża zrealizowana"), E.W.marza);
const body = await p.evaluate(() => document.body.innerText);
ok("Pulpit · alarm podejrzanych cen odbiorcy", /Sprawdź ceny sprzedaży \(2\)/.test(body), (body.match(/Sprawdź ceny[^\n]*/) || [""])[0]);
ok("Pulpit · alarm pozycji bez ceny sprzedaży", /bez ceny sprzedaży/.test(body));
// Przyjęcia
await p.locator("aside button:visible", { hasText: "Przyjęcia" }).first().click(); await p.waitForTimeout(1800);
near("Przyjęcia 7 dni · wypłacono", await cardVal("Wypłacono"), E.list7);
near("Przyjęcia 7 dni · zważono", await cardVal("Zważono"), E.list7kg);
await p.locator("button:visible", { hasText: /^Miedź/ }).first().click(); await p.waitForTimeout(1500);
near("Przyjęcia 7 dni + filtr miedź · wypłacono tylko za miedź", await cardVal("Wypłacono · Miedź"), E.list7cu);
near("Przyjęcia 7 dni + filtr miedź · zważono tylko miedź", await cardVal("Zważono · Miedź"), E.list7cuKg);
// Magazyn
await p.locator("aside button:visible", { hasText: "Magazyn" }).first().click(); await p.waitForTimeout(1500);
const magTxt = await p.evaluate(() => document.querySelector(".sk-main").innerText);
const grab = (re) => { const m = magTxt.match(re); return m ? m[1] : "?"; };
near("Magazyn · kupione za (ile zapłaciłeś)", grab(/kupione za ([^\n·]+?)\s*(?:\n|·|$)/), E.magCost);
near("Magazyn · sprzedasz za (potencjalny przychód)", grab(/sprzedasz za ([^\n·]+?)\s*(?:\n|·|$)/), E.magSell);
near("Magazyn · zysk na placu", grab(/Zysk na placu\s*\n\s*([^\n]+)/), E.magProfit);
ok("Magazyn · ostrzeżenie: materiały bez ceny", /bez ceny sprzedaży/.test(magTxt));
// Papiery
await p.locator("aside button:visible", { hasText: "Papiery" }).first().click(); await p.waitForTimeout(1800);
near("Papiery · marża na sprzedanym", await cardVal("Marża zrealizowana"), E.W.marza);
near("Papiery · wydano na skup", await cardVal("Wydano na skup"), E.papTot);
near("Papiery · sprzedaż do huty", await cardVal("Sprzedaż do huty"), E.W.sprzedaz);
await p.getByRole("button", { name: "Podatki" }).first().click(); await p.waitForTimeout(400);
await p.getByRole("button", { name: "PCC-4" }).first().click(); await p.waitForTimeout(800);
const pccTxt = await p.evaluate(() => document.querySelector(".sk-main").innerText);
const pccM = pccTxt.replace(/ /g, " ").match(/(\d[\d\s]*(?:,\d\d)?)\s*zł[^\n]*\n?[^\n]*/g) || [];
ok(`PCC-4 · podatek miesiąca zawiera ${E.pcc} zł (próg 3000 zł: 3000,00 bez, 3000,01 z podatkiem)`, pccTxt.replace(/ |\s/g, "").includes(String(E.pcc).replace(/\B(?=(\d{3})+(?!\d))/g, "") + ",00zł") || pccTxt.replace(/ |\s/g, "").includes(E.pcc + "zł"), pccTxt.slice(0, 400).replace(/\n/g, " | "));
// Historia (bez wymyślonych miesięcy)
await p.getByRole("button", { name: "Finanse" }).first().click(); await p.waitForTimeout(300);
await p.getByRole("button", { name: "Historia" }).first().click(); await p.waitForTimeout(800);
const hTxt = await p.evaluate(() => document.querySelector(".sk-main").innerText);
ok("Historia · brak przykładowych liczb (styczeń–maj)", !/42 000 zł|38 000 zł|51 000 zł|58 000 zł/.test(hTxt.replace(/ /g, " ")));
ok("Historia · poprzedni miesiąc liczony z danych", (hTxt.match(/zysk netto/g) || []).length >= 2, (hTxt.match(/zysk netto/g) || []).length + " miesięcy");
// Przecinek w polach cen (pola liczbowe nie mogą blokować polskiego zapisu)
await p.locator("aside button:visible", { hasText: "Magazyn" }).first().click(); await p.waitForTimeout(800);
await p.getByText(/Odbiorcy i ich ceny/).click(); await p.waitForTimeout(500);
await p.getByRole("dialog").getByText("Huta Dobra").first().click().catch(() => {}); await p.waitForTimeout(400);
{ const inp = p.locator("input[inputmode=decimal]").first(); await inp.fill(""); await inp.pressSequentially("1,25", { delay: 30 }); await p.waitForTimeout(200);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_buyers_v1"))[0].prices);
  ok("Odbiorcy · wpisanie „1,25” działa (pole pokazuje przecinek, zapis 1.25)", (await inp.inputValue()) === "1,25" && Object.values(saved).includes(1.25), `${await inp.inputValue()} ${JSON.stringify(saved)}`); }
ok("zero błędów JS", errs.length === 0, errs.join(" | "));
await browser.close();
console.log(`\n${passed} OK, ${failed} błędów`);
console.log("Oczekiwane:", JSON.stringify({ hero: r2(E.heroProfit), kg: E.kgToday, cash: r2(E.cashToday), p7: r2(E.profit7), W: E.W, mag: [E.magCost, E.magSell, E.magProfit], pcc: E.pcc }));
process.exit(failed ? 1 : 0);
