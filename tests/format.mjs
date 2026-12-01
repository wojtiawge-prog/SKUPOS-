// SkupOS — test „języka pieniędzy” (CLAUDE.md §6): na każdym ekranie każdej roli
//  • złoto (#D4A537 / jasny #9A6B00) tylko na zysku netto: maks. 1 złota liczba na ekran, nigdy na wydatkach/podatkach,
//  • format polski: ceny z przecinkiem („1,20 zł/kg”), bez dat ISO („2026-12-01”) w widocznym tekście.
// Pliki dla urzędów/księgowej (PCC-4, CSV) mają własne formaty — tu sprawdzamy tylko ekrany.
// Uruchom: npm run build && node tests/format.mjs   (REPORT=1 wypisuje pełny spis złota)
import { chromium } from "playwright";
import { crawler } from "./_crawl.mjs";

const ROLES = (process.env.ROLES || "owner,operator,pracownik,kierowca,controller,marketing,accountant").split(",");
const THEMES = (process.env.THEMES || "dark,light").split(",");
let failed = 0, passed = 0;
const ok = (name, cond, info = "") => { if (cond) { passed++; console.log("  ✓", name); } else { failed++; console.log("  ✗", name, info); } };

// co jest na ekranie: złote liczby (z etykietą obok), ceny z kropką, daty ISO
const extra = (p) => p.evaluate(() => {
  const gold = getComputedStyle(document.querySelector(".sk-root") || document.documentElement).getPropertyValue("--gold").trim().toLowerCase();
  if (!gold) return { golds: ["(BRAK TOKENU --gold — test nie widzi złota)"], dots: [], iso: [] };
  const toRgb = (hex) => { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
  const goldRgb = gold.startsWith("#") ? toRgb(gold) : gold;
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && +s.opacity > 0.05; };
  const dlg = [...document.querySelectorAll('[role="dialog"]')].filter(vis).pop();
  const root = dlg || document.body; // otwarty arkusz = oceniamy tylko arkusz, nie stronę pod spodem
  const golds = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const n = walker.currentNode; const txt = n.nodeValue.trim();
    if (!/\d/.test(txt)) continue;
    const el = n.parentElement; if (!el || seen.has(el) || !vis(el)) continue;
    if (getComputedStyle(el).color !== goldRgb) continue;
    seen.add(el);
    // etykieta: najbliższy tekst przodka bez tej liczby (do 3 poziomów w górę)
    let lab = "", a = el.parentElement;
    for (let i = 0; i < 3 && a && !lab; i++, a = a.parentElement) lab = (a.innerText || "").replace(el.innerText, "").replace(/\s+/g, " ").trim().slice(0, 60);
    golds.push((el.innerText || txt).replace(/\s+/g, " ").trim() + "  ⟵ " + lab);
  }
  const text = root.innerText;
  const dots = [...new Set((text.match(/(?<![\d.,\w])\d{1,5}\.\d{1,2}(?![\d.])(\s?(zł|PLN|\/kg|%))?/g) || []))]
    .filter((d) => /zł|PLN|kg|%/.test(d) || (/^\d+\.\d{2}$/.test(d) && !/^[0-3]\d\.[01]\d$/.test(d))); // „01.12” = data dd.mm (OK); „7.6%”, „1.20 zł” = błąd
  const iso = [...new Set((text.replace(/\s+/g, " ").match(/.{0,28}\b20\d\d-\d\d-\d\d\b/g) || []))];
  return { golds, dots, iso };
});

// kontrola wzorców (gdyby ktoś je zepsuł, test przechodziłby zawsze)
{
  const dotRe = /(?<![\d.,\w])\d{1,5}\.\d{1,2}(?![\d.])(\s?(zł|PLN|\/kg|%))?/g;
  const bad = ["1.20 zł", "skup 30.50", "7.6%"], good = ["1,20 zł", "01.12", "v2", "13,3%"];
  const f = (t) => (t.match(dotRe) || []).filter((d) => /zł|PLN|kg|%/.test(d) || (/^\d+\.\d{2}$/.test(d) && !/^[0-3]\d\.[01]\d$/.test(d)));
  ok("kontrola: wzorzec łapie „1.20 zł”, „30.50”, „7.6%” i przepuszcza „1,20 zł”, „01.12”", bad.every((t) => f(t).length) && good.every((t) => !f(t).length));
}
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
console.log("SkupOS — złoto i format polski na ekranach");
for (const theme of THEMES) {
  const { baseSnapshot, crawl } = crawler(browser, { theme });
  const base = await baseSnapshot();
  for (const role of ROLES) {
    const { screens } = await crawl(role, base, extra);
    const keys = Object.keys(screens).filter((k) => !screens[k].ai && screens[k].golds);
    if (process.env.REPORT) for (const k of keys) if (screens[k].golds.length || screens[k].dots.length || screens[k].iso.length) console.log(`    [${theme}/${role}] ${k}\n       złoto: ${JSON.stringify(screens[k].golds)}\n       kropka: ${JSON.stringify(screens[k].dots)}  ISO: ${JSON.stringify(screens[k].iso)}`);
    if (role === "owner") ok(`${theme}/owner: kontrola — test widzi złoto (pulpit: dokładnie 1 złota liczba)`, (screens.start || {}).golds && screens.start.golds.length === 1, JSON.stringify((screens.start || {}).golds));
    const multi = keys.filter((k) => screens[k].golds.length > 1);
    ok(`${theme}/${role}: maks. 1 złota liczba na ekran`, !multi.length, multi.map((k) => `\n      [${k}] ${screens[k].golds.join(" | ")}`).join(""));
    if (role !== "owner" && role !== "accountant") { const g = keys.filter((k) => screens[k].golds.length); ok(`${theme}/${role}: zero złota (nie widzi zysku)`, !g.length, g.map((k) => `\n      [${k}] ${screens[k].golds.join(" | ")}`).join("")); }
    const dots = keys.filter((k) => screens[k].dots.length);
    ok(`${theme}/${role}: ceny z przecinkiem (bez „1.20”)`, !dots.length, dots.map((k) => `\n      [${k}] ${screens[k].dots.slice(0, 6).join(", ")}`).join(""));
    const iso = keys.filter((k) => screens[k].iso.length);
    ok(`${theme}/${role}: daty po polsku (bez „2026-12-01”)`, !iso.length, iso.map((k) => `\n      [${k}] ${screens[k].iso.slice(0, 4).join(", ")}`).join(""));
  }
}
await browser.close();
console.log(`\n${passed} ✓  ${failed} ✗`);
process.exit(failed ? 1 : 0);
