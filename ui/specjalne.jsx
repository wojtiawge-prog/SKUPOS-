// SkupOS — Ceny specjalne (decyzja 2.12, „pełna kontrola”): kto, komu, kiedy i za ile kupił drożej niż cennik.
// Dwa źródła: 1) ukryty wariant („Żeliwo — jakość”) — dopłata ponad metal bazowy, 2) ręczna zmiana ceny przy wadze — ponad cenę z cennika.
// Liczone z migawek zapisanych przy przyjęciu (bazowa / cennik), więc późniejsza zmiana cennika nie przekłamuje historii.
// Autor przyjęcia: w chmurze z bazy (transakcje.utworzyl = auth.uid przy zapisie — nie do podmiany z telefonu).
import React, { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { Card, Label, zl, kgShort, cn } from "./kit.jsx";
import { L } from "./lib.js";

const OKRESY = [["7", "7 dni"], ["30", "30 dni"], ["all", "Wszystko"]];
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const p2 = (n) => (+n || 0).toFixed(2).replace(".", ",");

export function specjalneWpisy(tx) {
  const out = [];
  (tx || []).forEach((t) => (t.pos || []).forEach((p) => {
    const w = +p.w || 0, price = +p.price || 0;
    if (!(w > 0)) return;
    if (p.ukryty) {
      const d = p.bazowa != null ? r2(w * (price - p.bazowa)) : null;
      out.push({ t, p, typ: "wariant", dopl: d, od: p.bazowa });
    } else if (p.cennik != null && price - p.cennik > 0.004) {
      out.push({ t, p, typ: "reczna", dopl: r2(w * (price - p.cennik)), od: p.cennik });
    }
  }));
  return out;
}

export function CenySpecjalne({ tx, users = [], ludzie = {} }) {
  const [okres, setOkres] = useState("30");
  const [open, setOpen] = useState(null);
  const kto = (id) => (id && ludzie[id] && ludzie[id].imie) || ((users.find((u) => u.id === id) || {}).name) || (id ? "konto spoza listy" : "sprzed zmiany (brak autora)");
  const od = okres === "all" ? 0 : Date.now() - (+okres) * 864e5;
  const txOk = useMemo(() => (tx || []).filter((t) => t.ts >= od), [tx, od]);
  const wpisy = useMemo(() => specjalneWpisy(txOk), [txOk]);
  const suma = r2(wpisy.reduce((a, x) => a + (x.dopl || 0), 0));
  const kg = wpisy.reduce((a, x) => a + (+x.p.w || 0), 0);
  // per pracownik: udział w dopłacie vs udział we wszystkich przyjęciach okresu
  const perKto = useMemo(() => {
    const m = new Map();
    txOk.forEach((t) => { const k = t.kto || ""; const o = m.get(k) || { k, tx: 0, spec: [], dopl: 0, kg: 0 }; o.tx++; m.set(k, o); });
    // Plac (101): cenę ustala wagowy — pozycja niesie jego id (p.kto); kasjer to t.kto
    wpisy.forEach((x) => { const k = x.p.kto || x.t.kto || ""; const o = m.get(k) || (m.set(k, { k, tx: 0, spec: [], dopl: 0, kg: 0 }), m.get(k)); o.spec.push(x); o.dopl = r2(o.dopl + (x.dopl || 0)); o.kg += +x.p.w || 0; });
    return [...m.values()].filter((o) => o.spec.length).sort((a, b) => b.dopl - a.dopl);
  }, [txOk, wpisy]);
  const allTx = txOk.length || 1;
  const flaga = (o) => suma > 200 && perKto.length > 1 && o.dopl / (suma || 1) > 0.6 && o.tx / allTx < 0.4;
  const klientNazwa = (t) => (L.supplierName ? L.supplierName(t) : (t.firma ? t.firma.nazwa : `${(t.osoba || {}).imie || ""} ${(t.osoba || {}).nazwisko || ""}`.trim()));
  const perKlient = useMemo(() => {
    const m = new Map();
    wpisy.forEach((x) => { const n = klientNazwa(x.t); const o = m.get(n) || { n, dopl: 0, ile: 0 }; o.dopl = r2(o.dopl + (x.dopl || 0)); o.ile++; m.set(n, o); });
    return [...m.values()].sort((a, b) => b.dopl - a.dopl).slice(0, 5);
  }, [wpisy]);

  return (
    <div className="pt-1">
      <div className="flex gap-2" role="radiogroup" aria-label="Okres">
        {OKRESY.map(([k, l]) => (
          <button key={k} role="radio" aria-checked={okres === k} onClick={() => setOkres(k)} className={cn("press h-12 px-4 rounded-full text-[15px] font-medium border-0 cursor-pointer", okres === k ? "bg-fg text-bg" : "bg-surface2 text-fg")} style={{ fontFamily: "inherit" }}>{l}</button>
        ))}
      </div>
      <Card className="mt-3">
        <Label>Dopłacone ponad cennik</Label>
        <div className="text-[34px] font-semibold tnum text-fg mt-1 leading-tight" aria-label="Dopłacone ponad cennik">{zl(suma)}</div>
        <div className="text-[14px] text-muted mt-1">{wpisy.length ? `${wpisy.length} ${wpisy.length === 1 ? "pozycja" : wpisy.length < 5 ? "pozycje" : "pozycji"} · ${kgShort(kg)} · ukryte warianty i ręczne zmiany ceny` : "Nikt nie kupił drożej niż cennik w tym okresie."}</div>
      </Card>
      {perKto.length > 0 && <div className="text-[15px] font-semibold text-fg mt-5 mb-2 px-1">Kto przyjmował</div>}
      {perKto.map((o) => (
        <Card key={o.k || "brak"} className="mt-2.5">
          <button onClick={() => setOpen(open === o.k ? null : o.k)} aria-expanded={open === o.k} className="w-full min-h-[48px] flex items-center gap-3 text-left border-0 bg-transparent cursor-pointer p-0" style={{ fontFamily: "inherit" }}>
            <div className="flex-1 min-w-0">
              <div className="text-[16px] font-semibold text-fg">{kto(o.k)}</div>
              <div className="text-[13.5px] text-muted tnum mt-0.5">{o.spec.length} z {o.tx} przyjęć · {kgShort(o.kg)}</div>
            </div>
            <div className="text-[17px] font-semibold tnum text-fg">{zl(o.dopl)}</div>
            {open === o.k ? <ChevronUp size={18} className="text-muted" /> : <ChevronDown size={18} className="text-muted" />}
          </button>
          {flaga(o) && (
            <div className="mt-2 flex items-start gap-2 text-[14px] font-medium leading-snug" style={{ color: "var(--amber)" }} role="note">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {Math.round((o.dopl / (suma || 1)) * 100)}% dopłat przy {Math.round((o.tx / allTx) * 100)}% przyjęć — sprawdź.
            </div>
          )}
          {open === o.k && o.spec.slice().sort((a, b) => b.t.ts - a.t.ts).map((x, i) => (
            <div key={i} className="py-2.5 border-t border-surface3 mt-2">
              <div className="flex justify-between gap-3">
                <span className="text-[15px] font-semibold text-fg">{x.p.n}</span>
                <span className="text-[15px] font-semibold tnum text-fg">{x.dopl != null ? L.pln(x.dopl) : "—"}</span>
              </div>
              <div className="text-[13.5px] text-muted tnum mt-0.5">{klientNazwa(x.t)} · {L.dataPL ? L.dataPL(x.t.ts) : ""}{x.t.no ? ` · ${x.t.no}` : ""}</div>
              <div className="text-[13.5px] text-muted tnum">{kgShort(+x.p.w)} × {p2(x.p.price)} zł{x.od != null ? ` (cennik ${p2(x.od)} zł)` : ""} · {x.typ === "wariant" ? "ukryty wariant" : "ręczna zmiana ceny"}</div>
            </div>
          ))}
        </Card>
      ))}
      {perKlient.length > 0 && (
        <>
          <div className="text-[15px] font-semibold text-fg mt-5 mb-2 px-1">Komu najwięcej</div>
          <Card>
            {perKlient.map((k, i) => (
              <div key={k.n} className={cn("flex justify-between gap-3 py-2.5", i && "border-t border-surface3")}>
                <span className="text-[15px] text-fg">{k.n}<span className="text-muted text-[13.5px]"> · {k.ile}×</span></span>
                <span className="text-[15px] font-semibold tnum text-fg">{zl(k.dopl)}</span>
              </div>
            ))}
          </Card>
        </>
      )}
    </div>
  );
}
