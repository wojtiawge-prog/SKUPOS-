// SkupOS — Przyjęcia: lista kart z filtrami w formie chipów, grupowanie po dniach
import React, { useMemo, useState } from "react";
import { Search, Receipt, X } from "lucide-react";
import { Card, Label, CountUp, FilterChip, MetalChip, EmptyState, Button, Screen, ICON, zlShort, kgShort, dayKeysBack } from "./kit.jsx";
import { TxCard, TxDetail, txProfit, isFresh } from "./home.jsx";
import { L } from "./lib.js";

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l");

export function TxList({ tx, setViewDoc, isOwner, buyers, mm, clientFilter, setClientFilter, company, onNew }) {
  const [period, setPeriod] = useState("7");
  const [det, setDet] = useState(null);
  const [kind, setKind] = useState("all");
  const [metal, setMetal] = useState(null);
  const [q, setQ] = useState("");
  const [lim, setLim] = useState(40);
  const groupsAvail = useMemo(() => [...new Set(tx.flatMap((t) => (t.pos || []).map((p) => p.g)))].filter((g) => L.C && L.C[g]), [tx]);
  const from = period === "all" ? "" : period === "1" ? L.fmtDateKey(Date.now()) : dayKeysBack(+period)[0];
  const list = tx.filter((t) => {
    if (from && L.fmtDateKey(t.ts) < from) return false;
    if (kind !== "all" && t.kind !== kind) return false;
    if (metal && !(t.pos || []).some((p) => p.g === metal)) return false;
    if (clientFilter && norm(L.supplierName(t)) !== norm(clientFilter)) return false;
    if (q.trim()) { const n = norm(q).replace(/\s/g, ""); const hay = norm(L.supplierName(t) + " " + (t.no || "") + " " + (t.plate || "")).replace(/\s/g, ""); if (!hay.includes(n)) return false; }
    return true;
  });
  // przy filtrze metalu liczymy TYLKO pozycje tego metalu (a nie całe przyjęcia, w których on występuje)
  const valOf = (t) => (metal ? L.r2((t.pos || []).filter((p) => p.g === metal).reduce((a, p) => a + L.lineVal(p), 0)) : L.txTotal(t));
  const kgOf = (t) => (metal ? (t.pos || []).filter((p) => p.g === metal).reduce((a, p) => a + (+p.w || 0), 0) : L.txMass(t));
  const sum = list.reduce((a, t) => a + valOf(t), 0), kgs = list.reduce((a, t) => a + kgOf(t), 0);
  const mLabel = metal && L.C && L.C[metal] ? L.C[metal].label.split(",")[0] : "";
  const shown = list.slice(0, lim);
  const groups = [];
  shown.forEach((t) => { const k = L.fmtDateKey(t.ts); let g = groups[groups.length - 1]; if (!g || g.k !== k) groups.push((g = { k, items: [] })); g.items.push(t); });
  const dayTot = (k) => list.filter((t) => L.fmtDateKey(t.ts) === k);
  const tk = L.fmtDateKey(Date.now()), yk = dayKeysBack(2)[0];
  const dLabel = (k) => (k === tk ? "Dziś" : k === yk ? "Wczoraj" : new Date(k + "T12:00").toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" }));
  return (
    <Screen className="px-4">
      <header className="pt-6">
        <div className="text-[13px] text-muted truncate">{(company && company.name) || "SkupOS"}</div>
        <h1 className="m-0 text-[26px] md:text-[30px] font-semibold tracking-tight leading-tight text-fg">Przyjęcia</h1>
      </header>
      {!tx.length ? <Card className="mt-5"><EmptyState icon={Receipt} title="Jeszcze żadnego przyjęcia" sub="Każde FPO i KPO trafi tu samo, z numerem i godziną." action={onNew ? "Nowe przyjęcie" : null} onAction={onNew} /></Card> : <>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Card className="py-3.5"><Label>{metal ? `Wypłacono · ${mLabel}` : "Wypłacono"}</Label><div className="text-kpi tnum mt-1 text-fg"><CountUp value={sum} format={zlShort} /></div></Card>
        <Card className="py-3.5"><Label>{metal ? `Zważono · ${mLabel}` : "Zważono"}</Label><div className="text-kpi tnum mt-1 text-fg"><CountUp value={kgs} format={kgShort} /></div></Card>
      </div>
      <div className="mt-4 relative">
        <Search {...ICON} size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj po nazwisku / numerze" className="w-full h-12 rounded-ctl bg-surface border-0 pl-11 pr-4 text-[16px] text-fg outline-none placeholder:text-muted" style={{ fontFamily: "inherit", boxSizing: "border-box" }} />
      </div>
      <div className="mt-3 -mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {[["1", "Dziś"], ["7", "7 dni"], ["14", "14 dni"], ["30", "30 dni"], ["all", "Wszystko"]].map(([k, l]) => <FilterChip key={k} active={period === k} onClick={() => setPeriod(k)}>{l}</FilterChip>)}
        {groupsAvail.length > 1 && <span className="w-px bg-surface3 mx-1 shrink-0 self-stretch" />}
        {groupsAvail.length > 1 && groupsAvail.map((g) => <MetalChip key={g} g={g} active={metal === g} onClick={() => setMetal(metal === g ? null : g)} />)}
        <span className="w-px bg-surface3 mx-1 shrink-0 self-stretch" />
        {[["FPO", "FPO · osoby"], ["KPO", "KPO · firmy"]].map(([k, l]) => <FilterChip key={k} active={kind === k} onClick={() => setKind(kind === k ? "all" : k)}>{l}</FilterChip>)}
      </div>
      {clientFilter && <div className="mt-3"><button onClick={() => setClientFilter("")} className="press h-9 px-3.5 rounded-full bg-primary text-onprimary text-sm font-medium inline-flex items-center gap-1.5 border-0 cursor-pointer">{clientFilter} <X size={14} /></button></div>}
      {list.length === 0 ? (
        <Card className="mt-5"><EmptyState icon={Receipt} title={q || kind !== "all" || metal || clientFilter || period !== "all" ? "Nic nie pasuje" : "Jeszcze nic tu nie ma"} sub={q || kind !== "all" || metal || clientFilter ? "Zmień wyszukiwanie albo filtr." : "Każde przyjęcie (FPO lub KPO) trafi tutaj automatycznie, z numerem i godziną."} /></Card>
      ) : groups.map((g) => {
        const all = dayTot(g.k);
        return (
          <div key={g.k}>
            <div className="flex items-baseline justify-between mt-7 mb-2.5 px-1 gap-3">
              <div className="text-[15px] font-semibold capitalize text-fg">{dLabel(g.k)}</div>
              <div className="text-[13px] text-muted tnum whitespace-nowrap">{zlShort(all.reduce((a, t) => a + valOf(t), 0))} · {kgShort(all.reduce((a, t) => a + kgOf(t), 0))}</div>
            </div>
            {g.items.map((t, i) => <TxCard key={t.id} t={t} focus={metal ? { label: mLabel, val: valOf(t), kg: kgOf(t) } : null} profit={isOwner ? txProfit(t, buyers, mm) : null} highlight={i === 0 && isFresh(t)} onClick={() => setDet(t)} />)}
          </div>
        );
      })}
      {list.length > lim && <Button variant="secondary" className="w-full mt-3" onClick={() => setLim(lim + 60)}>Pokaż kolejne (zostało {list.length - lim})</Button>}
      <TxDetail t={det} onClose={() => setDet(null)} isOwner={isOwner} buyers={buyers} mm={mm} setViewDoc={setViewDoc} />
      </>}
    </Screen>
  );
}
