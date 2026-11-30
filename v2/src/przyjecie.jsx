// SkupOS v2 — kreator „Nowe przyjęcie”: Klient → Metal → Waga → Podsumowanie (mobile-first, jedna ręka)
import React, { useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X, ChevronLeft, Search, UserPlus, Delete, Plus, Check, Banknote, Smartphone, CreditCard, Trash2, Building2, User } from "lucide-react";
import { Button, MetalChip, FilterChip, ICON, cn, buzz } from "./ui.jsx";
import { CLIENTS, MATERIALS, METALS, matOf, lineValue, zl, zl2, kgShort } from "./data.js";

const STEPS = ["Klient", "Metal", "Waga", "Podsumowanie"];
const PAYS = [{ id: "gotowka", label: "Gotówka", icon: Banknote }, { id: "blik", label: "BLIK", icon: Smartphone }, { id: "przelew", label: "Przelew", icon: CreditCard }];

export function Przyjecie({ open, onClose, onSaved }) {
  return <AnimatePresence>{open && <Wizard onClose={onClose} onSaved={onSaved} />}</AnimatePresence>;
}

function Wizard({ onClose, onSaved }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [client, setClient] = useState(null);
  const [lines, setLines] = useState([]);
  const [mat, setMat] = useState(null);
  const [kg, setKg] = useState("");
  const [pay, setPay] = useState("gotowka");
  const [q, setQ] = useState("");
  const [fam, setFam] = useState(null);
  const [saved, setSaved] = useState(null);
  const to = (s) => { setDir(s > step ? 1 : -1); setStep(s); buzz(6); };
  const kgNum = parseFloat(kg.replace(",", ".")) || 0;
  const total = lines.reduce((a, l) => a + lineValue(l), 0);
  const pushLine = () => { if (!mat || kgNum <= 0) return false; setLines((L) => [...L, { mat: mat.id, kg: kgNum, price: mat.buy }]); setMat(null); setKg(""); return true; };
  const key = (k) => {
    buzz(4);
    setKg((v) => {
      if (k === "del") return v.slice(0, -1);
      if (k === ",") return v.includes(",") || !v ? v || "0," : v + ",";
      const [, dec] = v.split(",");
      if (dec != null && dec.length >= 1) return v; // dokładność 0,1 kg
      if (v.replace(",", "").length >= 6) return v;
      return v === "0" ? k : v + k;
    });
  };
  const save = () => {
    let cid = client ? client.id : "k1";
    if (cid === "new") { cid = "k" + Date.now(); CLIENTS.push({ id: cid, name: client.name, kind: "osoba", plate: "", visits: 1 }); }
    const t = { id: `N${Date.now().toString().slice(-6)}`, ts: Date.now(), client: cid, lines, pay, by: "u2" };
    setSaved(t);
    buzz([18, 50, 18]);
    setTimeout(() => { onSaved(t); onClose(); }, 1250);
  };
  const clients = useMemo(() => {
    const n = q.trim().toLowerCase().replace(/\s/g, "");
    return CLIENTS.filter((c) => !n || c.name.toLowerCase().replace(/\s/g, "").includes(n) || (c.plate || "").toLowerCase().replace(/\s/g, "").includes(n)).sort((a, b) => b.visits - a.visits);
  }, [q]);
  const mats = MATERIALS.filter((m) => !fam || m.metal === fam);

  const variants = { enter: (d) => ({ x: reduce ? 0 : d * 40, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d) => ({ x: reduce ? 0 : d * -40, opacity: 0 }) };

  return (
    <motion.div className="fixed inset-0 z-50 md:grid md:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm hidden md:block" onClick={onClose} />
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 360, damping: 34 }}
        className="relative h-full w-full md:h-[min(860px,92vh)] md:w-[560px] bg-bg md:bg-surface md:rounded-[24px] md:shadow-lift flex flex-col overflow-hidden">
        {/* nagłówek z postępem */}
        <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
          <div className="flex items-center gap-2 h-12">
            <button onClick={() => (step === 0 ? onClose() : to(step - 1))} className="press h-12 w-12 -ml-1 grid place-items-center rounded-full text-muted hover:text-fg hover:bg-surface2" aria-label="Wstecz"><ChevronLeft {...ICON} size={24} /></button>
            <div className="flex-1 text-center"><div className="text-[13px] text-muted">Krok {step + 1} z 4</div><div className="font-semibold">{STEPS[step]}</div></div>
            <button onClick={onClose} className="press h-12 w-12 -mr-1 grid place-items-center rounded-full text-muted hover:text-fg hover:bg-surface2" aria-label="Zamknij"><X {...ICON} size={22} /></button>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">{STEPS.map((s, i) => (
            <div key={s} className="h-1.5 rounded-full bg-surface3 overflow-hidden"><motion.div className="h-full bg-primary" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} /></div>
          ))}</div>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence custom={dir} mode="popLayout" initial={false}>
            <motion.div key={step} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0 flex flex-col">
              {step === 0 && (
                <div className="flex flex-col h-full">
                  <div className="px-4">
                    <div className="relative">
                      <Search {...ICON} size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                      <input autoFocus={typeof window !== "undefined" && window.innerWidth > 768} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nazwisko lub tablica, np. GKS 4F21" className="w-full h-14 rounded-card bg-surface md:bg-surface2 pl-11 pr-4 text-[16px] outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/50" />
                    </div>
                    <div className="text-[13px] text-muted mt-4 mb-2 px-1">{q ? "Wyniki" : "Najczęściej przyjeżdżają"}</div>
                  </div>
                  <div className="flex-1 overflow-y-auto px-4 pb-4 flex flex-col gap-2">
                    {clients.map((c) => (
                      <button key={c.id} onClick={() => { setClient(c); to(1); }} className={cn("press w-full min-h-[64px] rounded-card bg-surface md:bg-surface2 hover:bg-surface2 md:hover:bg-surface3 px-4 flex items-center gap-3.5 text-left", client && client.id === c.id && "ring-2 ring-primary")}>
                        <div className="h-10 w-10 rounded-full bg-surface3 grid place-items-center text-muted shrink-0">{c.kind === "firma" ? <Building2 {...ICON} size={18} /> : <User {...ICON} size={18} />}</div>
                        <div className="flex-1 min-w-0"><div className="text-[16px] font-semibold truncate">{c.name}</div><div className="text-[13px] text-muted tnum">{c.plate} · {c.visits} wizyt</div></div>
                      </button>
                    ))}
                    <button onClick={() => { setClient({ id: "new", name: q || "Nowy klient", kind: "osoba" }); to(1); }} className="press w-full min-h-[64px] rounded-card bg-transparent px-4 flex items-center gap-3.5 text-left text-primary font-semibold">
                      <div className="h-10 w-10 rounded-full bg-primary/15 grid place-items-center shrink-0"><UserPlus {...ICON} size={18} /></div>{q ? `Nowy klient: „${q}”` : "Nowy klient"}
                    </button>
                  </div>
                </div>
              )}
              {step === 1 && (
                <div className="flex flex-col h-full">
                  <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 pb-3">
                    <FilterChip active={!fam} onClick={() => setFam(null)}>Wszystkie</FilterChip>
                    {Object.keys(METALS).map((m) => <MetalChip key={m} metal={m} active={fam === m} onClick={() => setFam(fam === m ? null : m)} />)}
                  </div>
                  <div className="flex-1 overflow-y-auto px-4 pb-4 grid grid-cols-2 gap-2.5 content-start">
                    {mats.map((m, i) => (
                      <motion.button key={m.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }} onClick={() => { setMat(m); to(2); }}
                        className="press relative min-h-[84px] rounded-card bg-surface md:bg-surface2 hover:bg-surface2 md:hover:bg-surface3 p-3.5 text-left overflow-hidden">
                        <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full" style={{ background: METALS[m.metal].color }} />
                        <div className="text-[15px] font-semibold leading-snug pl-1.5">{m.name}</div>
                        <div className="text-[13px] text-muted tnum mt-1.5 pl-1.5">{zl2(m.buy)}/kg</div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}
              {step === 2 && mat && (
                <div className="flex flex-col h-full px-4 pb-3">
                  <div className="flex items-center justify-center gap-2"><MetalChip metal={mat.metal} label={mat.name} size="sm" /><span className="text-[13px] text-muted tnum">{zl2(mat.buy)}/kg</span></div>
                  <div className="flex-1 flex flex-col items-center justify-center min-h-[120px]">
                    <div className="flex items-baseline gap-2"><span className={cn("text-[64px] font-semibold tracking-tight tnum leading-none", !kg && "text-muted/50")}>{kg || "0"}</span><span className="text-2xl text-muted font-medium">kg</span></div>
                    <motion.div key={kgNum} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-[18px] text-primary font-semibold tnum">{zl(kgNum * mat.buy)}</motion.div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"].map((k) => (
                      <motion.button key={k} whileTap={{ scale: 0.94 }} onClick={() => key(k)} className="h-[60px] rounded-card bg-surface md:bg-surface2 hover:bg-surface2 md:hover:bg-surface3 text-[26px] font-medium tnum grid place-items-center" aria-label={k === "del" ? "Usuń cyfrę" : k}>
                        {k === "del" ? <Delete {...ICON} size={24} /> : k}
                      </motion.button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <Button variant="secondary" size="lg" disabled={kgNum <= 0} onClick={() => { if (pushLine()) to(1); }}><Plus size={20} /> <span className="whitespace-nowrap">Metal</span></Button>
                    <Button size="lg" disabled={kgNum <= 0} onClick={() => { if (pushLine()) to(3); }}>Dalej</Button>
                  </div>
                </div>
              )}
              {step === 3 && (
                <div className="flex flex-col h-full">
                  <div className="flex-1 overflow-y-auto px-4">
                    <div className="text-center pt-2">
                      <div className="text-[13px] text-muted">Do wypłaty · {client ? client.name : ""}</div>
                      <div className="text-hero tnum mt-1">{zl(total)}</div>
                      <div className="text-[14px] text-muted mt-1 tnum">{kgShort(lines.reduce((a, l) => a + l.kg, 0))} · {lines.length} {lines.length === 1 ? "pozycja" : lines.length < 5 ? "pozycje" : "pozycji"}</div>
                    </div>
                    <div className="mt-6 flex flex-col gap-2">
                      <AnimatePresence initial={false}>
                        {lines.map((l, i) => { const m = matOf(l.mat); return (
                          <motion.div key={i + l.mat} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="rounded-card bg-surface md:bg-surface2 p-3.5 flex items-center gap-3">
                            <span className="h-3 w-3 rounded-full shrink-0" style={{ background: METALS[m.metal].color }} />
                            <div className="flex-1 min-w-0"><div className="font-medium truncate">{m.name}</div><div className="text-[13px] text-muted tnum">{kgShort(l.kg)} × {zl2(l.price)}</div></div>
                            <div className="font-semibold tnum">{zl(lineValue(l))}</div>
                            <button onClick={() => setLines((L) => L.filter((_, j) => j !== i))} className="press h-10 w-10 grid place-items-center rounded-full text-muted hover:text-danger" aria-label="Usuń pozycję"><Trash2 {...ICON} size={18} /></button>
                          </motion.div>); })}
                      </AnimatePresence>
                      <button onClick={() => to(1)} className="press min-h-[52px] rounded-card text-primary font-semibold flex items-center justify-center gap-2"><Plus size={18} /> Dodaj metal</button>
                    </div>
                    <div className="text-[13px] text-muted mt-4 mb-2 px-1">Płatność</div>
                    <div className="grid grid-cols-3 gap-2 relative">
                      {PAYS.map((p) => (
                        <button key={p.id} onClick={() => { setPay(p.id); buzz(5); }} className="relative h-16 rounded-card bg-surface md:bg-surface2 flex flex-col items-center justify-center gap-1 text-sm font-medium">
                          {pay === p.id && <motion.span layoutId="pay-pill" className="absolute inset-0 rounded-card ring-2 ring-primary bg-primary/10" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                          <p.icon {...ICON} className={cn("relative", pay === p.id ? "text-primary" : "text-muted")} /><span className="relative">{p.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
                    <Button size="lg" className="w-full h-16 text-[17px]" disabled={!lines.length} onClick={save}><Check size={22} strokeWidth={2.4} /> Zapisz przyjęcie · {zl(total)}</Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* mikro-nagroda po zapisie */}
        <AnimatePresence>
          {saved && (
            <motion.div className="absolute inset-0 z-10 bg-bg/95 md:bg-surface/95 backdrop-blur flex flex-col items-center justify-center gap-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="h-28 w-28 rounded-full bg-primary/15 grid place-items-center shadow-glowGreen">
                <svg viewBox="0 0 52 52" className="h-16 w-16"><motion.path d="M14 27 l8 8 l16 -18" fill="none" stroke="rgb(var(--primary))" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.15, ease: "easeOut" }} /></svg>
              </motion.div>
              <motion.div initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }} className="text-center">
                <div className="text-[22px] font-semibold">Zapisano</div>
                <div className="text-muted mt-1 tnum">{zl(total)} · {client ? client.name : ""}</div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
