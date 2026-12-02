// SkupOS — Cennik: karty zamiast tabeli, chipy grup metali; edycja (arkusz) zostaje w app.js
import React, { useState } from "react";
import { motion } from "framer-motion";
import { Search, Printer, ChevronRight, Lock, Plus, EyeOff } from "lucide-react";
import { Card, MetalDot, FilterChip, Screen, EmptyState, ICON, cn } from "./kit.jsx";
import { L } from "./lib.js";

export function CennikList({ materials, q, setQ, canEdit, showMargin, onOpen, onGfx, onAdd }) {
  const { C, fnorm } = L;
  const [fam, setFam] = useState(null);
  const groups = Object.keys(C).filter((g) => materials.some((m) => m.g === g));
  const matches = (m) => (!fam || m.g === fam) && (!q.trim() || fnorm(m.n).includes(fnorm(q)) || C[m.g].code.includes(q.trim()));
  const any = materials.some(matches);
  return (
    <Screen className="px-4">
      <header className="pt-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="m-0 text-[26px] font-semibold tracking-tight text-fg">Cennik</h1>
          <div className="text-[14px] text-muted mt-0.5">{canEdit ? (showMargin ? "Skup i sprzedaż · zł/kg · dotknij, aby zmienić" : "Ceny skupu · zł/kg · dotknij, aby zmienić") : "Ceny skupu · zł/kg"}</div>
        </div>
        <button onClick={onGfx} title="Cennik jako grafika do druku i na Facebooka" className="press shrink-0 h-12 min-w-[48px] px-3.5 rounded-ctl bg-surface2 text-fg hover:bg-surface3 border-0 cursor-pointer inline-flex items-center gap-2 text-[14px] font-semibold"><Printer {...ICON} size={18} /> <span className="hidden sm:inline">Grafika</span></button>
      </header>
      <div className="mt-4 relative">
        <Search {...ICON} size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj materiału lub kodu (17 04…)" className="w-full h-12 rounded-ctl bg-surface border-0 pl-11 pr-4 text-[16px] text-fg outline-none placeholder:text-muted box-border" style={{ fontFamily: "inherit" }} />
      </div>
      <div className="mt-3 -mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <FilterChip active={!fam} onClick={() => setFam(null)}>Wszystkie</FilterChip>
        {groups.map((g) => (
          <button key={g} onClick={() => setFam(fam === g ? null : g)} className={cn("press h-12 px-4 rounded-full text-[15px] font-medium whitespace-nowrap inline-flex items-center gap-2 border-0 cursor-pointer", fam === g ? "bg-fg text-bg" : "bg-surface2 text-fg hover:bg-surface3")}><MetalDot g={g} />{C[g].label.split(",")[0]}</button>
        ))}
      </div>
      {canEdit && onAdd && (
        <button onClick={onAdd} className="press mt-3 w-full h-12 rounded-ctl bg-transparent border border-dashed border-primary/60 text-primary text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer" style={{ fontFamily: "inherit" }}>
          <Plus size={18} /> Dodaj pozycję lub wariant
        </button>
      )}
      {!any && <Card className="mt-5"><EmptyState icon={Search} title="Nic nie pasuje" sub="Zmień wyszukiwanie albo filtr metalu." /></Card>}
      {Object.keys(C).map((g) => {
        // warianty („Żeliwo — jakość”) zaraz pod swoją pozycją bazową
        const inG = materials.filter((m) => m.g === g && matches(m));
        const ids = new Set(inG.map((m) => m.id));
        const items = [];
        inG.filter((m) => !m.wariantOd || !ids.has(m.wariantOd)).forEach((m) => { items.push(m); inG.filter((v) => v.wariantOd === m.id).forEach((v) => items.push(v)); });
        if (!items.length) return null;
        return (
          <section key={g}>
            <div className="flex items-center gap-2.5 mt-7 mb-2.5 px-1">
              <MetalDot g={g} size={11} />
              <h2 className="m-0 text-[15px] font-semibold text-fg">{C[g].label}</h2>
              <span className="text-[12px] text-muted tnum" style={{ fontFamily: "var(--code)" }}>{C[g].code}</span>
            </div>
            <div className="rounded-card bg-surface shadow-card overflow-hidden">
              {items.map((m, i) => {
                const marza = m.sell ? ((m.sell - m.buy) / m.sell) * 100 : 0;
                return (
                  <motion.button key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.025 }}
                    onClick={() => onOpen(m)} disabled={!canEdit} className={cn("w-full flex items-center gap-3 px-4 min-h-[60px] py-2.5 text-left border-0 bg-transparent", canEdit ? "cursor-pointer hover:bg-surface2" : "cursor-default")} style={{ borderTop: i ? "1px solid var(--line)" : "none" }}>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2 flex-wrap">
                        {m.wariantOd && <span aria-hidden className="text-muted">↳</span>}
                        <span className="text-[15px] font-medium text-fg leading-snug">{m.n}</span>
                        {m.pub === false && <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full text-[12px] font-semibold" style={{ background: "rgb(var(--c-warn) / .14)", color: "var(--amber)" }}><EyeOff size={12} /> tylko u nas</span>}
                      </span>
                      {showMargin && <span className="block text-[12.5px] text-muted tnum mt-0.5">huta {(+m.sell || 0).toFixed(2).replace(".", ",")} · <span style={{ color: marza >= 20 ? "rgb(var(--c-primary))" : "rgb(var(--c-warn))" }}>marża {Math.round(marza)}%</span></span>}
                    </span>
                    <span className="text-right shrink-0">
                      <span className="block text-[19px] font-semibold tnum text-fg leading-none">{(+m.buy || 0).toFixed(2).replace(".", ",")}</span>
                      <span className="block text-[11.5px] text-muted mt-1">zł/kg</span>
                    </span>
                    {canEdit ? <ChevronRight size={18} className="text-muted shrink-0" /> : <Lock size={15} className="text-muted shrink-0 opacity-60" />}
                  </motion.button>
                );
              })}
            </div>
          </section>
        );
      })}
    </Screen>
  );
}
