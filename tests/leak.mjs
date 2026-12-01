// SkupOS — test szczelności (+ szerokość 390 px na każdym odwiedzonym ekranie): role bez uprawnień NIE widzą cen sprzedaży (huta/odbiorca) ani niczego,
// co z nich wynika (marże, zysk, wartość po cenie sprzedaży). CLAUDE.md § 3, zasada nr 1.
//
// Metoda „różnicowa”: te same dane uruchamiamy dwa razy — w wariancie B wszystkie ceny sprzedaży
// (cennik, cenniki odbiorców, ceny na wydaniach) są ×1,37. Jeśli jakikolwiek tekst na ekranie roli
// różni się między A i B, to ten ekran zależy od cen sprzedaży = wyciek. Łapie też kwoty pochodne
// (sumy, procenty), których nie da się wyliczyć ręcznie.
// Uruchom: npm run build && node tests/leak.mjs   (opcjonalnie ROLES=pracownik,operator, SAME=1 = kontrola stabilności)
import { chromium } from "playwright";
import { crawler } from "./_crawl.mjs";

const ROLES = (process.env.ROLES || "operator,pracownik,kierowca,controller,marketing,accountant").split(",");
let failed = 0, passed = 0;
const ok = (name, cond, info = "") => { if (cond) { passed++; console.log("  ✓", name); } else { failed++; console.log("  ✗", name, info); } };

const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const { baseSnapshot, crawl } = crawler(browser);

const scale = (snap, k) => {
  const s = { ...snap };
  const r = (v) => Math.round(v * k * 100) / 100;
  s.sk_mat_v2 = JSON.stringify(JSON.parse(s.sk_mat_v2).map((m) => ({ ...m, sell: r(+m.sell || 0) })));
  s.sk_buyers_v1 = JSON.stringify(JSON.parse(s.sk_buyers_v1).map((b) => ({ ...b, prices: Object.fromEntries(Object.entries(b.prices).map(([id, v]) => [id, r(v)])) })));
  s.sk_disp_v2 = JSON.stringify(JSON.parse(s.sk_disp_v2).map((d) => d.price ? { ...d, price: r(d.price) } : d));
  return s;
};

// Jawne wyjątki: tylko decyzje właściciela zapisane w CLAUDE.md. Pusta lista = pełna szczelność.
const ALLOW = {
  // CLAUDE.md §6b — decyzja właściciela 1.12.2026: księgowa widzi sprzedaż i marżę w Papierach (rozlicza skup)
  accountant: [/^menu › Papiery i podatki/],
};
const allowed = (role, k) => (ALLOW[role] || []).some((re) => re.test(k));
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return "…" + a.slice(Math.max(0, i - 50), i + 40) + "…  ⟷  …" + b.slice(Math.max(0, i - 50), i + 40) + "…"; };
const WORDS = /(?<![a-ząćęłńóśźż])(marż[aęyąo]\S*|zysk\S*|cen[aąy] sprzedaży|sprzedaż do hut)/i;
const AIK = "AI › kontekst wysłany do modelu";
const wideOf = (s) => Object.keys(s).filter((k) => s[k].w > 390).map((k) => `${k} (${s[k].w} px)`);

console.log("SkupOS — szczelność cen sprzedaży (metoda różnicowa)");
const base = await baseSnapshot();
const A = base, B = process.env.SAME ? base : scale(base, 1.37);
for (const role of ROLES) {
  const { screens: a, errs } = await crawl(role, A), { screens: b } = await crawl(role, B);
  const keys = Object.keys(a);
  if (process.env.KEYS) console.log("   ", keys.join(" · "));
  const leaks = keys.filter((k) => a[k].t !== (b[k] || {}).t && !allowed(role, k));
  ok(`${role}: ${keys.length} ekranów, żaden nie zależy od cen sprzedaży`, leaks.length === 0, leaks.map((k) => `\n      [${k}] ${firstDiff(a[k].t, (b[k] || {}).t || "")}`).join(""));
  const words = keys.filter((k) => !allowed(role, k) && !/^AI ›|Doradca/.test(k) && WORDS.test(a[k].t));
  ok(`${role}: brak słów marża / zysk / cena sprzedaży`, words.length === 0, words.map((k) => `\n      [${k}] ${(a[k].t.match(new RegExp(".{0,40}" + WORDS.source + ".{0,40}", "i")) || [""])[0]}`).join(""));
  if (a[AIK]) ok(`${role}: kontekst AI bez marży`, !/marża handlowa/i.test(a[AIK].t), a[AIK].t.slice(0, 200));
  const wide = wideOf(a);
  ok(`${role}: każdy ekran mieści się w 390 px (bez przewijania w bok)`, wide.length === 0, wide.join(", "));
  ok(`${role}: brak błędów JS`, !errs, errs);
}
// kontrola metody: właściciel MUSI widzieć różnicę (inaczej test niczego nie mierzy)
{
  const { screens: a } = await crawl("owner", A), { screens: b } = await crawl("owner", B);
  ok("kontrola: u właściciela różnice są widoczne (test działa)", Object.keys(a).some((k) => a[k].t !== (b[k] || {}).t));
  const wideO = wideOf(a);
  ok("owner: każdy ekran mieści się w 390 px (bez przewijania w bok)", wideO.length === 0, wideO.join(", "));
  ok("kontrola: u właściciela sprawdzanie słów coś znajduje (test działa)", Object.keys(a).some((k) => WORDS.test(a[k].t)));
  ok("kontrola: właściciel dostaje marżę w kontekście AI", /marża handlowa/i.test((a[AIK] || {}).t || ""), (a[AIK] || {}).t);
}
await browser.close();
console.log(`\n${passed} ✓  ${failed} ✗`);
process.exit(failed ? 1 : 0);
