// SkupOS v2 — ekrany: Pulpit (właściciel / pracownik), Transakcje, Portal klienta, placeholdery
import React, { useMemo, useState } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { Scale, Wallet, TrendingUp, ReceiptText, Plus, ChevronRight, AlertTriangle, Truck, ClipboardCheck, FileText, Download, Search, Banknote, CreditCard, Smartphone, Hammer, ArrowUpRight, Sparkles } from "lucide-react";
import { Card, Label, CountUp, Trend, Sparkline, KpiCard, MetalChip, FilterChip, Sheet, EmptyState, Screen, SectionTitle, Button, ICON, cn } from "./ui.jsx";
import { COMPANY, METALS, MATERIALS, BUYERS, CLIENTS, TEAM, CASH_START, PORTAL_CLIENT, matOf, lineValue, txTotal, txKg, bestBuyer, lineProfit, zl, zl2, zlShort, kgShort, dayKey, timeHM, ago, pctChange } from "./data.js";

const clientOf = (id) => CLIENTS.find((c) => c.id === id) || { name: "Klient" };
const PAY = { gotowka: { label: "Gotówka", icon: Banknote }, blik: { label: "BLIK", icon: Smartphone }, przelew: { label: "Przelew", icon: CreditCard } };
const daysBack = (n) => { const out = []; const d = new Date(); for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push(dayKey(x.getTime())); } return out; };
const txProfit = (t, buyer) => t.lines.reduce((a, l) => a + lineProfit(l, buyer), 0);
const metalsOf = (t) => [...new Set(t.lines.map((l) => matOf(l.mat).metal))];

const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Dobrej nocy" : h < 12 ? "Dzień dobry" : h < 18 ? "Cześć" : "Dobry wieczór"; };
const todayLabel = () => new Date().toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" });

function Header({ title, sub, right }) {
  return (
    <div className="flex items-start justify-between gap-4 pt-2 md:pt-4">
      <div className="min-w-0">
        <div className="text-[13px] text-muted capitalize">{sub}</div>
        <h1 className="text-[26px] md:text-[30px] font-semibold tracking-tight leading-tight truncate">{title}</h1>
      </div>
      {right}
    </div>
  );
}

