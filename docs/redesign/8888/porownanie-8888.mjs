// Generuje sekcję „8888 — Dzień w skupie” w docs/redesign/porownanie.html z pomiar-przed.json i pomiar-po.json.
// Uruchom: node docs/redesign/8888/porownanie-8888.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const przed = JSON.parse(fs.readFileSync(path.join(dir, "pomiar-przed.json"), "utf8"));
const po = JSON.parse(fs.readFileSync(path.join(dir, "pomiar-po.json"), "utf8"));
const ROLA = { owner: "Właściciel", operator: "Kierownik", pracownik: "Pracownik", kierowca: "Kierowca", controller: "Kontroler", marketing: "Marketing", accountant: "Księgowa" };
const sum = (r, k) => Object.values(r.role).reduce((a, x) => a + x[k], 0);
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0).toString().replace(".", ",");
const rows = Object.keys(po.role).map((k) => {
  const [r, t] = k.split("/"); const a = przed.role[k] || {}, b = po.role[k];
  return `<tr><td>${ROLA[r] || r}</td><td>${t === "light" ? "jasny" : "ciemny"}</td><td>${a.kontrastZly ?? "—"} → <b>${b.kontrastZly}</b></td><td>${a.celowMalych ?? "—"} → <b>${b.celowMalych}</b></td></tr>`;
}).join("");
const tap = (r) => r.przyjecie.map((x) => `${x.rodzaj}: ${x.taps} tapnięć, ~${String(x.czas_s).replace(".", ",")} s`).join(" · ");
const pary = [["01-dzis", "Dziś (właściciel)"], ["02-ceny", "Ceny"], ["04-przyjecia", "Przyjęcia"], ["06-papiery", "Papiery"], ["07-zadania", "Zadania"], ["08-podpowiedzi", "Podpowiedzi"], ["09-doradca", "Doradca AI"], ["10-wywozy", "Wywozy"], ["11-kreator", "Przyjęcie · klient"], ["14-podsumowanie", "Przyjęcie · podsumowanie"], ["15-kierowca", "Kierowca"]];
const img = (n, t) => `<div class="c"><div>jasny motyw (słońce)<span class="t">${t.toUpperCase()}</span></div><img loading="lazy" src="zrzuty/8888_${n}_${t}.jpg" alt="${n} ${t}"></div>`;
const sekcja = `<!-- 8888:start -->
<h1>8888 — „Dzień w skupie”: przegląd terenowy (${po.data})</h1>
<p>Liczone automatycznie (<code>tests/field.mjs</code>), 390 px, każda rola, jasny i ciemny motyw. Kontrast WCAG AA (4,5:1; duży tekst 3:1) mierzony kolorem tekstu na faktycznym tle. Cel dotyku: min. 48 × 48 px (rękawice).</p>
<div style="padding:0 20px 8px;overflow-x:auto"><table style="border-collapse:collapse;font-size:14px;min-width:520px">
<tr style="color:#9CA3AF;text-align:left"><th style="padding:6px 12px 6px 0">Rola</th><th style="padding:6px 12px">Motyw</th><th style="padding:6px 12px">Tekst poniżej AA</th><th style="padding:6px 12px">Cele &lt; 48 px</th></tr>
${rows}
<tr style="border-top:1px solid #2a3530"><td><b>Razem</b></td><td></td><td>${sum(przed, "kontrastZly")} z ${sum(przed, "tekstow")} (${pct(sum(przed, "kontrastZly"), sum(przed, "tekstow"))}%) → <b>${sum(po, "kontrastZly")} (${pct(sum(po, "kontrastZly"), sum(po, "tekstow"))}%)</b></td><td>${sum(przed, "celowMalych")} z ${sum(przed, "celow")} (${pct(sum(przed, "celowMalych"), sum(przed, "celow"))}%) → <b>${sum(po, "celowMalych")} (${pct(sum(po, "celowMalych"), sum(po, "celow"))}%)</b></td></tr>
</table></div>
<p>Przyjęcie od stałego klienta (cel ≤ 10 tapnięć, ≤ 20 s; czas wg modelu KLM): przed — ${tap(przed)}; po — <b>${tap(po)}</b>. Strefa kciuka: „+ Przyjęcie” w dolnych 45% ekranu u każdej roli, która przyjmuje towar.</p>
${pary.map(([n, l]) => `<h2>8888 · ${l}</h2><div class="r">${img(n, "przed")}${img(n, "po")}</div>`).join("\n")}
<!-- 8888:end -->
`;
const f = path.join(dir, "..", "porownanie.html");
let html = fs.readFileSync(f, "utf8").replace(/<!-- 8888:start -->[\s\S]*?<!-- 8888:end -->\n?/, "");
html = html.replace(/(<p>Każdy ekran:[^<]*<\/p>)/, `$1\n${sekcja}`);
fs.writeFileSync(f, html);
console.log("porownanie.html: sekcja 8888 zapisana");
