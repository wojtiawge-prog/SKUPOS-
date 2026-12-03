// SkupOS — audyt obliczeń Placu (101): netto = brutto − tara − tara pojemnika (− kolor zdjęty z auta po brutto),
// suma FPO = suma pozycji, PCC per transakcja jak dotąd. Liczy NIEZALEŻNIE i porównuje z funkcjami aplikacji i z zapisanym FPO.
// Uruchom: npm run build && node tests/audit_plac.mjs
import * as esbuild from "esbuild";
import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const URL = "file://" + path.join(root, "index.html");
let failed = 0, passed = 0;
const ok = (name, cond, info = "") => { if (cond) { passed++; console.log("  ✓", name); } else { failed++; console.log("  ✗", name, info); } };
const r1 = (x) => Math.round((x + Number.EPSILON) * 10) / 10;
const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// czyste funkcje z ui/plac.jsx (te same, których używa ekran i kasa)
const b = await esbuild.build({ stdin: { contents: 'export { pozycjeKarty, stanKarty, zdjecieWymagane, ponadLimit, taraHistoryczna, wolnyNumer } from "./ui/plac.jsx";', resolveDir: root, loader: "jsx" }, bundle: true, format: "esm", write: false, platform: "node", jsx: "automatic", loader: { ".js": "jsx" }, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error" });
const P = await import("data:text/javascript;base64," + Buffer.from(b.outputFiles[0].text).toString("base64"));

console.log("Audyt Placu");
// ── karta Stal + Kolor: brutto 4 210,5; dwa kolory na aucie przy brutto (z pojemnikami), jeden zdjęty osobno; tara 1 838 ──
const T = Date.now();
const z = (rodzaj, w, extra = {}) => ({ id: Math.random().toString(36).slice(2), rodzaj, w, ts: T, kto: "u", ...extra });
const W = { id: "w1", no: 7, typ: "oba", status: "otwarta", plate: "GD 1", ts: T, waz: [
  z("brutto", 4210.5, { matId: "fe", n: "Stal", g: "FE", price: 1.15, cennik: 1.15 }),
  z("kolor", 63.4, { matId: "cu", n: "Miedź", g: "CU", price: 27.4, cennik: 27, taraPoj: 18, zBrutto: true, powod: "Stały klient" }),
  z("kolor", 41.2, { matId: "cu", n: "Miedź", g: "CU", price: 27.4, cennik: 27, taraPoj: 18, zBrutto: true, powod: "Stały klient" }),
  z("kolor", 120, { matId: "al", n: "Alu", g: "AL", price: 6, cennik: 6 }), // zważony osobno (nie był na aucie przy brutto)
  z("tara", 1838),
] };
const E_stal = r1(4210.5 - 1838 - (r1(63.4 - 18) + r1(41.2 - 18))); // 4210,5 − 1838 − 68,6 = 2303,9
const poz = P.pozycjeKarty(W);
const stal = poz.find((p) => p.g === "FE"), cu = poz.find((p) => p.g === "CU"), al = poz.find((p) => p.g === "AL");
ok(`stal netto = brutto − tara − kolor zdjęty z auta = ${E_stal} kg`, stal && stal.w === E_stal && stal.zAuta === 68.6, JSON.stringify(stal));
ok("kolor: ten sam metal i cena → jedna pozycja; netto = Σ odczytów − Σ tar pojemników (104,6 − 36 = 68,6 kg)", cu && cu.w === 68.6 && cu.brutto === 104.6 && cu.taraPoj === 36, JSON.stringify(cu));
ok("kolor bez pojemnika: netto = odczyt (120 kg), bez pola tary pojemnika", al && al.w === 120 && al.taraPoj === undefined, JSON.stringify(al));
ok("pozycja niesie cenę z cennika i wagowego z chwili ważenia", cu.cennik === 27 && cu.kto === "u" && cu.powod === "Stały klient");
const masaNetto = r1(poz.reduce((a, p) => a + p.w, 0));
ok(`bilans masy: Σ netto = brutto − tara + kolor zważony osobno − tary pojemników = ${r1(4210.5 - 1838 + 120)} kg`, masaNetto === r1(4210.5 - 1838 + 120), masaNetto);
// bez tary stal nie wchodzi do dokumentu (nie da się zapłacić za brutto)
ok("bez tary: brak pozycji stali (stan „czeka na tarę”)", !P.pozycjeKarty({ ...W, waz: W.waz.filter((q) => q.rodzaj !== "tara") }).some((p) => p.g === "FE") && P.stanKarty({ ...W, waz: W.waz.filter((q) => q.rodzaj !== "tara") }).brak === "czeka na tarę");
// progi: limit ponad cennik (3% → 1,00 × 1,03 = 1,03 wolno, 1,04 nie), zdjęcia
ok("limit 3%: 1,03 przy cenniku 1,00 — bez powodu; 1,04 — powód", !P.ponadLimit(1.03, 1, 3) && P.ponadLimit(1.04, 1, 3));
ok("limit 3% przy 27,00: 27,81 bez powodu, 27,82 z powodem", !P.ponadLimit(27.81, 27, 3) && P.ponadLimit(27.82, 27, 3));
const cfg = { kabina: true, zdjecia: "kolory", zdjeciaKwota: 500 };
ok("zdjęcia (domyślnie): kabina przy brutto i tarze, kolory zawsze", P.zdjecieWymagane(cfg, "brutto") && P.zdjecieWymagane(cfg, "tara") && P.zdjecieWymagane(cfg, "kolor", 1, 1));
ok("zdjęcia „powyżej kwoty”: 499,99 zł bez, 500 zł ze zdjęciem", !P.zdjecieWymagane({ ...cfg, kabina: false, zdjecia: "kwota" }, "kolor", 18.5185, 27) && P.zdjecieWymagane({ ...cfg, kabina: false, zdjecia: "kwota" }, "kolor", 20, 25));
ok("tara historyczna = średnia z ostatnich 5 wizyt tego auta (bez bieżącej)", P.taraHistoryczna([1800, 1820, 1840, 1860, 1880, 9999].map((t, i) => ({ id: "h" + i, plate: "gd 1", ts: T - (i + 1) * 864e5, waz: [{ rodzaj: "tara", w: t }] })).concat([W]), "GD1", "w1").avg === 1840);
ok("numer karty: najniższy wolny w punkcie, wypłacone wracają do puli", P.wolnyNumer([{ no: 1, status: "otwarta", punkt: "a" }, { no: 2, status: "wyplacona", punkt: "a" }, { no: 2, status: "otwarta", punkt: "b" }], "a") === 2);

// ── wypłata w aplikacji: FPO z karty = te same pozycje, suma = Σ zaokrąglonych pozycji, PCC per transakcja ──
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.route(/fonts\.g|supabase\.co|anthropic/, (r) => r.abort());
await p.goto(URL); await p.waitForTimeout(1400);
await p.getByText("Załaduj dane pokazowe").click(); await p.waitForTimeout(1300);
const plate = await p.evaluate((W) => {
  const KL = (plate, nazwisko) => { const tx = JSON.parse(localStorage.getItem("sk_tx_v2")); const wz = tx.find((x) => x.osoba && x.osoba.adres && x.zrodlo && x.pos && x.pos.length);
    tx.unshift({ ...wz, id: "kl_" + nazwisko, no: "FPO/2026/11/9" + nazwisko.length, ts: Date.now() - 5 * 86400000, plate, punkt: "pk_kos", osoba: { ...wz.osoba, imie: "Jan", nazwisko }, kind: "FPO" });
    localStorage.setItem("sk_tx_v2", JSON.stringify(tx)); return plate; };
  const t = { plate: KL("GD 7AUD1", "Audytowy") };
  const mats = JSON.parse(localStorage.getItem("sk_mat_v2")); const id = (g) => mats.find((m) => m.g === g && !m.wariantOd).id;
  const w = JSON.parse(localStorage.getItem("sk_plac_v1")).filter((x) => x.plate !== t.plate);
  w.unshift({ ...W, id: "audyt_w", no: 77, plate: t.plate, punkt: "pk_kos", status: "do_wyplaty", doKasyTs: Date.now(), alerty: [], waz: W.waz.map((q) => (q.matId ? { ...q, matId: id(q.g) } : q)) });
  localStorage.setItem("sk_plac_v1", JSON.stringify(w)); return t.plate;
}, W);
await p.reload(); await p.waitForTimeout(1500);
await p.locator("aside button:visible", { hasText: "Plac" }).first().click(); await p.waitForTimeout(500);
await p.getByRole("button", { name: "Do kasy", exact: true }).click(); await p.waitForTimeout(400);
await p.getByRole("button", { name: new RegExp(`^Wypłać kartę 77,`) }).click(); await p.waitForTimeout(800);
if (!(await p.getByText("jak ostatnio").count()) && await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).count()) await p.getByRole("button", { name: "Własne gospodarstwo domowe" }).click();
await p.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].forEach((x) => { if (!x.checked) x.click(); }));
await p.locator("button").filter({ hasText: /Zapisz przyjęcie/ }).last().click(); await p.waitForTimeout(1600);
const t = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_tx_v2"))[0]);
const Esum = r2(r2(E_stal * 1.15) + r2(68.6 * 27.4) + r2(120 * 6)); // per pozycja, potem suma (jak txTotal)
const sum = r2(t.pos.reduce((a, q) => a + r2(q.w * q.price), 0));
ok(`wypłata osoby fizycznej = FPO`, t.kind === "FPO", t.kind);
ok(`FPO z karty: 3 pozycje, masy jak w ważeniach (${E_stal} / 68,6 / 120 kg)`, t.wizyta === "audyt_w" && t.pos.length === 3 && t.pos.some((q) => q.w === E_stal) && t.pos.some((q) => q.w === 68.6) && t.pos.some((q) => q.w === 120), JSON.stringify(t.pos.map((q) => q.w)));
ok(`suma FPO = Σ zaokrąglonych pozycji = ${Esum} zł`, sum === Esum, sum);
const docTxt = (await p.locator("body").innerText()).replace(/ | /g, " ");
const fmt = (n) => n.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/ /g, " ");
ok(`dokument pokazuje sumę ${fmt(Esum)} zł`, docTxt.includes(fmt(Esum)) || docTxt.includes(fmt(Esum).replace(/ /g, "")), fmt(Esum));
// PCC per transakcja: suma > 3000 zł → 2% od podstawy zaokrąglonej do pełnych złotych, podatek do pełnych złotych
const Epcc = t.kind === "FPO" && Esum > 3000 ? Math.round(Math.round(Esum) * 0.02) : 0;
const pccApp = await p.evaluate(() => (window.__skPcc ? window.__skPcc(JSON.parse(localStorage.getItem("sk_tx_v2"))[0]) : null));
ok(`PCC tej wypłaty liczone per transakcja = ${Epcc} zł`, pccApp === Epcc, String(pccApp));
const W2 = await p.evaluate(() => JSON.parse(localStorage.getItem("sk_plac_v1")).find((x) => x.id === "audyt_w"));
ok("karta zamknięta jedną wypłatą (status „wypłacona”, numer dokumentu)", W2.status === "wyplacona" && W2.txId === t.id);
// tablica dwóch klientów (ojciec/syn): kasa NIE podpina nikogo sama — lista zawężona do tablicy, wybiera kasjer
await p.getByRole("button", { name: "Zamknij" }).first().click().catch(() => {}); await p.keyboard.press("Escape").catch(() => {});
await p.evaluate(() => {
  const tx = JSON.parse(localStorage.getItem("sk_tx_v2")); const wz = tx.find((x) => x.osoba && x.osoba.adres && x.zrodlo);
  ["Ojciec", "Syn"].forEach((n, i) => tx.unshift({ ...wz, id: "dw_" + n, ts: Date.now() - (i + 2) * 86400000, plate: "GD 7DWA1", punkt: "pk_kos", osoba: { ...wz.osoba, imie: "Adam", nazwisko: "Dwojak" + n }, kind: "FPO" }));
  localStorage.setItem("sk_tx_v2", JSON.stringify(tx));
  const w = JSON.parse(localStorage.getItem("sk_plac_v1")); w.unshift({ id: "dw_w", no: 78, kolor: 1, plate: "GD 7DWA1", typ: "kolor", status: "do_wyplaty", punkt: "pk_kos", ts: Date.now() - 600000, doKasyTs: Date.now(), kto: "u_demo_ania", alerty: [], waz: [{ id: "dw_z", rodzaj: "kolor", matId: JSON.parse(localStorage.getItem("sk_mat_v2")).find((m) => m.g === "CU").id, n: "Miedź", g: "CU", w: 10, price: 27, cennik: 27, ts: Date.now(), kto: "u_demo_ania", foto: "demo" }] });
  localStorage.setItem("sk_plac_v1", JSON.stringify(w));
});
await p.reload(); await p.waitForTimeout(1500);
await p.locator("aside button:visible", { hasText: "Plac" }).first().click(); await p.waitForTimeout(400);
await p.getByRole("button", { name: "Do kasy", exact: true }).click(); await p.waitForTimeout(400);
await p.getByRole("button", { name: /^Wypłać kartę 78,/ }).click(); await p.waitForTimeout(800);
const szuk = await p.locator('input[placeholder^="Nazwisko lub tablica"]').inputValue().catch(() => "");
const txt = await p.locator("body").innerText();
ok("tablica dwóch klientów: kasa nie podpina nikogo sama, pokazuje obu do wyboru", szuk === "GD 7DWA1" && /DwojakOjciec/.test(txt) && /DwojakSyn/.test(txt), JSON.stringify({ szuk }));
ok("zero błędów JS", errs.length === 0, errs.join(" | "));
await browser.close();
console.log(`\n${passed} OK, ${failed} błędów`);
process.exit(failed ? 1 : 0);