/* Karta przyjęcia: metal • waga • kwota • czas */
export function TxCard({ t, onClick, showProfit, highlight, asClient }) {
  const c = clientOf(t.client);
  const ms = metalsOf(t);
  const main = matOf(t.lines[0].mat);
  return (
    <motion.button layout initial={highlight ? { opacity: 0, y: -24, scale: 0.97 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 30 }}
      onClick={onClick} className={cn("press w-full text-left rounded-card bg-surface hover:bg-surface2 shadow-card p-4 flex items-center gap-3.5", highlight && "ring-1 ring-primary/50")}>
      <div className="relative h-11 w-11 shrink-0">
        {ms.slice(0, 3).map((m, i) => <span key={m} className="absolute h-11 w-11 rounded-full" style={{ background: `${METALS[m].color}`, opacity: 1 - i * 0.25, transform: `translateX(${i * 5}px) scale(${1 - i * 0.12})`, zIndex: 3 - i, boxShadow: "0 0 0 2px rgb(var(--surface))" }} />)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2"><span className="text-[15px] font-semibold truncate">{main.name}{t.lines.length > 1 && <span className="text-muted font-medium"> +{t.lines.length - 1}</span>}</span></div>
        <div className="text-[13px] text-muted truncate">{asClient ? t.id : c.name} · {ago(t.ts)}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-[16px] font-semibold tnum">{zl(txTotal(t))}</div>
        <div className="text-[13px] text-muted tnum">{kgShort(txKg(t))}{showProfit ? <span className="text-gold"> · +{zlShort(txProfit(t))}</span> : null}</div>
      </div>
    </motion.button>
  );
}

export function TxDetail({ t, onClose, role }) {
  if (!t) return <Sheet open={false} onClose={onClose} title="" />;
  const c = clientOf(t.client), owner = role === "wlasciciel", P = PAY[t.pay];
  return (
    <Sheet open={!!t} onClose={onClose} title={`Przyjęcie ${t.id}`}>
      <div className="text-hero tnum mt-1">{zl(txTotal(t))}</div>
      <div className="text-muted text-sm mt-1">{c.name} · {new Date(t.ts).toLocaleString("pl-PL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</div>
      <div className="mt-5 flex flex-col gap-2">
        {t.lines.map((l, i) => { const m = matOf(l.mat); return (
          <div key={i} className="rounded-ctl bg-surface2 p-3.5 flex items-center gap-3">
            <span className="h-3 w-3 rounded-full" style={{ background: METALS[m.metal].color }} />
            <div className="flex-1 min-w-0"><div className="font-medium truncate">{m.name}</div><div className="text-[13px] text-muted tnum">{kgShort(l.kg)} × {zl2(l.price)}/kg</div></div>
            <div className="text-right"><div className="font-semibold tnum">{zl(lineValue(l))}</div>{owner && <div className="text-[12px] text-gold tnum">zysk +{zl(lineProfit(l))}</div>}</div>
          </div>); })}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <div className="rounded-ctl bg-surface2 p-3.5"><Label>Płatność</Label><div className="mt-1 font-medium flex items-center gap-2"><P.icon {...ICON} size={17} />{P.label}</div></div>
        <div className="rounded-ctl bg-surface2 p-3.5"><Label>Przyjął</Label><div className="mt-1 font-medium">{(TEAM.find((u) => u.id === t.by) || {}).name}</div></div>
      </div>
      <div className="mt-5 flex gap-2.5"><Button variant="secondary" className="flex-1"><FileText {...ICON} size={18} /> Dokument</Button><Button variant="secondary" className="flex-1"><Download {...ICON} size={18} /> PDF</Button></div>
    </Sheet>
  );
}

/* ─────────── PULPIT WŁAŚCICIELA ─────────── */
export function OwnerDashboard({ tx, openTx, go, newId }) {
  const [profitOpen, setProfitOpen] = useState(false);
  const keys = daysBack(7), today = keys[6];
  const byDay = useMemo(() => {
    const m = {}; keys.forEach((k) => (m[k] = { profit: 0, kg: 0, paid: 0, cash: 0, n: 0 }));
    tx.forEach((t) => { const k = dayKey(t.ts); if (!m[k]) return; m[k].profit += txProfit(t); m[k].kg += txKg(t); m[k].paid += txTotal(t); if (t.pay === "gotowka") m[k].cash += txTotal(t); m[k].n++; });
    return m;
  }, [tx]);
  const T = byDay[today];
  const prev = keys.slice(0, 6).map((k) => byDay[k]).filter((d) => d.n > 0);
  const avg = (f) => (prev.length ? prev.reduce((a, d) => a + d[f], 0) / prev.length : 0);
  const cash = CASH_START - T.cash;
  const todayTx = tx.filter((t) => dayKey(t.ts) === today);
  const profit7 = keys.reduce((a, k) => a + byDay[k].profit, 0);
  const buyerProfit = BUYERS.map((b) => ({ b, v: todayTx.reduce((a, t) => a + txProfit(t, b), 0) })).sort((a, b) => b.v - a.v);
  const mix = todayTx.reduce((a, t) => a + txProfit(t), 0);
  const alerts = [];
  if (cash < 15000) alerts.push({ tone: "warn", icon: Wallet, text: `W kasie zostało ${zl(cash)}. Dowieź gotówkę przed popołudniem.` });
  const stenaCu = BUYERS[0].prices.cu1, scrapCu = BUYERS[2].prices.cu1;
  if (scrapCu > stenaCu) alerts.push({ tone: "gold", icon: TrendingUp, text: `Miedź błyszcząca: Scrap-Trans płaci ${zl2(scrapCu)}/kg — o ${zl2(scrapCu - stenaCu)} więcej niż Stena.` });
  return (
    <Screen className="pb-6">
      <Header sub={todayLabel()} title={`${greeting()}, Wojciech`} />
      {/* HERO: dzisiejszy zysk (złoto) */}
      <motion.div whileTap={{ scale: 0.99 }} onClick={() => setProfitOpen(true)} className="relative mt-5 cursor-pointer">
        <div className="absolute -inset-x-6 -top-6 h-48 rounded-full bg-gold/10 blur-3xl pointer-events-none" />
        <div className="relative rounded-[22px] bg-gradient-to-b from-surface2 to-surface p-5 md:p-7 shadow-glowGold">
          <div className="flex items-center justify-between"><Label className="text-gold/90">Dzisiejszy zysk</Label><span className="text-[12px] text-muted flex items-center gap-1">per odbiorca <ChevronRight size={14} /></span></div>
          <div className="text-hero text-gold mt-2"><CountUp value={mix} format={(v) => zl(v)} duration={1.1} /></div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Trend pct={pctChange(mix, avg("profit"))} label="vs średni dzień" />
            <span className="text-[13px] text-muted">{T.n} przyjęć · do zarobienia przy sprzedaży</span>
          </div>
        </div>
      </motion.div>
      {/* 3 KPI */}
      <div className="mt-4 grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KpiCard label="Tonaż dziś" value={T.kg} format={kgShort} trend={pctChange(T.kg, avg("kg"))} trendLabel="vs średnia" spark={keys.map((k) => byDay[k].kg)} icon={Scale} onClick={() => go("transakcje")} />
        <KpiCard label="Gotówka w kasie" value={cash} format={zlShort} trend={null} spark={keys.map((k) => CASH_START - byDay[k].cash)} sparkColor={cash < 15000 ? "rgb(var(--warn))" : undefined} icon={Wallet} />
        <div className="col-span-2 lg:col-span-1">
          <Card className="flex flex-col gap-2 h-full">
            <div className="flex items-center justify-between"><Label>Zysk 7 dni</Label><TrendingUp {...ICON} size={18} className="text-muted" /></div>
            <div className="text-kpi tnum"><CountUp value={profit7} format={zlShort} /></div>
            <WeekBars values={keys.map((k) => byDay[k].profit)} keys={keys} />
          </Card>
        </div>
      </div>
      {alerts.length > 0 && (
        <>
          <SectionTitle>Do zrobienia</SectionTitle>
          <div className="flex flex-col gap-2.5">{alerts.map((a, i) => (
            <Card key={i} className="flex items-center gap-3.5 py-3.5">
              <div className={cn("h-10 w-10 rounded-ctl grid place-items-center shrink-0", a.tone === "warn" ? "bg-warn/15 text-warn" : "bg-gold/15 text-gold")}><a.icon {...ICON} /></div>
              <div className="flex-1 text-[14px] leading-snug">{a.text}</div>
            </Card>))}</div>
        </>
      )}
      <SectionTitle action={<button onClick={() => go("transakcje")} className="text-sm text-primary font-medium flex items-center gap-1">Wszystkie <ChevronRight size={16} /></button>}>Ostatnie przyjęcia</SectionTitle>
      {todayTx.length === 0 ? <Card><EmptyState icon={Scale} title="Plac czeka na pierwsze przyjęcie dnia" /></Card> :
        <LayoutGroup><div className="flex flex-col gap-2.5">{todayTx.slice(0, 5).map((t) => <TxCard key={t.id} t={t} showProfit onClick={() => openTx(t)} highlight={t.id === newId} />)}</div></LayoutGroup>}
      <Sheet open={profitOpen} onClose={() => setProfitOpen(false)} title="Zysk dziś per odbiorca">
        <div className="text-[14px] text-muted">Ile zarobisz na dzisiejszym towarze, zależnie od tego, komu go sprzedasz.</div>
        <div className="mt-4 rounded-card bg-gold/10 p-4 flex items-center justify-between">
          <div><div className="text-[13px] text-gold font-medium flex items-center gap-1.5"><Sparkles size={15} /> Najlepszy miks</div><div className="text-[13px] text-muted mt-0.5">każdy metal do tego, kto płaci najwięcej</div></div>
          <div className="text-kpi text-gold tnum whitespace-nowrap">{zl(mix)}</div>
        </div>
        <div className="mt-3 flex flex-col gap-2">{buyerProfit.map(({ b, v }, i) => (
          <div key={b.id} className="rounded-ctl bg-surface2 p-3.5 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-surface3 grid place-items-center text-[13px] font-semibold">{i + 1}</div>
            <div className="flex-1 min-w-0"><div className="font-medium truncate">{b.name}</div><div className="text-[12px] text-muted">{i === 0 ? "najlepszy pojedynczy odbiorca" : `${zl(buyerProfit[0].v - v)} mniej niż ${buyerProfit[0].b.short}`}</div></div>
            <div className="font-semibold tnum">{zl(v)}</div>
          </div>))}</div>
        <div className="mt-5 text-[13px] text-muted">Zysk = waga × (cena odbiorcy − cena skupu). Zrealizujesz go przy sprzedaży.</div>
      </Sheet>
    </Screen>
  );
}

function WeekBars({ values, keys }) {
  const max = Math.max(1, ...values);
  const D = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "Sb"];
  return (
    <div className="flex items-end gap-1.5 h-12 mt-1">
      {values.map((v, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
          <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.15 + i * 0.05, type: "spring", stiffness: 260, damping: 26 }} style={{ height: `${Math.max(6, (v / max) * 100)}%`, transformOrigin: "bottom" }}
            className={cn("w-full rounded-[5px]", i === values.length - 1 ? "bg-gold" : "bg-gold/30")} />
          <span className={cn("text-[10px]", i === values.length - 1 ? "text-fg" : "text-muted")}>{i === values.length - 1 ? "dziś" : D[new Date(keys[i] + "T12:00").getDay()]}</span>
        </div>
      ))}
    </div>
  );
}

