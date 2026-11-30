// SkupOS — portal klienta: „Twoje rozliczenia” (moment pieniądza dla dostawcy)
import React from "react";
import { motion } from "framer-motion";
import { Label, CountUp, Card, zl, kgShort, ago } from "./kit.jsx";
import { L } from "./lib.js";

export function ClientHero({ mine }) {
  const now = new Date(); const mk = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const month = (mine || []).filter((t) => L.fmtDateKey(t.ts).slice(0, 7) === mk);
  const earned = month.reduce((a, t) => a + L.txTotal(t), 0);
  const kgs = month.reduce((a, t) => a + L.txMass(t), 0);
  const last = (mine || [])[0];
  const przelew = month.filter((t) => t.payment === "przelew").reduce((a, t) => a + L.txTotal(t), 0);
  return (
    <div className="mt-5">
      <div className="relative">
        <div className="absolute -inset-x-6 -top-6 h-40 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative rounded-[22px] bg-gradient-to-b from-surface2 to-surface p-5 shadow-glowGreen">
          <Label>Zarobione w tym miesiącu</Label>
          <div className="text-hero text-primary mt-2"><CountUp value={earned} format={zl} /></div>
          <div className="mt-2 text-[13px] text-muted">{month.length} {month.length === 1 ? "dostawa" : month.length < 5 && month.length > 0 ? "dostawy" : "dostaw"}{przelew > 0 ? <> · w tym przelewem: <span className="text-fg font-medium tnum">{zl(przelew)}</span></> : month.length ? " · wypłacone na miejscu" : ""}</div>
        </motion.div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Card><Label>Dostarczone</Label><div className="text-kpi tnum mt-1 text-fg">{kgShort(kgs)}</div></Card>
        <Card><Label>Ostatnia wizyta</Label><div className="text-kpi mt-1 text-fg truncate">{last ? ago(last.ts) : "—"}</div></Card>
      </div>
    </div>
  );
}
