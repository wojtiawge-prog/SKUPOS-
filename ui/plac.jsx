// SkupOS — „Plac” (etap 101): każde auto na placu ma JEDNĄ kartę wizyty, każde ważenie trafia do karty, kasa wypłaca kartę raz.
// Ekran wagowego = kafle aut + 3 przyciski („+ Auto”, „Waż”, „Do kasy”). Ważenie: stal (najazdowa: brutto → tara) i kolor (kontener).
// Liczenie (netto, pozycje dokumentu) w czystych funkcjach na górze — sprawdza je audyt.
import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Scale, Banknote, Camera, Check, X, ChevronLeft, Delete, Undo2, AlertTriangle, Truck, Footprints, Clock, Pencil, Trash2, ChevronRight, Box } from "lucide-react";
import { cn, ICON, buzz, MetalDot, EmptyState } from "./kit.jsx";
import { Sheet } from "./sheet.jsx";
import { L } from "./lib.js";

// ── zdjęcia ważeń: w IndexedDB (localStorage ma ~5 MB — 60 zdjęć dziennie by go zapchało); w karcie tylko znacznik „idb” ──
const idb = () => new Promise((res, rej) => { try { const r = indexedDB.open("skupos_foto", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
const fotoWToku = new Map(); // zdjęcie dostępne od razu (synchronizacja z chmurą może zapytać, zanim IndexedDB skończy zapis)
export const fotoZapisz = async (id, dataUrl) => { fotoWToku.set(id, dataUrl); try { const db = await idb(); await new Promise((res) => { const t = db.transaction("f", "readwrite"); t.objectStore("f").put(dataUrl, id); t.oncomplete = res; t.onerror = res; }); } catch (e) { } fotoWToku.delete(id); };
export const fotoCzytaj = async (id) => { if (fotoWToku.has(id)) return fotoWToku.get(id); try { const db = await idb(); return await new Promise((res) => { const q = db.transaction("f").objectStore("f").get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } };

// ── ustawienia placu (właściciel) ──
export const PLAC_DOMYSLNE = { szczelne: true, zdjecia: "kolory", zdjeciaKwota: 500, kabina: true, limitPct: 3, taraOdch: 50, alertMin: 40, tary: [] };
export const placCfg = (settings) => ({ ...PLAC_DOMYSLNE, ...((settings && settings.plac) || {}) });

// ── stały kolor karty (numer → kolor tła). Ciemny tekst na jasnym kolorze = kontrast > 7:1 w obu motywach ──
export const KOLORY_KART = ["#60A5FA", "#F472B6", "#34D399", "#FBBF24", "#A78BFA", "#FB923C", "#22D3EE", "#A3E635"];
const NA_KOLORZE = "#0A0F0D";
export const kolorKarty = (no) => KOLORY_KART[((+no || 1) - 1) % KOLORY_KART.length];

// ── czyste funkcje (audyt) ──
const r1 = (n) => Math.round(((+n || 0) + Number.EPSILON) * 10) / 10;
export const NA_PLACU = (w) => w && (w.status === "otwarta" || w.status === "do_wyplaty");
export const normTab = (s) => String(s || "").replace(/\s/g, "").toUpperCase();
/** najniższy wolny numer 1–99 wśród aut na placu w danym punkcie */
export function wolnyNumer(wizyty, punkt) {
  const zajete = new Set((wizyty || []).filter((w) => NA_PLACU(w) && (w.punkt || null) === (punkt || null)).map((w) => w.no));
  for (let n = 1; n <= 99; n++) if (!zajete.has(n)) return n;
  return null;
}
/** stan karty: co zważono, czego brakuje */
export function stanKarty(w) {
  const waz = (w && w.waz) || [];
  const brutto = waz.find((z) => z.rodzaj === "brutto") || null;
  const tara = waz.find((z) => z.rodzaj === "tara") || null;
  const kolory = waz.filter((z) => z.rodzaj === "kolor");
  const stal = w.typ === "stal" || w.typ === "oba", kol = w.typ === "kolor" || w.typ === "oba";
  let brak = "";
  if (stal && !brutto) brak = "czeka na brutto";
  else if (stal && !tara) brak = "czeka na tarę";
  else if (kol && !kolory.length) brak = "czeka na kolor";
  const gotowa = (!stal || (brutto && tara)) && (!kol || kolory.length > 0);
  return { brutto, tara, kolory, stal, kol, brak, gotowa };
}
/** pozycje dokumentu z ważeń karty. Stal: netto = brutto − tara − kolor zdjęty z auta po brutto. Kolor: netto = odczyt − tara pojemnika. */
export function pozycjeKarty(w, mById = {}) {
  const s = stanKarty(w); const out = [];
  if (s.brutto && s.tara) {
    const zAuta = r1(s.kolory.filter((z) => z.zBrutto).reduce((a, z) => a + r1(z.w - (+z.taraPoj || 0)), 0));
    const netto = r1(s.brutto.w - s.tara.w - zAuta);
    const m = mById[s.brutto.matId] || {};
    out.push({ matId: s.brutto.matId, n: s.brutto.n || m.n, g: s.brutto.g || m.g || "FE", w: netto, price: +s.brutto.price, ...(s.brutto.cennik != null ? { cennik: +s.brutto.cennik } : {}), ...(s.brutto.kto ? { kto: s.brutto.kto } : {}), brutto: r1(s.brutto.w), tara: r1(s.tara.w), ...(zAuta > 0 ? { zAuta } : {}), ...(s.brutto.powod ? { powod: s.brutto.powod } : {}) });
  }
  const grp = new Map();
  s.kolory.forEach((z) => {
    const k = z.matId + "|" + (+z.price).toFixed(2);
    const g = grp.get(k) || { matId: z.matId, n: z.n, g: z.g, price: +z.price, ...(z.cennik != null ? { cennik: +z.cennik } : {}), ...(z.kto ? { kto: z.kto } : {}), w: 0, brutto: 0, taraPoj: 0, ...(z.powod ? { powod: z.powod } : {}) };
    g.brutto = r1(g.brutto + (+z.w)); g.taraPoj = r1(g.taraPoj + (+z.taraPoj || 0)); g.w = r1(g.brutto - g.taraPoj);
    grp.set(k, g);
  });
  grp.forEach((g) => out.push(g.taraPoj > 0 ? g : (({ taraPoj, ...r }) => r)(g)));
  return out;
}
/** tara historyczna auta (średnia z ostatnich 5 wizyt), bez bieżącej karty */
export function taraHistoryczna(wizyty, tablica, bezId) {
  const t = normTab(tablica); if (!t) return null;
  const tary = (wizyty || []).filter((w) => w.id !== bezId && normTab(w.plate) === t).map((w) => ({ ts: w.ts, z: ((w.waz || []).find((z) => z.rodzaj === "tara")) })).filter((x) => x.z).sort((a, b) => b.ts - a.ts).slice(0, 5);
  if (!tary.length) return null;
  return { avg: Math.round(tary.reduce((a, x) => a + (+x.z.w), 0) / tary.length), n: tary.length };
}
/** czy przy tym ważeniu zdjęcie jest obowiązkowe (te same reguły co w bazie, migracja 0010) */
export function zdjecieWymagane(cfg, rodzaj, netto, cena) {
  if (cfg.kabina && (rodzaj === "brutto" || rodzaj === "tara")) return true;
  if (cfg.zdjecia === "zawsze") return true;
  if (cfg.zdjecia === "kolory" && rodzaj === "kolor") return true;
  if (cfg.zdjecia === "kwota" && rodzaj === "kolor" && (+netto || 0) * (+cena || 0) >= (+cfg.zdjeciaKwota || 0)) return true;
  return false;
}
export const ponadLimit = (cena, cennik, pct) => +cennik > 0 && +cena > Math.round(+cennik * (1 + (+pct || 0) / 100) * 100) / 100;

// ── małe pomocniki widoku ──
const plN = (n) => new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 }).format(n || 0);
const kgT = (n) => `${plN(n)} kg`;
const zl2 = (n) => `${(+n || 0).toFixed(2).replace(".", ",")} zł/kg`;
const minNaPlacu = (w) => Math.max(0, Math.round((Date.now() - w.ts) / 60000));
const czas = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
const RODZAJ = { brutto: "Brutto", tara: "Tara", kolor: "Kolor" };
const POWODY_CENY = ["Stały klient", "Lepsza jakość", "Duża ilość", "Ustalone z szefem"];
const Numer = ({ no, size = 44, className }) => (
  <div className={cn("grid place-items-center rounded-ctl font-semibold tnum shrink-0", className)} style={{ background: kolorKarty(no), color: NA_KOLORZE, width: size, height: size, fontSize: Math.round(size * 0.48) }}>{no}</div>
);
const Dot = ({ on, kolor, label }) => (
  <span className="inline-flex items-center gap-1 text-[12.5px]" style={{ color: "var(--muted)" }}>
    <span className="inline-block rounded-full" style={{ width: 9, height: 9, background: on ? (kolor ? "#B87333" : "#5B6770") : "transparent", boxShadow: `inset 0 0 0 1.5px ${kolor ? "#B87333" : "#8A949B"}` }} />{label}
  </span>
);

// ════════════════════════ EKRAN „PLAC” ════════════════════════
export function PlacView({ wizyty, cfg, onNowe, onWaz, onKarta, onKasa, punktNazwa }) {
  const naPlacu = (wizyty || []).filter(NA_PLACU).sort((a, b) => a.ts - b.ts);
  const doKasy = naPlacu.filter((w) => w.status === "do_wyplaty");
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  return (
    <div className="sk-plac px-4 pt-4 pb-28 lg:pb-10 max-w-[1100px] mx-auto">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-[13px] font-medium" style={{ color: "var(--muted)" }}>Na placu</div>
          <div className="text-[40px] leading-none font-semibold tnum mt-1" style={{ color: "var(--text)" }}>{naPlacu.length} {naPlacu.length === 1 ? "auto" : naPlacu.length > 1 && naPlacu.length < 5 ? "auta" : "aut"}</div>
        </div>
        {doKasy.length > 0 && <div className="text-[14px] font-semibold tnum pb-1" style={{ color: "var(--text)" }}>{doKasy.length} w kasie</div>}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-4">
        <button onClick={() => { buzz(8); onNowe(); }} aria-label="Nowe auto" className="press h-16 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] flex flex-col items-center justify-center gap-0.5 shadow-glowGreen"><Plus size={22} strokeWidth={2.2} />Auto</button>
        <button onClick={() => { buzz(8); onWaz(null); }} disabled={!naPlacu.length} aria-label="Waż" className="press h-16 rounded-card border-0 cursor-pointer font-semibold text-[16px] flex flex-col items-center justify-center gap-0.5 disabled:opacity-40" style={{ background: "var(--surface2)", color: "var(--text)" }}><Scale {...ICON} size={22} />Waż</button>
        <button onClick={() => { buzz(8); onKasa(); }} aria-label="Do kasy" className="press relative h-16 rounded-card border-0 cursor-pointer font-semibold text-[16px] flex flex-col items-center justify-center gap-0.5" style={{ background: "var(--surface2)", color: "var(--text)" }}>
          <Banknote {...ICON} size={22} />Do kasy
          {doKasy.length > 0 && <span className="absolute top-1.5 right-2 min-w-[22px] h-[22px] px-1.5 rounded-full grid place-items-center text-[12px] font-bold tnum" style={{ background: "var(--copper)", color: "var(--onAccent)" }}>{doKasy.length}</span>}
        </button>
      </div>
      {!naPlacu.length ? (
        <div className="mt-6 rounded-card" style={{ background: "var(--surface)" }}><EmptyState icon={Truck} title="Plac pusty" sub="Przyjechało auto? Załóż kartę — dostanie numer." action="Nowe auto" onAction={onNowe} /></div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4">
          <AnimatePresence initial={false}>
            {naPlacu.map((w) => <Kafel key={w.id} w={w} alertMin={cfg.alertMin} punkt={punktNazwa ? punktNazwa(w.punkt) : ""} onClick={() => onKarta(w)} />)}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
function Kafel({ w, alertMin, punkt, onClick }) {
  const s = stanKarty(w); const m = minNaPlacu(w); const dlugo = m >= (+alertMin || 40);
  const ile = s.kolory.length;
  const status = w.status === "do_wyplaty" ? "w kasie" : s.brak || "zważone";
  return (
    <motion.button layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.2 }} onClick={onClick}
      aria-label={`Karta ${w.no}${w.plate ? ", " + w.plate : ", bez auta"}${punkt ? ", " + punkt : ""}`} className="press relative text-left rounded-card p-3 border-0 cursor-pointer overflow-hidden flex flex-col gap-2 min-h-[118px]"
      style={{ background: "var(--surface)", boxShadow: `inset 4px 0 0 ${kolorKarty(w.no)}${w.status === "do_wyplaty" ? ", 0 0 0 1.5px var(--copper)" : ""}` }}>
      <div className="flex items-center gap-2.5 pl-1">
        <Numer no={w.no} />
        <div className="min-w-0">
          <div className="text-[16px] font-semibold tracking-wide truncate" style={{ color: "var(--text)" }}>{w.plate || "bez auta"}</div>
          <div className="flex gap-2 mt-0.5">{s.stal && <Dot on={!!(s.brutto && s.tara)} label="stal" />}{s.kol && <Dot on={ile > 0} kolor label={ile > 1 ? `kolor ×${ile}` : "kolor"} />}</div>
        </div>
      </div>
      {punkt && <div className="pl-1 text-[12px] font-semibold truncate" style={{ color: "var(--muted)" }}>{punkt}</div>}
      <div className="pl-1 mt-auto flex items-end justify-between gap-1.5">
        <span className="text-[14px] font-semibold leading-tight" style={{ color: w.status === "do_wyplaty" ? "var(--copper)" : s.brak ? "var(--text)" : "var(--muted)" }}>{status}</span>
        <span className="inline-flex items-center gap-1 text-[12.5px] tnum shrink-0" style={{ color: dlugo ? "var(--amber)" : "var(--muted)" }}><Clock size={13} />{czas(m)}</span>
      </div>
    </motion.button>
  );
}

// ════════════════════════ „+ AUTO” — nowa karta (~5 s) ════════════════════════
export function NoweAutoSheet({ open, onClose, tx, wizyty, onCreate, punkty }) {
  const [tab, setTab] = useState("");
  const [pk, setPk] = useState(null); // właściciel w widoku „Wszystkie punkty”: na którym placu stoi auto (numer karty liczy się w punkcie)
  const [bez, setBez] = useState(false);
  const [done, setDone] = useState(null);
  useEffect(() => { if (open) { setTab(""); setBez(false); setDone(null); setPk(punkty && punkty.length === 1 ? punkty[0].id : null); } }, [open]);
  const brakPunktu = !!(punkty && punkty.length > 1 && !pk);
  const t = normTab(tab);
  const stali = useMemo(() => {
    if (t.length < 3) return [];
    const m = new Map();
    [...(tx || []), ...(wizyty || [])].forEach((x) => { const p = normTab(x.plate); if (!p || !p.includes(t)) return; const name = x.osoba ? `${x.osoba.imie || ""} ${x.osoba.nazwisko || ""}`.trim() : x.firma ? x.firma.nazwa : ""; const o = m.get(p) || { plate: x.plate.toUpperCase(), name: "", n: 0 }; o.n++; if (name && !o.name) o.name = name; m.set(p, o); });
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 4);
  }, [t, tx, wizyty]);
  const naPlacu = (wizyty || []).find((w) => NA_PLACU(w) && t && normTab(w.plate) === t);
  const create = (typ) => { const w = onCreate({ plate: bez ? "" : tab.trim().toUpperCase(), typ, ...(pk ? { punkt: pk } : {}) }); if (w) { setDone(w); buzz([16, 40, 16]); } };
  return (
    <Sheet open={open} onClose={onClose} title={done ? "Karta założona" : "Nowe auto"}>
      {done ? (
        <div className="flex flex-col items-center text-center gap-3 pt-2">
          <div className="w-full rounded-card grid place-items-center py-6" style={{ background: kolorKarty(done.no) }}>
            <div className="text-[13px] font-semibold" style={{ color: NA_KOLORZE }}>Daj kierowcy kartkę nr</div>
            <div className="font-semibold tnum leading-none mt-1" style={{ color: NA_KOLORZE, fontSize: 112 }}>{done.no}</div>
            <div className="text-[22px] font-semibold tracking-wider mt-1" style={{ color: NA_KOLORZE }}>{done.plate || "bez auta"}</div>
          </div>
          <button onClick={onClose} className="press w-full h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px]">Gotowe</button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {!bez && (
            <>
              <input autoFocus value={tab} onChange={(e) => setTab(e.target.value.toUpperCase())} placeholder="Tablica, np. GKS 12345" aria-label="Tablica rejestracyjna" autoCapitalize="characters"
                className="w-full h-16 rounded-ctl border-0 px-4 text-[24px] font-semibold tracking-wider outline-none box-border" style={{ background: "var(--surface)", color: "var(--text)", fontFamily: "inherit" }} />
              {stali.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {stali.map((s) => (
                    <button key={s.plate} onClick={() => setTab(s.plate)} className="press min-h-[52px] rounded-ctl px-3.5 flex items-center justify-between gap-2 border-0 cursor-pointer text-left" style={{ background: normTab(s.plate) === t ? "rgba(16,185,129,.14)" : "var(--surface)" }}>
                      <span className="text-[16px] font-semibold tracking-wide" style={{ color: "var(--text)" }}>{s.plate}</span>
                      <span className="text-[13px] truncate" style={{ color: "var(--muted)" }}>{s.name ? s.name + " · " : ""}{s.n} wiz.</span>
                    </button>
                  ))}
                </div>
              )}
              {naPlacu && <div className="text-[14px] font-semibold px-1" style={{ color: "var(--amber)" }}>To auto już jest na placu — karta nr {naPlacu.no}.</div>}
            </>
          )}
          <button onClick={() => setBez(!bez)} className="press h-12 rounded-ctl border-0 cursor-pointer inline-flex items-center justify-center gap-2 text-[15px] font-semibold" style={{ background: bez ? "rgba(16,185,129,.14)" : "transparent", color: "var(--text)", boxShadow: "inset 0 0 0 1px var(--line2)" }}>
            <Footprints {...ICON} size={18} />{bez ? "Bez auta (pieszy / wózek) ✓" : "Bez auta (pieszy / wózek)"}
          </button>
          {punkty && punkty.length > 1 && (
            <>
              <div className="text-[13px] font-medium px-1 mt-1" style={{ color: "var(--muted)" }}>Który plac?</div>
              <div className="flex flex-wrap gap-2">{punkty.map((x) => <button key={x.id} onClick={() => setPk(x.id)} aria-pressed={pk === x.id} className="press h-12 px-3.5 rounded-full border-0 cursor-pointer text-[14px] font-semibold" style={{ background: pk === x.id ? "var(--copper)" : "var(--surface2)", color: pk === x.id ? "var(--onAccent)" : "var(--text)" }}>{x.nazwa}</button>)}</div>
            </>
          )}
          <div className="text-[13px] font-medium px-1 mt-1" style={{ color: "var(--muted)" }}>Co przywiózł?</div>
          <div className="grid grid-cols-3 gap-2">
            {[["stal", "Stal"], ["kolor", "Kolor"], ["oba", "Stal + Kolor"]].map(([k, l]) => (
              <button key={k} disabled={(!bez && t.length < 2) || !!naPlacu || brakPunktu} onClick={() => create(k)} className="press h-16 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[15px] disabled:opacity-40 leading-tight px-1">{l}</button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}

// ════════════════════════ WYBÓR KARTY DO WAŻENIA ════════════════════════
export function WybierzKarteSheet({ open, onClose, wizyty, onPick, punktNazwa }) {
  const lista = (wizyty || []).filter(NA_PLACU).sort((a, b) => a.no - b.no);
  return (
    <Sheet open={open} onClose={onClose} title="Które auto ważysz?">
      <div className="text-[14px] mb-3" style={{ color: "var(--muted)" }}>Numer z kartki kierowcy. Bez karty nie zważysz.</div>
      <div className="grid grid-cols-3 gap-2">
        {lista.map((w) => (
          <button key={w.id} onClick={() => onPick(w)} aria-label={`Waż kartę ${w.no}, ${w.plate || "bez auta"}`} className="press rounded-card border-0 cursor-pointer flex flex-col items-center justify-center py-3 gap-1" style={{ background: kolorKarty(w.no) }}>
            <span className="text-[34px] font-semibold tnum leading-none" style={{ color: NA_KOLORZE }}>{w.no}</span>
            <span className="text-[12.5px] font-semibold truncate max-w-full px-1" style={{ color: NA_KOLORZE }}>{w.plate || "bez auta"}</span>
            {punktNazwa && <span className="text-[11.5px] font-semibold truncate max-w-full px-1" style={{ color: NA_KOLORZE }}>{punktNazwa(w.punkt)}</span>}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

// ════════════════════════ KARTA AUTA (szczegóły) ════════════════════════
export function KartaSheet({ w, onClose, mById, me, canKorekta, onWaz, onDoKasy, onCofnij, onKorekta, onAnuluj, onKasa, ludzie }) {
  const [kor, setKor] = useState(null); // { z, masa, powod }
  const [anul, setAnul] = useState(null);
  const [, tick] = useState(0);
  useEffect(() => { if (!w) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [w]);
  if (!w) return <Sheet open={false} onClose={onClose} />;
  const s = stanKarty(w); const poz = pozycjeKarty(w, mById);
  const suma = poz.reduce((a, p) => a + (L.r2 ? L.r2(p.w * p.price) : p.w * p.price), 0);
  const zamknieta = !NA_PLACU(w);
  const kto = (id) => (ludzie && ludzie[id] && ludzie[id].imie) || "";
  return (
    <Sheet open={!!w} onClose={onClose} title={`Karta ${w.no}`}>
      <div className="rounded-card flex items-center gap-3 p-3" style={{ background: kolorKarty(w.no) }}>
        <div className="text-[44px] font-semibold tnum leading-none" style={{ color: NA_KOLORZE }}>{w.no}</div>
        <div className="min-w-0"><div className="text-[20px] font-semibold tracking-wider truncate" style={{ color: NA_KOLORZE }}>{w.plate || "bez auta"}</div>
          <div className="text-[13px] font-semibold" style={{ color: NA_KOLORZE }}>{{ stal: "Stal", kolor: "Kolor", oba: "Stal + Kolor" }[w.typ]} · {czas(minNaPlacu(w))} na placu</div></div>
      </div>
      {(w.alerty || []).length > 0 && (
        <div className="mt-3 flex flex-col gap-1.5">
          {w.alerty.map((a, i) => <div key={i} className="flex gap-2 items-start rounded-ctl px-3 py-2.5 text-[14px] font-medium" style={{ background: "rgba(245,158,11,.12)", color: "var(--text)" }}><AlertTriangle size={16} className="shrink-0 mt-0.5" style={{ color: "var(--amber)" }} />{a.txt}</div>)}
        </div>
      )}
      <div className="mt-4 flex flex-col gap-2">
        {(w.waz || []).map((z) => {
          const wiek = Date.now() - z.ts; const cofnij = !zamknieta && z.kto === me && wiek <= 30000;
          return (
            <div key={z.id} className="rounded-card flex items-center gap-3 pl-3.5 pr-1.5 py-2" style={{ background: "var(--surface)" }}>
              {z.rodzaj === "kolor" ? <MetalDot g={z.g} /> : <Truck {...ICON} size={18} style={{ color: "var(--muted)" }} />}
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold truncate" style={{ color: "var(--text)" }}>{RODZAJ[z.rodzaj]}{z.rodzaj !== "tara" && z.n ? ` · ${z.n}` : ""}</div>
                <div className="text-[13px] tnum" style={{ color: "var(--muted)" }}>{kgT(z.w)}{+z.taraPoj > 0 ? ` − ${z.poj || "pojemnik"} ${kgT(z.taraPoj)}` : ""}{z.rodzaj !== "tara" && z.price != null ? ` · ${zl2(z.price)}` : ""}{kto(z.kto) ? ` · ${kto(z.kto)}` : ""}{(z.korekty || []).length ? " · korekta" : ""}</div>
              </div>
              {cofnij && <button onClick={() => onCofnij(w, z)} className="press h-12 px-3 rounded-ctl border-0 cursor-pointer inline-flex items-center gap-1.5 text-[14px] font-semibold tnum" style={{ background: "var(--surface2)", color: "var(--text)" }}><Undo2 size={16} />Cofnij {Math.max(0, Math.ceil((30000 - wiek) / 1000))} s</button>}
              {!cofnij && canKorekta && !zamknieta && <button onClick={() => setKor({ z, masa: String(z.w).replace(".", ","), powod: "" })} aria-label={`Korekta: ${RODZAJ[z.rodzaj]}`} className="press h-12 w-12 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer" style={{ color: "var(--muted)" }}><Pencil size={17} /></button>}
            </div>
          );
        })}
        {!(w.waz || []).length && <div className="text-[14px] py-2 px-1" style={{ color: "var(--muted)" }}>Jeszcze nic nie zważono.</div>}
      </div>
      {poz.length > 0 && (
        <div className="mt-3 rounded-card p-3.5" style={{ background: "var(--surface)" }}>
          {poz.map((p, i) => (
            <div key={i} className="flex justify-between gap-2 text-[14px] py-0.5" style={{ color: "var(--text)" }}>
              <span className="min-w-0 truncate">{p.n}{p.brutto != null && p.tara != null ? <span style={{ color: "var(--muted)" }}> · {plN(p.brutto)} − {plN(p.tara)}{p.zAuta ? ` − ${plN(p.zAuta)}` : ""}</span> : null}</span>
              <span className="tnum font-semibold shrink-0">{kgT(p.w)}</span>
            </div>
          ))}
          <div className="flex justify-between gap-2 mt-2 pt-2 text-[15px] font-semibold" style={{ color: "var(--text)", borderTop: "1px solid var(--line)" }}><span>Do wypłaty</span><span className="tnum">{L.pln ? L.pln(suma) : suma}</span></div>
        </div>
      )}
      {!zamknieta && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {s.stal && !s.brutto && <button onClick={() => onWaz(w, "brutto")} className="press h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] col-span-2">Waż brutto (najazdowa)</button>}
          {s.stal && s.brutto && !s.tara && <button onClick={() => onWaz(w, "tara")} className="press h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] col-span-2">Waż tarę (po rozładunku)</button>}
          {s.kol && <button onClick={() => onWaz(w, "kolor")} className={cn("press h-14 rounded-card border-0 cursor-pointer font-semibold text-[16px]", s.stal && s.brutto && s.tara ? "col-span-2 bg-primary text-onprimary" : "col-span-2")} style={s.stal && s.brutto && s.tara ? undefined : { background: "var(--surface2)", color: "var(--text)" }}>{s.kolory.length ? "Waż kolejny kolor" : "Waż kolor (kontener)"}</button>}
          {w.status === "otwarta" && (w.waz || []).length > 0 && poz.length > 0 && <button onClick={() => onDoKasy(w)} className="press h-14 rounded-card border-0 cursor-pointer font-semibold text-[16px] col-span-2" style={{ background: "var(--surface2)", color: "var(--text)" }}>Do kasy</button>}
          {w.status === "do_wyplaty" && onKasa && <button onClick={() => onKasa(w)} className="press h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] col-span-2">Wypłać</button>}
          {canKorekta && <button onClick={() => setAnul({ powod: "" })} className="press h-12 rounded-ctl border-0 bg-transparent cursor-pointer text-[14px] font-semibold col-span-2" style={{ color: "var(--red)" }}>Anuluj kartę</button>}
        </div>
      )}
      {zamknieta && <div className="mt-4 text-[14px] font-semibold" style={{ color: "var(--muted)" }}>{w.status === "wyplacona" ? `Wypłacona${w.txNo ? " · " + w.txNo : ""}` : "Anulowana"}</div>}
      <AnimatePresence>{kor && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-card p-3.5 flex flex-col gap-2.5" style={{ background: "var(--surface)", boxShadow: "inset 0 0 0 1.5px var(--line2)" }}>
          <div className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>Korekta: {RODZAJ[kor.z.rodzaj]} ({kgT(kor.z.w)})</div>
          <input value={kor.masa} onChange={(e) => setKor({ ...kor, masa: e.target.value.replace(/[^\d,.]/g, "") })} inputMode="decimal" aria-label="Poprawna masa" className="h-14 rounded-ctl border-0 px-4 text-[20px] font-semibold tnum outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} />
          <input value={kor.powod} onChange={(e) => setKor({ ...kor, powod: e.target.value })} placeholder="Powód (obowiązkowy)" aria-label="Powód korekty" className="h-12 rounded-ctl border-0 px-4 text-[15px] outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} />
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setKor(null)} className="press h-12 rounded-ctl border-0 cursor-pointer font-semibold" style={{ background: "var(--surface2)", color: "var(--text)" }}>Wróć</button>
            <button disabled={!kor.powod.trim() || !(parseFloat(kor.masa.replace(",", ".")) > 0)} onClick={() => { onKorekta(w, kor.z, parseFloat(kor.masa.replace(",", ".")), kor.powod.trim()); setKor(null); }} className="press h-12 rounded-ctl bg-primary text-onprimary border-0 cursor-pointer font-semibold disabled:opacity-40">Zapisz korektę</button>
          </div>
        </motion.div>
      )}</AnimatePresence>
      <AnimatePresence>{anul && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-card p-3.5 flex flex-col gap-2.5" style={{ background: "var(--surface)" }}>
          <input value={anul.powod} onChange={(e) => setAnul({ powod: e.target.value })} placeholder="Powód anulowania (obowiązkowy)" aria-label="Powód anulowania" className="h-12 rounded-ctl border-0 px-4 text-[15px] outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} />
          <button disabled={!anul.powod.trim()} onClick={() => { onAnuluj(w, anul.powod.trim()); setAnul(null); }} className="press h-12 rounded-ctl border-0 cursor-pointer font-semibold disabled:opacity-40" style={{ background: "var(--surface2)", color: "var(--red)" }}>Anuluj kartę {w.no}</button>
        </motion.div>
      )}</AnimatePresence>
    </Sheet>
  );
}

// ════════════════════════ KOLEJKA KASY ════════════════════════
export function KasaSheet({ open, onClose, wizyty, mById, onPick }) {
  const lista = (wizyty || []).filter((w) => w.status === "do_wyplaty").sort((a, b) => (a.doKasyTs || a.ts) - (b.doKasyTs || b.ts));
  const naPlacu = (wizyty || []).filter((w) => w.status === "otwarta").length;
  return (
    <Sheet open={open} onClose={onClose} title="Kasa — do wypłaty">
      {!lista.length ? <div className="text-[15px] py-6 text-center" style={{ color: "var(--muted)" }}>Nikt nie czeka na wypłatę.{naPlacu ? ` Na placu: ${naPlacu}.` : ""}</div> : (
        <div className="flex flex-col gap-2">
          {lista.map((w) => { const poz = pozycjeKarty(w, mById); const suma = poz.reduce((a, p) => a + L.r2(p.w * p.price), 0); const masa = poz.reduce((a, p) => a + p.w, 0);
            return (
              <button key={w.id} onClick={() => onPick(w)} aria-label={`Wypłać kartę ${w.no}, ${w.plate || "bez auta"}`} className="press w-full rounded-card flex items-center gap-3 p-3 border-0 cursor-pointer text-left" style={{ background: "var(--surface)" }}>
                <Numer no={w.no} size={52} />
                <div className="flex-1 min-w-0"><div className="text-[16px] font-semibold tracking-wide truncate" style={{ color: "var(--text)" }}>{w.plate || "bez auta"}</div><div className="text-[13px] tnum" style={{ color: "var(--muted)" }}>{kgT(masa)} · {poz.length} poz.</div></div>
                <div className="text-[17px] font-semibold tnum" style={{ color: "var(--text)" }}>{L.pln(suma)}</div>
                <ChevronRight size={20} style={{ color: "var(--muted)" }} />
              </button>
            ); })}
        </div>
      )}
    </Sheet>
  );
}

// ════════════════════════ WAŻENIE (pełny ekran) ════════════════════════
export function WazenieOverlay({ w, rodzaj: rodzaj0, materials, tx, wizyty, cfg, onSave, onClose }) {
  const s = stanKarty(w);
  const rodzaj = rodzaj0 || (s.stal && !s.brutto ? "brutto" : s.stal && !s.tara && !s.kol ? "tara" : s.kol ? "kolor" : "tara");
  const lastSteel = useMemo(() => { // stal: jak ostatnio u tego auta, inaczej najczęstsza stal
    const t = normTab(w.plate);
    const prev = t && (wizyty || []).filter((x) => x.id !== w.id && normTab(x.plate) === t).sort((a, b) => b.ts - a.ts).map((x) => (x.waz || []).find((z) => z.rodzaj === "brutto")).find(Boolean);
    if (prev && materials.some((m) => m.id === prev.matId)) return prev.matId;
    const cnt = {}; (tx || []).forEach((x) => (x.pos || []).forEach((p) => { if (p.g === "FE") cnt[p.matId] = (cnt[p.matId] || 0) + 1; }));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    return (top && top[0]) || ((materials.find((m) => m.g === "FE") || {}).id);
  }, [w, wizyty, tx, materials]);
  const kolorTop = useMemo(() => { // 8 najczęstszych metali kolorowych dużymi kaflami
    const since = Date.now() - 60 * 86400000, cnt = {};
    (tx || []).forEach((x) => { if (x.ts >= since) (x.pos || []).forEach((p) => { if (p.g !== "FE") cnt[p.matId] = (cnt[p.matId] || 0) + 1; }); });
    return materials.filter((m) => m.g !== "FE").sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0));
  }, [tx, materials]);
  const [mat, setMat] = useState(rodzaj === "brutto" ? lastSteel : null);
  const [wiecej, setWiecej] = useState(false);
  const [masa, setMasa] = useState("");
  const [poj, setPoj] = useState(null);
  const [cena, setCena] = useState(null);
  const [cenaEdit, setCenaEdit] = useState(false);
  const [powod, setPowod] = useState("");
  const [foto, setFoto] = useState(null);
  const [zBrutto, setZBrutto] = useState(!!(s.brutto && !s.tara));
  const [pyt, setPyt] = useState(false);
  const [err, setErr] = useState("");
  const m = materials.find((x) => x.id === mat);
  const cennik = m ? +m.buy : 0;
  const cenaN = cena != null ? cena : cennik;
  const wN = parseFloat(String(masa).replace(",", ".")) || 0;
  const taraP = poj ? +poj.tara : 0;
  const netto = rodzaj === "kolor" ? r1(wN - taraP) : wN;
  const ponad = rodzaj !== "tara" && ponadLimit(cenaN, cennik, cfg.limitPct);
  const fotoMusi = zdjecieWymagane(cfg, rodzaj, netto, cenaN);
  const hist = rodzaj === "tara" ? taraHistoryczna(wizyty, w.plate, w.id) : null;
  const odch = hist && wN > 0 ? Math.round(wN - hist.avg) : 0;
  const potrzebaMetalu = rodzaj !== "tara" && !m;
  const key = (k) => { buzz(4); const v = String(masa); if (k === "del") return setMasa(v.slice(0, -1)); if (k === ",") return setMasa(v.includes(",") ? v : (v || "0") + ","); const dec = v.split(",")[1]; if (dec != null && dec.length >= 1) return; if (v.replace(",", "").length >= 6) return; setMasa(v === "0" ? k : v + k); };
  const sprawdz = () => {
    if (potrzebaMetalu) return setErr("Wybierz metal.");
    if (!(wN > 0)) return setErr("Wpisz masę z wagi.");
    if (rodzaj === "kolor" && !(netto > 0)) return setErr("Masa mniejsza niż tara pojemnika.");
    if (rodzaj === "tara" && s.brutto && wN >= +s.brutto.w) return setErr(`Tara (${kgT(wN)}) nie może być większa niż brutto (${kgT(s.brutto.w)}).`);
    if (ponad && !powod.trim()) return setErr(`Cena ponad cennik o więcej niż ${cfg.limitPct}% — wybierz powód.`);
    if (fotoMusi && !foto) return setErr(rodzaj === "kolor" ? "Zrób zdjęcie ładunku i wyświetlacza wagi." : "Zrób zdjęcie kabiny i wyświetlacza wagi.");
    setErr(""); setPyt(true); buzz(10);
  };
  const zapisz = () => {
    const z = { rodzaj, w: r1(wN), ...(rodzaj !== "tara" ? { matId: m.id, n: m.n, g: m.g, price: Math.round(cenaN * 100) / 100, cennik } : {}),
      ...(rodzaj === "kolor" && poj ? { taraPoj: +poj.tara, poj: poj.n, pojId: poj.id } : {}), ...(rodzaj === "kolor" && s.brutto && !s.tara ? { zBrutto } : {}),
      ...(ponad ? { powod: powod.trim() } : {}), ...(foto ? { foto } : {}), ...(hist && Math.abs(odch) > (+cfg.taraOdch || 50) ? { taraHist: hist.avg } : {}) };
    onSave(w, z); buzz([18, 50, 18]);
  };
  const tytul = rodzaj === "brutto" ? "Brutto — najazdowa" : rodzaj === "tara" ? "Tara — po rozładunku" : "Kolor — kontener";
  const opisPyt = rodzaj === "tara" ? `Tara ${kgT(wN)}` : `${kgT(netto)} ${m ? m.n.toLowerCase() : ""}`;
  return (
    <div className="fixed inset-0 z-[75] lg:grid lg:place-items-center" style={{ position: "fixed" }}>
      <div className="hidden lg:block absolute inset-0" style={{ background: "rgba(0,0,0,.7)" }} onClick={onClose} />
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 360, damping: 34 }} role="dialog" aria-label={`Ważenie: karta ${w.no}`}
        className="sk-waz relative h-full w-full max-w-[480px] mx-auto lg:h-[min(900px,94vh)] lg:max-w-[560px] lg:rounded-[24px] flex flex-col overflow-hidden" style={{ background: "var(--bg)" }}>
        {/* numer i tablica wielkimi literami, kolor karty */}
        <div className="relative shrink-0 px-4 pb-3" style={{ background: kolorKarty(w.no), paddingTop: "max(8px, env(safe-area-inset-top))", minHeight: pyt ? "46vh" : undefined }}>
          <div className="flex items-center justify-between">
            <button onClick={pyt ? () => setPyt(false) : onClose} aria-label="Wstecz" className="press h-12 w-12 -ml-2 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer" style={{ color: NA_KOLORZE }}><ChevronLeft size={26} /></button>
            <div className="text-[14px] font-semibold" style={{ color: NA_KOLORZE }}>{tytul}</div>
            <button onClick={onClose} aria-label="Zamknij" className="press h-12 w-12 -mr-2 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer" style={{ color: NA_KOLORZE }}><X size={24} /></button>
          </div>
          <div className={cn("flex items-baseline justify-center gap-4", pyt ? "mt-10" : "mt-0")}>
            <span className="font-semibold tnum leading-none" style={{ color: NA_KOLORZE, fontSize: pyt ? 120 : 64 }}>{w.no}</span>
            <span className="font-semibold tracking-wider truncate" style={{ color: NA_KOLORZE, fontSize: pyt ? 34 : 26 }}>{w.plate || "bez auta"}</span>
          </div>
        </div>
        {pyt ? (
          <div className="flex-1 flex flex-col px-4 pt-6 gap-3" style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>
            <div className="text-center text-[26px] font-semibold leading-snug" style={{ color: "var(--text)" }}>{opisPyt} → nr {w.no}{w.plate ? `, ${w.plate}` : ""}?</div>
            {rodzaj === "kolor" && taraP > 0 && <div className="text-center text-[15px] tnum" style={{ color: "var(--muted)" }}>waga {kgT(wN)} − {poj.n} {kgT(taraP)}</div>}
            {hist && Math.abs(odch) > (+cfg.taraOdch || 50) && <div className="flex gap-2 items-start rounded-ctl px-3 py-2.5 text-[15px] font-semibold" style={{ background: "rgba(245,158,11,.14)", color: "var(--text)" }}><AlertTriangle size={18} className="shrink-0 mt-0.5" style={{ color: "var(--amber)" }} />{w.plate} zwykle {kgT(hist.avg)}, dziś {kgT(wN)} ({odch > 0 ? "+" : "−"}{kgT(Math.abs(odch))}). Szef dostanie alert.</div>}
            <div className="mt-auto grid grid-cols-3 gap-2">
              <button onClick={() => setPyt(false)} className="press h-20 rounded-card border-0 cursor-pointer font-semibold text-[17px]" style={{ background: "var(--surface2)", color: "var(--text)" }}>Popraw</button>
              <button onClick={zapisz} className="press col-span-2 h-20 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[26px] shadow-glowGreen">Tak</button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            {/* metal */}
            {rodzaj !== "tara" && (!m || wiecej) ? (
              <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4" style={{ overscrollBehavior: "contain" }}>
                <div className="text-[13px] font-medium mb-2 px-1" style={{ color: "var(--muted)" }}>{rodzaj === "brutto" ? "Jaka stal?" : "Jaki metal?"}</div>
                <div className="grid grid-cols-2 gap-2">
                  {(rodzaj === "brutto" ? materials.filter((x) => x.g === "FE") : (wiecej ? kolorTop : kolorTop.slice(0, 8))).map((x) => (
                    <button key={x.id} onClick={() => { setMat(x.id); setCena(null); setWiecej(false); }} className="press relative min-h-[72px] rounded-card p-3 text-left border-0 cursor-pointer overflow-hidden" style={{ background: "var(--surface)", boxShadow: x.id === mat ? "0 0 0 2px var(--copper)" : "none" }}>
                      <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full" style={{ background: (L.C && L.C[x.g] && L.C[x.g].color) || "#888" }} />
                      <div className="text-[15px] font-semibold leading-snug pl-1.5" style={{ color: "var(--text)" }}>{x.n}</div>
                      <div className="text-[13px] tnum mt-1 pl-1.5" style={{ color: "var(--muted)" }}>{zl2(x.buy)}</div>
                    </button>
                  ))}
                </div>
                {rodzaj === "kolor" && !wiecej && kolorTop.length > 8 && <button onClick={() => setWiecej(true)} className="press w-full mt-2 h-12 rounded-ctl border-0 bg-transparent cursor-pointer font-semibold text-[15px]" style={{ color: "var(--copper)" }}>Więcej metali ({kolorTop.length - 8})</button>}
              </div>
            ) : (
              <div className="flex-1 flex flex-col px-4 pt-2 min-h-0" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {m && <button onClick={() => setWiecej(true)} className="press inline-flex items-center gap-2 h-12 px-3 rounded-full border-0 cursor-pointer text-[14px] font-semibold" style={{ background: "var(--surface2)", color: "var(--text)" }}><MetalDot g={m.g} />{m.n}</button>}
                  {m && (cenaEdit ? (
                    <input autoFocus inputMode="decimal" aria-label="Cena za kg" defaultValue={String(cenaN).replace(".", ",")} onBlur={(e) => { const v = parseFloat(e.target.value.replace(",", ".")); if (v >= 0) setCena(Math.round(v * 100) / 100); setCenaEdit(false); }} onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
                      className="h-12 w-[110px] rounded-full border-0 px-3 text-[15px] font-semibold tnum text-center outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} />
                  ) : <button onClick={() => setCenaEdit(true)} title="Zmień cenę" className="press h-12 px-3 rounded-full border-0 cursor-pointer text-[14px] font-semibold tnum" style={{ background: ponad ? "rgba(245,158,11,.16)" : "var(--surface2)", color: "var(--text)" }}>{zl2(cenaN)}</button>)}
                </div>
                {rodzaj === "kolor" && (cfg.tary || []).length > 0 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar mt-2 pb-0.5">
                    <button onClick={() => setPoj(null)} className="press h-12 px-3.5 rounded-full border-0 cursor-pointer text-[14px] font-semibold whitespace-nowrap" style={{ background: !poj ? "var(--copper)" : "var(--surface2)", color: !poj ? "var(--onAccent)" : "var(--text)" }}>Bez pojemnika</button>
                    {cfg.tary.map((t) => <button key={t.id} onClick={() => setPoj(t)} className="press h-12 px-3.5 rounded-full border-0 cursor-pointer text-[14px] font-semibold whitespace-nowrap tnum" style={{ background: poj && poj.id === t.id ? "var(--copper)" : "var(--surface2)", color: poj && poj.id === t.id ? "var(--onAccent)" : "var(--text)" }}><Box size={14} className="inline -mt-0.5 mr-1" />{t.n} · {plN(t.tara)} kg</button>)}
                  </div>
                )}
                {ponad && (
                  <div className="mt-2 rounded-ctl p-2.5" style={{ background: "rgba(245,158,11,.12)" }}>
                    <div className="text-[13.5px] font-semibold px-0.5" style={{ color: "var(--text)" }}>Ponad cennik ({zl2(cennik)}) o &gt; {cfg.limitPct}% — powód (szef dostanie alert):</div>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">{POWODY_CENY.map((p) => <button key={p} onClick={() => setPowod(p)} className="press h-12 px-3 rounded-full border-0 cursor-pointer text-[13.5px] font-semibold" style={{ background: powod === p ? "var(--copper)" : "var(--surface2)", color: powod === p ? "var(--onAccent)" : "var(--text)" }}>{p}</button>)}</div>
                  </div>
                )}
                <div className="flex-1 flex flex-col items-center justify-center min-h-[96px]">
                  <div className="flex items-baseline gap-2"><span aria-label="Masa w kg" className="font-semibold tnum leading-none" style={{ fontSize: 64, color: masa ? "var(--text)" : "var(--faint)" }}>{masa || "0"}</span><span className="text-[24px] font-medium" style={{ color: "var(--muted)" }}>kg</span></div>
                  {rodzaj === "kolor" && taraP > 0 && wN > 0 && <div className="mt-1.5 text-[15px] tnum" style={{ color: "var(--muted)" }}>netto {kgT(netto)}</div>}
                  {hist && wN > 0 && Math.abs(odch) > (+cfg.taraOdch || 50) && <div className="mt-1.5 text-[14px] font-semibold tnum" style={{ color: "var(--amber)" }}>zwykle {kgT(hist.avg)} ({odch > 0 ? "+" : "−"}{kgT(Math.abs(odch))})</div>}
                </div>
                {rodzaj === "kolor" && s.brutto && !s.tara && (
                  <label className="flex items-center gap-2.5 min-h-[48px] px-1 text-[14px] cursor-pointer" style={{ color: "var(--text)" }}>
                    <input type="checkbox" checked={zBrutto} onChange={(e) => setZBrutto(e.target.checked)} className="w-5 h-5" style={{ accentColor: "#10B981" }} />Był na aucie przy brutto — odejmę od stali
                  </label>
                )}
                <div className="grid grid-cols-3 gap-2">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"].map((k) => (
                    <button key={k} onClick={() => key(k)} aria-label={k === "del" ? "Usuń cyfrę" : `Cyfra ${k}`} className="press h-[56px] rounded-card border-0 cursor-pointer text-[26px] font-medium tnum grid place-items-center" style={{ background: "var(--surface)", color: "var(--text)" }}>{k === "del" ? <Delete size={24} strokeWidth={1.6} /> : k}</button>
                  ))}
                </div>
                {err && <div className="mt-2 flex gap-2 items-center px-3 py-2 rounded-ctl text-[14px] font-semibold" style={{ background: "var(--surface2)", color: "var(--red)" }}><AlertTriangle size={16} />{err}</div>}
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <label className="press h-14 rounded-card cursor-pointer flex items-center justify-center gap-1.5 text-[14px] font-semibold" style={{ background: foto ? "rgba(16,185,129,.16)" : "var(--surface2)", color: "var(--text)", boxShadow: fotoMusi && !foto ? "inset 0 0 0 1.5px var(--amber)" : "none" }}>
                    <input type="file" accept="image/*" capture="environment" aria-label="Zdjęcie" style={{ display: "none" }} onChange={async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { setFoto(await L.resizeImage(f, 720, 0.55)); setErr(""); } catch (er) { } e.target.value = ""; }} />
                    {foto ? <Check size={18} /> : <Camera size={18} />}{foto ? "Jest" : fotoMusi ? "Zdjęcie*" : "Zdjęcie"}
                  </label>
                  <button onClick={sprawdz} className="press col-span-2 h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[17px]">Zapisz</button>
                </div>
                {fotoMusi && !foto && <div className="text-center text-[12.5px] mt-1.5" style={{ color: "var(--muted)" }}>{rodzaj === "kolor" ? "Złap ładunek i wyświetlacz wagi" : "Złap kabinę (kto w środku) i wyświetlacz wagi"}</div>}
              </div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ════════════════════════ SZEF → WAGI I TARY ════════════════════════
export function PlacUstawienia({ cfg, setCfg }) {
  const [nowa, setNowa] = useState({ n: "", tara: "" });
  const set = (p) => setCfg({ ...cfg, ...p });
  const Opt = ({ k, v, children }) => <button onClick={() => set({ [k]: v })} className="press h-12 px-3.5 rounded-full border-0 cursor-pointer text-[14px] font-semibold" style={{ background: cfg[k] === v ? "var(--copper)" : "var(--surface2)", color: cfg[k] === v ? "var(--onAccent)" : "var(--text)" }}>{children}</button>;
  const Num = ({ k, label, suf }) => (
    <label className="flex items-center justify-between gap-3 min-h-[52px]"><span className="text-[15px]" style={{ color: "var(--text)" }}>{label}</span>
      <span className="flex items-center gap-1.5"><input inputMode="numeric" aria-label={label} defaultValue={cfg[k]} onBlur={(e) => { const v = parseFloat(e.target.value.replace(",", ".")); if (v >= 0) set({ [k]: v }); }} className="h-12 w-[84px] rounded-ctl border-0 px-3 text-[16px] font-semibold tnum text-right outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} /><span className="text-[14px] w-10" style={{ color: "var(--muted)" }}>{suf}</span></span>
    </label>
  );
  return (
    <div className="px-4 pt-4 pb-28 max-w-[720px] mx-auto">
      <h2 className="m-0 text-[22px] font-semibold" style={{ color: "var(--text)" }}>Wagi i tary</h2>
      <div className="mt-4 rounded-card p-4" style={{ background: "var(--surface)" }}>
        <label className="flex items-center justify-between gap-3 min-h-[52px] cursor-pointer"><span><span className="block text-[15px] font-semibold" style={{ color: "var(--text)" }}>Szczelne przyjęcie</span><span className="block text-[13px]" style={{ color: "var(--muted)" }}>Każde ważenie do karty auta. Bez ważenia „luzem”.</span></span>
          <input type="checkbox" checked={cfg.szczelne} onChange={(e) => set({ szczelne: e.target.checked })} className="w-6 h-6 shrink-0" style={{ accentColor: "#10B981" }} aria-label="Szczelne przyjęcie" /></label>
        <label className="flex items-center justify-between gap-3 min-h-[52px] cursor-pointer"><span className="text-[15px]" style={{ color: "var(--text)" }}>Zdjęcie kabiny przy brutto i tarze</span>
          <input type="checkbox" checked={cfg.kabina} onChange={(e) => set({ kabina: e.target.checked })} className="w-6 h-6 shrink-0" style={{ accentColor: "#10B981" }} aria-label="Zdjęcie kabiny" /></label>
        <div className="text-[15px] mt-2" style={{ color: "var(--text)" }}>Zdjęcie towaru obowiązkowe</div>
        <div className="flex flex-wrap gap-2 mt-2"><Opt k="zdjecia" v="zawsze">Zawsze</Opt><Opt k="zdjecia" v="kolory">Tylko kolory</Opt><Opt k="zdjecia" v="kwota">Powyżej kwoty</Opt><Opt k="zdjecia" v="nigdy">Nie</Opt></div>
        {cfg.zdjecia === "kwota" && <Num k="zdjeciaKwota" label="Zdjęcie od kwoty" suf="zł" />}
        <Num k="limitPct" label="Limit ponad cennik (potem powód + alert)" suf="%" />
        <Num k="taraOdch" label="Alert tary historycznej od" suf="kg" />
        <Num k="alertMin" label="Alert: auto na placu dłużej niż" suf="min" />
      </div>
      <div className="mt-4 rounded-card p-4" style={{ background: "var(--surface)" }}>
        <div className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>Tary pojemników</div>
        <div className="text-[13px] mt-0.5" style={{ color: "var(--muted)" }}>Kosze i skrzynie z numerem — przy ważeniu odejmą się same.</div>
        <div className="flex flex-col gap-1.5 mt-3">
          {(cfg.tary || []).map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-2 min-h-[52px] rounded-ctl pl-3.5 pr-1" style={{ background: "var(--surface2)" }}>
              <span className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>{t.n}</span>
              <span className="flex items-center gap-1"><span className="text-[15px] tnum" style={{ color: "var(--text)" }}>{plN(t.tara)} kg</span><button onClick={() => set({ tary: cfg.tary.filter((x) => x.id !== t.id) })} aria-label={`Usuń ${t.n}`} className="press h-12 w-12 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer" style={{ color: "var(--muted)" }}><Trash2 size={17} /></button></span>
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          <input value={nowa.n} onChange={(e) => setNowa({ ...nowa, n: e.target.value })} placeholder="np. Kosz 3" aria-label="Nazwa pojemnika" className="flex-1 min-w-0 h-12 rounded-ctl border-0 px-3.5 text-[15px] outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} />
          <input value={nowa.tara} onChange={(e) => setNowa({ ...nowa, tara: e.target.value.replace(/[^\d,.]/g, "") })} placeholder="kg" inputMode="decimal" aria-label="Tara pojemnika w kg" className="w-[84px] h-12 rounded-ctl border-0 px-3 text-[15px] tnum outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} />
          <button disabled={!nowa.n.trim() || !(parseFloat(nowa.tara.replace(",", ".")) >= 0)} onClick={() => { set({ tary: [...(cfg.tary || []), { id: "t_" + Date.now().toString(36), n: nowa.n.trim(), tara: Math.round(parseFloat(nowa.tara.replace(",", ".")) * 10) / 10 }] }); setNowa({ n: "", tara: "" }); }} className="press h-12 px-4 rounded-ctl bg-primary text-onprimary border-0 cursor-pointer font-semibold disabled:opacity-40">Dodaj</button>
        </div>
      </div>
    </div>
  );
}