/* ─────────── PULPIT PRACOWNIKA (bez cen sprzedaży i marż) ─────────── */
export function WorkerDashboard({ tx, openTx, openNew, newId }) {
  const today = dayKey(Date.now());
  const mine = tx.filter((t) => dayKey(t.ts) === today);
  const [done, setDone] = useState({});
  const TASKS = [
    { id: "t1", icon: Truck, text: "Wywóz stali do Steny o 13:00 — przygotuj ok. 6 t" },
    { id: "t2", icon: ClipboardCheck, text: "Ważenie kontrolne wagi (odważnik 20 kg)" },
    { id: "t3", icon: FileText, text: "Kaszub-Bud: podpisany KPO do segregatora" },
  ];
  return (
    <Screen className="pb-6">
      <Header sub={todayLabel()} title={`${greeting()}, Karolina`} />
      <motion.button whileTap={{ scale: 0.98 }} onClick={openNew} className="mt-5 w-full rounded-[22px] bg-primary text-[#04140d] p-6 md:p-8 flex items-center gap-5 shadow-glowGreen text-left">
        <div className="h-16 w-16 rounded-card bg-[#04140d]/15 grid place-items-center shrink-0"><Plus size={34} strokeWidth={2.2} /></div>
        <div><div className="text-[24px] md:text-[28px] font-semibold tracking-tight">Nowe przyjęcie</div><div className="text-[14px] opacity-75 mt-0.5">Klient → metal → waga → gotowe</div></div>
      </motion.button>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Card><Label>Przyjęcia dziś</Label><div className="text-kpi tnum mt-1"><CountUp value={mine.length} format={(v) => Math.round(v)} /></div></Card>
        <Card><Label>Zważone dziś</Label><div className="text-kpi tnum mt-1"><CountUp value={mine.reduce((a, t) => a + txKg(t), 0)} format={kgShort} /></div></Card>
      </div>
      <SectionTitle>Zadania na dziś</SectionTitle>
      <div className="flex flex-col gap-2.5">{TASKS.map((t) => (
        <button key={t.id} onClick={() => setDone((d) => ({ ...d, [t.id]: !d[t.id] }))} className="press w-full text-left rounded-card bg-surface hover:bg-surface2 shadow-card p-4 flex items-center gap-3.5 min-h-[56px]">
          <span className={cn("h-7 w-7 rounded-full grid place-items-center shrink-0 transition-colors", done[t.id] ? "bg-primary text-[#04140d]" : "bg-surface3 text-muted")}>{done[t.id] ? "✓" : <t.icon size={15} />}</span>
          <span className={cn("flex-1 text-[15px]", done[t.id] && "line-through text-muted")}>{t.text}</span>
        </button>))}</div>
      <SectionTitle>Ostatnie przyjęcia</SectionTitle>
      {mine.length === 0 ? <Card><EmptyState icon={Scale} title="Jeszcze nikt nie przyjechał" action="Dodaj pierwsze przyjęcie" onAction={openNew} /></Card> :
        <div className="flex flex-col gap-2.5">{mine.slice(0, 6).map((t) => <TxCard key={t.id} t={t} onClick={() => openTx(t)} highlight={t.id === newId} />)}</div>}
    </Screen>
  );
}

