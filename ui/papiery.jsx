// SkupOS — Papiery i podatki: 1 liczba hero (marża) + 2 KPI, reszta po rozwinięciu
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { Card, Label, CountUp, zl, zlShort, cn } from "./kit.jsx";

export function PapieryKpi({ tot, sprzedaz, marza, dochod, docs, fpoN, kpoN, magVal }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-3">
      <div className="rounded-[20px] bg-gradient-to-b from-surface2 to-surface p-5 shadow-glowGold">
        <Label className="text-gold">Marża zrealizowana</Label>
        {sprzedaz > 0 ? (
        <div className="text-[clamp(34px,9vw,44px)] font-semibold tracking-tight tnum mt-1.5 leading-none" style={{ color: marza >= 0 ? "rgb(var(--c-gold))" : "rgb(var(--c-danger))" }}><CountUp value={marza} format={zl} /></div>
        ) : <div className="text-[20px] font-semibold text-fg mt-2 leading-snug">Pojawi się po pierwszym wywozie</div>}
        <div className="text-[13px] text-muted mt-2">sprzedaż do huty − koszt sprzedanego towaru</div>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-3">
        <Card className="py-3.5"><Label>Wydano na skup</Label><div className="text-[20px] font-semibold tnum mt-1 text-fg"><CountUp value={tot} format={zlShort} /></div></Card>
        <Card className="py-3.5"><Label>Sprzedaż do huty</Label><div className="text-[20px] font-semibold tnum mt-1 text-fg"><CountUp value={sprzedaz} format={zlShort} /></div></Card>
      </div>
      <button onClick={() => setOpen(!open)} className="press w-full mt-2 h-11 rounded-ctl bg-transparent border-0 cursor-pointer text-[14px] font-medium text-muted hover:text-fg inline-flex items-center justify-center gap-1.5">
        {open ? "Mniej liczb" : "Więcej liczb (zysk po kosztach, dokumenty, magazyn)"} <ChevronDown size={16} className={cn("transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid grid-cols-2 gap-3 pt-1">
              {[["Zysk po kosztach KUP", zl(dochod), dochod >= 0 ? "rgb(var(--c-fg))" : "rgb(var(--c-danger))"], ["Wartość magazynu", zlShort(magVal)], ["Dokumenty", `${docs} szt.`], ["FPO / KPO", `${fpoN} / ${kpoN}`]].map(([l, v, c]) => (
                <Card key={l} className="py-3.5"><Label>{l}</Label><div className="text-[18px] font-semibold tnum mt-1" style={{ color: c || "rgb(var(--c-fg))" }}>{v}</div></Card>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