/* ─────────── TRANSAKCJE: karty + filtry jako chipy ─────────── */
export function Transactions({ tx, openTx, role, clientFilter, setClientFilter, newId }) {
  const [period, setPeriod] = useState("7");
  const [metal, setMetal] = useState(null);
  const [q, setQ] = useState("");
  const owner = role === "wlasciciel";
  const from = period === "1" ? dayKey(Date.now()) : daysBack(+period)[0];
  const list = tx.filter((t) => dayKey(t.ts) >= from && (!metal || metalsOf(t).includes(metal)) && (!clientFilter || t.client === clientFilter) &&
    (!q || clientOf(t.client).name.toLowerCase().includes(q.toLowerCase()) || t.id.toLowerCase().includes(q.toLowerCase())));
  const groups = [];
  list.forEach((t) => { const k = dayKey(t.ts); let g = groups[groups.length - 1]; if (!g || g.k !== k) groups.push((g = { k, items: [] })); g.items.push(t); });
  const sum = list.reduce((a, t) => a + txTotal(t), 0), kgs = list.reduce((a, t) => a + txKg(t), 0);
  const dLabel = (k) => { const t = dayKey(Date.now()), y = daysBack(2)[0]; return k === t ? "Dziś" : k === y ? "Wczoraj" : new Date(k + "T12:00").toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" }); };
  return (
    <Screen className="pb-6">
      <Header sub={COMPANY.name} title="Przyjęcia" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Card className="py-3.5"><Label>Wypłacono</Label><div className="text-kpi tnum mt-1"><CountUp value={sum} format={zlShort} /></div></Card>
        <Card className="py-3.5"><Label>Zważono</Label><div className="text-kpi tnum mt-1"><CountUp value={kgs} format={kgShort} /></div></Card>
      </div>
      <div className="mt-4 relative">
        <Search {...ICON} size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Klient lub nr przyjęcia" className="w-full h-12 rounded-ctl bg-surface pl-11 pr-4 outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/50" />
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
        {[["1", "Dziś"], ["7", "7 dni"], ["14", "14 dni"]].map(([k, l]) => <FilterChip key={k} active={period === k} onClick={() => setPeriod(k)}>{l}</FilterChip>)}
        <span className="w-px bg-surface3 mx-1 shrink-0" />
        {Object.keys(METALS).map((m) => <MetalChip key={m} metal={m} active={metal === m} onClick={() => setMetal(metal === m ? null : m)} />)}
      </div>
      {clientFilter && <div className="mt-3"><FilterChip active onClick={() => setClientFilter(null)}>{clientOf(clientFilter).name} ✕</FilterChip></div>}
      {groups.length === 0 ? <Card className="mt-5"><EmptyState icon={ReceiptText} title="Brak przyjęć dla tych filtrów" /></Card> :
        groups.map((g) => (
          <div key={g.k}>
            <div className="flex items-baseline justify-between mt-7 mb-2.5 px-1">
              <div className="text-[15px] font-semibold capitalize">{dLabel(g.k)}</div>
              <div className="text-[13px] text-muted tnum">{zlShort(g.items.reduce((a, t) => a + txTotal(t), 0))} · {kgShort(g.items.reduce((a, t) => a + txKg(t), 0))}</div>
            </div>
            <div className="flex flex-col gap-2.5">{g.items.map((t) => <TxCard key={t.id} t={t} showProfit={owner} onClick={() => openTx(t)} highlight={t.id === newId} />)}</div>
          </div>
        ))}
    </Screen>
  );
}

/* ─────────── PORTAL KLIENTA ─────────── */
export function ClientPortal({ tx, openTx, route }) {
  const c = clientOf(PORTAL_CLIENT);
  const mine = tx.filter((t) => t.client === PORTAL_CLIENT);
  const month = mine.filter((t) => new Date(t.ts).getMonth() === new Date().getMonth());
  const earned = month.reduce((a, t) => a + txTotal(t), 0);
  const DOCS = mine.slice(0, 6).map((t) => ({ id: t.id, name: `Dowód przyjęcia ${t.id}`, date: new Date(t.ts).toLocaleDateString("pl-PL") }));
  return (
    <Screen className="pb-6">
      <Header sub={COMPANY.name} title={route === "dokumenty" ? "Dokumenty" : route === "dostawy" ? "Twoje dostawy" : "Twoje rozliczenia"} />
      {route === "rozliczenia" && (
        <>
          <div className="relative mt-5">
            <div className="absolute -inset-x-6 -top-6 h-40 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
            <div className="relative rounded-[22px] bg-gradient-to-b from-surface2 to-surface p-5 md:p-7 shadow-glowGreen">
              <Label>Zarobione w tym miesiącu</Label>
              <div className="text-hero text-primary mt-2"><CountUp value={earned} format={zl} /></div>
              <div className="mt-3 text-[13px] text-muted">{month.length} dostaw · saldo do rozliczenia: <span className="text-fg font-medium">0 zł</span> · wszystko wypłacone</div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Card><Label>Dostarczone</Label><div className="text-kpi tnum mt-1">{kgShort(month.reduce((a, t) => a + txKg(t), 0))}</div></Card>
            <Card><Label>Ostatnia wizyta</Label><div className="text-kpi mt-1">{mine[0] ? ago(mine[0].ts) : "—"}</div></Card>
          </div>
        </>
      )}
      {route !== "dokumenty" && (
        <>
          <SectionTitle>Ostatnie dostawy</SectionTitle>
          <div className="flex flex-col gap-2.5">{mine.slice(0, route === "dostawy" ? 30 : 4).map((t) => <TxCard key={t.id} t={t} asClient onClick={() => openTx(t)} />)}</div>
        </>
      )}
      {route !== "dostawy" && (
        <>
          <SectionTitle>Dokumenty do pobrania</SectionTitle>
          <div className="flex flex-col gap-2.5">{DOCS.slice(0, route === "dokumenty" ? 20 : 3).map((d) => (
            <Card key={d.id} interactive className="flex items-center gap-3.5 py-3.5">
              <div className="h-10 w-10 rounded-ctl bg-surface2 grid place-items-center text-muted"><FileText {...ICON} /></div>
              <div className="flex-1 min-w-0"><div className="text-[15px] font-medium truncate">{d.name}</div><div className="text-[13px] text-muted">{d.date} · PDF</div></div>
              <Download {...ICON} size={18} className="text-muted" />
            </Card>))}</div>
        </>
      )}
    </Screen>
  );
}

/* Ekrany jeszcze w starym wyglądzie */
export function Placeholder({ title }) {
  return (
    <Screen className="pb-6">
      <Header sub={COMPANY.name} title={title} />
      <Card className="mt-6"><div className="flex flex-col items-center text-center py-10 px-6 gap-4">
        <div className="h-14 w-14 rounded-card bg-surface2 grid place-items-center text-muted"><Hammer {...ICON} size={26} /></div>
        <div className="text-[15px] font-medium">Ten ekran przechodzi na nowy wygląd</div>
        <div className="text-[14px] text-muted max-w-sm">Na razie działa w klasycznej wersji SkupOS.</div>
        <a href="../" className="press inline-flex items-center gap-2 h-12 px-5 rounded-ctl bg-surface2 hover:bg-surface3 font-semibold">Otwórz wersję klasyczną <ArrowUpRight size={18} /></a>
      </div></Card>
    </Screen>
  );
}
