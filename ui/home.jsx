// SkupOS — pulpit „Dziś”: właściciel (moment pieniądza) i pracownik (szybkie przyjęcie)
import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Scale, Wallet, TrendingUp, ChevronRight, Sparkles, AlertTriangle, Plus, Inbox, Clock, CheckCircle2, Circle, Receipt, Pencil, Banknote, FileText, Printer, User, Building2, Settings2 } from "lucide-react";
import { Sheet as SheetV } from "./sheet.jsx";
import { Card, Label, CountUp, Trend, KpiCard, MetalDot, SectionTitle, EmptyState, Button, Screen, ICON, cn, zl, zlShort, kgShort, pctChange, ago, dayKeysBack, buzz } from "./kit.jsx";
import { L } from "./lib.js";

/* ── Ceny sprzedaży do liczenia zysku ──
   Zysk z przyjęcia = waga × (cena sprzedaży − cena zapłacona). Cena odniesienia = cena sprzedaży z cennika (huta),
   a gdy jej brak — najwyższa WIARYGODNA cena odbiorcy. Ceny odbiorców wyglądające na pomyłkę (np. 45 zł/kg za ołów
   kupowany po 6,50) nie wchodzą do zysku, tylko trafiają do alertu „sprawdź ceny”. */
const p2 = (v) => (+v || 0).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v) => (v != null && v !== "" && !isNaN(+v) ? +v : null);
export const priceIssue = (sell, buy) => { const s = num(sell), b = num(buy); if (s == null || s <= 0 || b == null || b <= 0) return null; if (s > b * 2.5 && s - b > 2) return "high"; if (s < b * 0.7) return "low"; return null; };
const buyerPrice = (b, matId) => num(b && b.prices ? b.prices[matId] : null);
export const refSellPrice = (matId, buyers, mm) => {
  const m = mm[matId] || {}; const s = num(m.sell);
  if (s != null && s > 0 && priceIssue(s, m.buy) !== "high") return s;
  const ok = (buyers || []).map((b) => buyerPrice(b, matId)).filter((p) => p != null && p > 0 && priceIssue(p, m.buy) !== "high");
  return ok.length ? Math.max(...ok) : 0;
};
const bestMixPrice = (matId, buyers, mm) => { const m = mm[matId] || {}; const c = [num(m.sell), ...(buyers || []).map((b) => buyerPrice(b, matId))].filter((p) => p != null && p > 0 && priceIssue(p, m.buy) !== "high"); return c.length ? Math.max(...c) : 0; };
/* tryb: "ref" (cennik — domyślnie), "mix" (każdy metal do najlepszego wiarygodnego odbiorcy), albo konkretny odbiorca */
const lineProfit = (p, buyers, mm, buyer, mode) => {
  const sp = buyer ? (priceIssue(buyerPrice(buyer, p.matId), (mm[p.matId] || {}).buy) === "high" ? 0 : buyerPrice(buyer, p.matId)) : mode === "mix" ? bestMixPrice(p.matId, buyers, mm) : refSellPrice(p.matId, buyers, mm);
  return sp != null && sp > 0 ? L.r2((+p.w || 0) * (sp - (+p.price || 0))) : 0;
};
export const txProfit = (t, buyers, mm, buyer, mode) => L.r2((t.pos || []).reduce((a, p) => a + lineProfit(p, buyers, mm, buyer, mode), 0));
/* lista podejrzanych cen (cennik i odbiorcy) — do alertu na pulpicie */
export const suspiciousPrices = (materials, buyers) => {
  const out = [];
  (materials || []).forEach((m) => {
    const i = priceIssue(m.sell, m.buy); if (i) out.push({ who: "Cennik", m, price: +m.sell, issue: i });
    (buyers || []).forEach((b) => { const p = buyerPrice(b, m.id); const j = priceIssue(p, m.buy); if (j) out.push({ who: b.name, m, price: p, issue: j }); });
  });
  return out;
};

/* Karta przyjęcia: metal • waga • kwota • czas (awatar = pełne kółka kolorów metali, jak w podglądzie v2) */
export function TxCard({ t, onClick, profit, highlight, delay = 0, sub, focus }) {
  const groups = [...new Set((t.pos || []).map((p) => p.g))];
  const main = (t.pos || [])[0] || {};
  const col = (g) => (L.C && L.C[g] ? L.C[g].color : "#5B6770");
  return (
    <motion.button layout initial={{ opacity: 0, y: highlight ? -24 : 10, scale: highlight ? 0.97 : 1 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 30, delay }}
      onClick={onClick} className={cn("press w-full text-left rounded-card bg-surface hover:bg-surface2 shadow-card p-4 flex items-center gap-3.5 border-0 cursor-pointer mb-2.5", highlight && "ring-1 ring-primary/50")}>
      <div className="relative h-11 w-11 shrink-0">
        {groups.slice(0, 3).map((g, i) => <span key={g} className="absolute h-11 w-11 rounded-full" style={{ left: 0, top: 0, background: col(g), opacity: 1 - i * 0.25, transform: `translateX(${i * 5}px) scale(${1 - i * 0.12})`, zIndex: 3 - i, boxShadow: "0 0 0 2px rgb(var(--c-surface))" }} />)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-semibold truncate text-fg">{main.n || "Przyjęcie"}{(t.pos || []).length > 1 && <span className="text-muted font-medium"> +{t.pos.length - 1}</span>}</div>
        <div className="text-[13px] text-muted truncate">{sub || L.supplierName(t)} · {ago(t.ts)}</div>
      </div>
      <div className="text-right shrink-0">
        {focus ? (<>
          <div className="text-[16px] font-semibold tnum text-fg">{zl(focus.val)}</div>
          <div className="text-[13px] text-muted tnum">{kgShort(focus.kg)} · całość {zlShort(L.txTotal(t))}</div>
        </>) : (<>
          <div className="text-[16px] font-semibold tnum text-fg">{zl(L.txTotal(t))}</div>
          <div className="text-[13px] text-muted tnum">{kgShort(L.txMass(t))}{profit != null && profit > 0 ? <span className="text-muted"> · +{zlShort(profit)}</span> : null}</div>
        </>)}
      </div>
    </motion.button>
  );
}

/* świeże przyjęcie (zapisane przed chwilą) wpada na listę podświetlone */
export const isFresh = (t) => Date.now() - (t.created || t.ts || 0) < 25000;

/* Szczegóły przyjęcia w bottom sheet: kwota, pozycje (zysk tylko właściciel), płatność, typ, dokument */
export function TxDetail({ t, onClose, isOwner, buyers, mm, setViewDoc }) {
  const P = t && L.PAY ? L.PAY[t.payment] || L.PAY.gotowka : null;
  const openDoc = (print) => { const x = t; onClose(); setTimeout(() => { setViewDoc(x); if (print && L.drukuj) setTimeout(() => L.drukuj(x.kind === "FPO" ? "a4" : "a4"), 450); }, 160); };
  return (
    <SheetV open={!!t} onClose={onClose} title={t ? `Przyjęcie ${t.no || "(numer po synchronizacji)"}`.trim() : ""}>
      {t && (
        <>
          <div className="text-hero tnum mt-1 text-fg">{L.pln(L.txTotal(t))}</div>
          <div className="text-muted text-sm mt-1">{L.supplierName(t)} · {new Date(t.ts).toLocaleString("pl-PL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</div>
          <div className="mt-5 flex flex-col gap-2">
            {(t.pos || []).map((p, i) => { const pr = isOwner ? lineProfit(p, buyers, mm || {}) : 0; return (
              <div key={i} className="rounded-ctl bg-surface2 p-3.5 flex items-center gap-3">
                <MetalDot g={p.g} size={12} />
                <div className="flex-1 min-w-0"><div className="font-medium truncate text-fg">{p.n}</div><div className="text-[13px] text-muted tnum">{kgShort(+p.w || 0)} × {(+p.price || 0).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł/kg</div></div>
                <div className="text-right"><div className="font-semibold tnum text-fg">{L.pln(L.lineVal(p))}</div>{isOwner && pr > 0 && <div className="text-[12px] text-muted tnum">zysk +{zl(pr)}</div>}</div>
              </div>); })}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <div className="rounded-ctl bg-surface2 p-3.5"><Label>Płatność</Label><div className="mt-1 font-medium flex items-center gap-2 text-fg">{P && <P.icon {...ICON} size={17} />}{P ? P.label : "—"}</div></div>
            <div className="rounded-ctl bg-surface2 p-3.5"><Label>Dokument</Label><div className="mt-1 font-medium flex items-center gap-2 text-fg">{t.kind === "KPO" ? <Building2 {...ICON} size={17} /> : <User {...ICON} size={17} />}{t.kind === "KPO" ? "KPO · firma" : "FPO · osoba"}</div>{t.plate ? <div className="text-[13px] text-muted tnum mt-0.5 truncate">{t.plate}</div> : null}</div>
          </div>
          <div className="mt-5 flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={() => openDoc(false)}><FileText {...ICON} size={18} /> Dokument</Button>
            <Button variant="secondary" className="flex-1" onClick={() => openDoc(true)}><Printer {...ICON} size={18} /> Drukuj / PDF</Button>
          </div>
        </>
      )}
    </SheetV>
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
          <span className={cn("text-[10px] leading-none", i === values.length - 1 ? "text-fg" : "text-muted")}>{i === values.length - 1 ? "dziś" : D[new Date(keys[i] + "T12:00").getDay()]}</span>
        </div>
      ))}
    </div>
  );
}

/* Struktura skupu dziś (wcześniej osobna karta na pulpicie) — teraz w arkuszu szczegółów zysku */
function MetalMixToday({ todayTx }) {
  const by = {};
  todayTx.forEach((t) => (t.pos || []).forEach((p) => { const a = by[p.g] || (by[p.g] = { v: 0, w: 0 }); a.v += L.lineVal(p); a.w += +p.w || 0; }));
  const rows = Object.entries(by).filter(([g]) => L.C && L.C[g]).sort((a, b) => b[1].v - a[1].v);
  const tot = rows.reduce((a, [, r]) => a + r.v, 0) || 1;
  if (!rows.length) return null;
  return (
    <div className="mt-6">
      <div className="text-[13px] font-medium text-muted mb-2">Struktura skupu dziś</div>
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-3">{rows.map(([g, r]) => <div key={g} style={{ width: `${(r.v / tot) * 100}%`, background: L.C[g].color }} />)}</div>
      {rows.map(([g, r]) => (
        <div key={g} className="flex items-center gap-2.5 py-1.5 text-[14px]">
          <MetalDot g={g} /><span className="flex-1 min-w-0 truncate text-fg">{L.C[g].label}</span>
          <span className="text-muted tnum text-[13px]">{kgShort(r.w)}</span><span className="tnum font-semibold text-fg w-24 text-right">{zl(r.v)}</span>
        </div>
      ))}
    </div>
  );
}

/* ─────────── WŁAŚCICIEL ─────────── */
export function OwnerHome({ tx, dispatch, materials, mm, buyers, settings, setSettings, setViewDoc, setTab, controls, newReqCount, Sheet, openIntake, onbLeft = 0, openOnb }) {
  const empty = !(tx || []).length;
  const [profitOpen, setProfitOpen] = useState(false);
  const [det, setDet] = useState(null);
  const [cashOpen, setCashOpen] = useState(false);
  const [goalEdit, setGoalEdit] = useState(false);
  const [goalVal, setGoalVal] = useState(settings && settings.monthGoal ? String(settings.monthGoal) : "");
  const [cashVal, setCashVal] = useState("");
  const keys = dayKeysBack(8); const today = keys[7];
  const byDay = useMemo(() => {
    const m = {}; keys.forEach((k) => (m[k] = { profit: 0, kg: 0, paid: 0, cash: 0, n: 0, profitNow: 0, kgNow: 0 }));
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    tx.forEach((t) => { const k = L.fmtDateKey(t.ts); const d = m[k]; if (!d) return; const pr = txProfit(t, buyers, mm), w = L.txMass(t); d.profit += pr; d.kg += w; d.paid += L.txTotal(t); if (t.payment === "gotowka") d.cash += L.txTotal(t); d.n++;
      const dt = new Date(t.ts); if (dt.getHours() * 60 + dt.getMinutes() <= nowMin) { d.profitNow += pr; d.kgNow += w; } });
    return m;
  }, [tx, buyers, mm, today]);
  const T = byDay[today];
  const prev = keys.slice(0, 7).map((k) => byDay[k]).filter((d) => d.n > 0);
  const avg = (f) => (prev.length ? prev.reduce((a, d) => a + d[f], 0) / prev.length : 0);
  const todayTx = tx.filter((t) => L.fmtDateKey(t.ts) === today).sort((a, b) => b.ts - a.ts);
  const week = keys.slice(1);
  const profit7 = week.reduce((a, k) => a + byDay[k].profit, 0);
  const cashKey = "cash_" + today;
  const cashStart = settings && settings.cashDay === today ? +settings.cashStart || 0 : null;
  const cashNow = cashStart != null ? cashStart - T.cash : null;
  const buyerRows = (buyers || []).map((b) => { let miss = 0; const v = todayTx.reduce((a, t) => a + txProfit(t, buyers, mm, b), 0); todayTx.forEach((t) => (t.pos || []).forEach((p) => { const bp = buyerPrice(b, p.matId); if (bp == null || bp <= 0 || priceIssue(bp, (mm[p.matId] || {}).buy) === "high") miss++; })); return { b, v, miss }; }).sort((a, b) => b.v - a.v);
  const mixProfit = todayTx.reduce((a, t) => a + txProfit(t, buyers, mm, null, "mix"), 0);
  const noPrice = todayTx.reduce((a, t) => a + (t.pos || []).filter((p) => !(refSellPrice(p.matId, buyers, mm) > 0)).length, 0);
  const sus = suspiciousPrices(materials, buyers);
  // miesiąc
  const mk = today.slice(0, 7);
  const W = L.calcWynik(tx, dispatch, materials, (k) => k.slice(0, 7) === mk);
  const d = new Date(); const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const dayN = d.getDate();
  const goal = +(settings && settings.monthGoal) || 0;
  const gp = goal ? Math.min(100, (W.marza / goal) * 100) : 0, tp = (dayN / dim) * 100;
  // alerty tylko gdy wymagają działania
  const alerts = [];
  if (cashNow != null && cashNow < 5000) alerts.push({ tone: "warn", icon: Wallet, text: `W kasie zostało ${zl(cashNow)}. Dowieź gotówkę, zanim zabraknie na wypłaty.`, onClick: () => setCashOpen(true) });
  if (newReqCount > 0) alerts.push({ tone: "warn", icon: Inbox, text: `${newReqCount} ${newReqCount === 1 ? "nowe zgłoszenie klienta czeka" : "nowe zgłoszenia klientów czekają"} na odpowiedź.`, onClick: () => setTab("req") });
  (controls || []).forEach((c) => { const dd = Math.round((new Date(c.date) - new Date(today)) / 864e5); if (dd <= 7) alerts.push({ tone: dd < 0 ? "danger" : "warn", icon: Clock, text: `${c.name}: ${dd < 0 ? `${-dd} dni po terminie` : dd === 0 ? "dziś" : `za ${dd} dni`}.` }); });
  if (sus.length) { const f = sus[0]; alerts.push({ tone: "danger", icon: AlertTriangle, text: `Sprawdź ceny sprzedaży (${sus.length}): ${f.who} — ${f.m.n} ${p2(f.price)} zł/kg przy skupie ${p2(f.m.buy)}. ${f.issue === "high" ? "Wygląda na pomyłkę — nie liczę tego do zysku." : "To poniżej ceny skupu — sprzedaż ze stratą."}`, onClick: () => setTab("mag") }); }
  if (noPrice > 0) alerts.push({ tone: "warn", icon: AlertTriangle, text: `${noPrice} ${noPrice === 1 ? "pozycja" : noPrice < 5 ? "pozycje" : "pozycji"} z dzisiaj bez ceny sprzedaży — zysk jest przez to zaniżony. Uzupełnij cenę huty w Cenniku.`, onClick: () => setTab("cennik") });
  if (!(buyers || []).length && materials.every((m) => !(+m.sell > 0))) alerts.push({ tone: "gold", icon: Sparkles, text: "Dodaj odbiorców i ich ceny w Magazynie, a zobaczysz prawdziwy zysk z każdego przyjęcia.", onClick: () => setTab("mag") });
  const saveGoal = () => { const g = Math.round(parseFloat(String(goalVal).replace(/\s/g, "").replace(",", ".")) || 0); setSettings({ ...settings, monthGoal: g }); setGoalEdit(false); buzz(8); };
  const saveCash = () => { const v = parseFloat(String(cashVal).replace(/\s/g, "").replace(",", ".")); if (isNaN(v)) return; setSettings({ ...settings, cashStart: v, cashDay: today }); setCashOpen(false); buzz(8); };
  return (
    <Screen>
      {onbLeft > 0 && (
        <Card interactive onClick={openOnb} className="mt-5 flex items-center gap-3.5 py-3.5">
          <div className="h-10 w-10 rounded-ctl grid place-items-center shrink-0 bg-primary/15 text-primary"><Settings2 {...ICON} /></div>
          <div className="flex-1 min-w-0"><div className="text-[15px] font-semibold text-fg">Dokończ ustawienia</div><div className="text-[13px] text-muted">{onbLeft === 1 ? "został 1 krok" : `zostały ${onbLeft} kroki`} · dane FPO, cennik, zespół</div></div>
          <ChevronRight size={18} className="text-muted shrink-0" />
        </Card>
      )}
      {empty ? (
        <Card className="mt-5 py-8 px-5 flex flex-col items-center text-center gap-3">
          <div className="h-14 w-14 rounded-card bg-primary/15 text-primary grid place-items-center"><Scale {...ICON} size={26} /></div>
          <div className="text-[20px] font-semibold text-fg leading-tight">Zacznij od pierwszego przyjęcia</div>
          <div className="text-[14px] text-muted max-w-xs leading-snug">Licznik zarobku ruszy od razu po zapisie.</div>
          <Button size="lg" className="mt-1 w-full max-w-xs" onClick={openIntake}><Plus size={20} /> Nowe przyjęcie</Button>
        </Card>
      ) : <>
      {/* HERO: dzisiejszy zysk */}
      <motion.div whileTap={{ scale: 0.99 }} onClick={() => setProfitOpen(true)} className="relative mt-5 cursor-pointer" role="button" aria-label="Zarobisz na dzisiejszym skupie — szczegóły per odbiorca">
        <div className="absolute inset-x-0 -top-8 h-48 rounded-full bg-gold/10 blur-3xl pointer-events-none" />
        <div className="relative rounded-[22px] bg-gradient-to-b from-surface2 to-surface p-5 sm:p-7 shadow-glowGold">
          <div className="flex items-center justify-between"><Label className="text-gold">Zarobisz na dzisiejszym skupie</Label><span className="text-[12px] text-muted flex items-center gap-1">per odbiorca <ChevronRight size={14} /></span></div>
          <div className="text-hero text-gold mt-2"><CountUp value={T.profit} format={zl} duration={1.1} /></div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Trend pct={T.n ? pctChange(T.profitNow, avg("profitNow")) : null} label="vs zwykle o tej porze" />
            <span className="text-[13px] text-muted">{T.n ? `${T.n} ${T.n === 1 ? "przyjęcie" : T.n < 5 ? "przyjęcia" : "przyjęć"} dziś · po sprzedaży` : "Pierwsze przyjęcie dnia jeszcze przed Tobą"}</span>
          </div>
        </div>
      </motion.div>
      {/* 3 KPI */}
      <div className="mt-3 grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KpiCard label="Tonaż dziś" value={T.kg} format={kgShort} trend={T.n ? pctChange(T.kgNow, avg("kgNow")) : null} trendLabel="vs zwykle" spark={week.map((k) => byDay[k].kg)} icon={Scale} onClick={() => setTab("tx")} />
        <KpiCard label={cashNow != null ? "Gotówka w kasie" : "Gotówka dziś"} value={cashNow != null ? cashNow : T.cash} format={zlShort} tone={cashNow != null && cashNow < 5000 ? "warn" : undefined} icon={Wallet} onClick={() => { setCashVal(cashStart != null ? String(cashStart) : ""); setCashOpen(true); }} trend={null} spark={cashNow == null ? week.map((k) => byDay[k].cash) : null} sparkColor="rgb(var(--c-muted))" />
        <div className="col-span-2 lg:col-span-1">
          <Card className="flex flex-col gap-2 h-full">
            <div className="flex items-center justify-between"><Label>Zysk 7 dni</Label><TrendingUp {...ICON} size={18} className="text-muted" /></div>
            <div className="text-kpi tnum text-fg"><CountUp value={profit7} format={zlShort} /></div>
            <WeekBars values={week.map((k) => byDay[k].profit)} keys={week} />
          </Card>
        </div>
      </div>
      {alerts.length > 0 && (
        <>
          <SectionTitle>Do zrobienia</SectionTitle>
          {alerts.slice(0, 4).map((a, i) => (
            <Card key={i} interactive={!!a.onClick} onClick={a.onClick} className="flex items-center gap-3.5 py-3.5 mb-2.5">
              <div className={cn("h-10 w-10 rounded-ctl grid place-items-center shrink-0", a.tone === "danger" ? "bg-danger/15 text-danger" : a.tone === "gold" ? "bg-gold/15 text-gold" : "bg-warn/15 text-warn")}><a.icon {...ICON} /></div>
              <div className="flex-1 text-[14px] leading-snug text-fg">{a.text}</div>
              {a.onClick && <ChevronRight size={18} className="text-muted shrink-0" />}
            </Card>
          ))}
        </>
      )}
      {/* miesiąc: marża + cel (szczegóły w Papierach) */}
      <SectionTitle>Ten miesiąc — ile zarabiam</SectionTitle>
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0" onClick={() => setTab("ksieg")} role="button" style={{ cursor: "pointer" }}>
            <Label>Marża zrealizowana</Label>
            {W.sprzedaz > 0
              ? <div className="text-kpi tnum mt-1" style={{ color: W.marza >= 0 ? "rgb(var(--c-fg))" : "rgb(var(--c-danger))" }}><CountUp value={W.marza} format={zl} /></div>
              : <div className="text-[15px] text-fg mt-1.5 leading-snug">Pojawi się po pierwszym wywozie</div>}
            <div className="text-[13px] text-muted mt-1 tnum">Skup {zlShort(W.skup)} · Sprzedaż {zlShort(W.sprzedaz)}{W.naMagazyn > 0 ? ` · z tego miesiąca niesprzedane ${zlShort(W.naMagazyn)}` : ""}</div>
          </div>
          <button onClick={() => setGoalEdit(!goalEdit)} className="press shrink-0 h-12 px-4 rounded-full bg-surface2 text-muted hover:text-fg text-[13px] font-medium border-0 cursor-pointer inline-flex items-center gap-1.5"><Pencil size={14} />{goal ? "Cel" : "Ustaw cel"}</button>
        </div>
        <AnimatePresence initial={false}>
          {goalEdit && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="flex gap-2 mt-3">
                <input inputMode="numeric" value={goalVal} onChange={(e) => setGoalVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveGoal()} placeholder="Cel marży na miesiąc, np. 150000" className="flex-1 h-12 rounded-ctl bg-surface2 border-0 px-4 text-[16px] text-fg outline-none" style={{ fontFamily: "inherit" }} />
                <Button onClick={saveGoal}>Zapisz</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {goal > 0 && (
          <div className="mt-4">
            <div className="relative h-2.5 rounded-full bg-surface3">
              <motion.div className={cn("h-full rounded-full", gp >= tp ? "bg-gold" : "bg-warn")} initial={{ width: 0 }} animate={{ width: `${gp}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
              <div title="dzień miesiąca" className="absolute -top-1.5 h-5 w-0.5 rounded bg-fg/60" style={{ left: `${tp}%` }} />
            </div>
            <div className="text-[13px] text-muted mt-2 tnum">{Math.round(gp)}% z {zlShort(goal)} · {W.marza >= goal ? "cel zrobiony" : `${gp >= tp ? "przed planem" : "za planem"} · ok. ${zlShort((goal - W.marza) / Math.max(1, dim - dayN + 1))} dziennie`}</div>
          </div>
        )}
      </Card>
      {/* ostatnie przyjęcia */}
      <SectionTitle action={<button onClick={() => setTab("tx")} className="min-h-[48px] -my-3 px-1 text-sm text-primary font-medium flex items-center gap-1 border-0 bg-transparent cursor-pointer">Wszystkie <ChevronRight size={16} /></button>}>Ostatnie przyjęcia</SectionTitle>
      {todayTx.length === 0 ? <Card><EmptyState icon={Scale} title="Plac czeka na pierwsze przyjęcie" sub="Każde przyjęcie pojawi się tu od razu, z zyskiem." /></Card> :
        todayTx.slice(0, 5).map((t, i) => <TxCard key={t.id} t={t} profit={txProfit(t, buyers, mm)} delay={i * 0.04} highlight={i === 0 && isFresh(t)} onClick={() => setDet(t)} />)}
      </>}
      <TxDetail t={det} onClose={() => setDet(null)} isOwner buyers={buyers} mm={mm} setViewDoc={setViewDoc} />
      {/* zysk per odbiorca */}
      <Sheet open={profitOpen} onClose={() => setProfitOpen(false)} title="Zarobisz dziś — per odbiorca">
        <div className="text-[14px] text-muted leading-snug">Ile zarobisz na dzisiejszym towarze, zależnie od tego, komu go sprzedasz.</div>
        <div className="mt-4 rounded-card bg-gold/10 p-4 flex items-center justify-between gap-3">
          <div><div className="text-[13px] text-gold font-medium flex items-center gap-1.5"><Receipt size={15} /> Wg Twojego cennika</div><div className="text-[13px] text-muted mt-0.5">ta liczba jest na pulpicie</div></div>
          <div className="text-kpi text-gold tnum whitespace-nowrap">{zl(T.profit)}</div>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {(buyers || []).length > 0 && (
            <div className="rounded-ctl bg-surface2 p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-surface3 grid place-items-center text-gold"><Sparkles size={16} /></div>
              <div className="flex-1 min-w-0"><div className="font-medium text-fg">Najlepszy miks</div><div className="text-[12px] text-muted">każdy metal tam, gdzie płacą najwięcej</div></div>
              <div className="font-semibold tnum text-fg">{zl(mixProfit)}</div>
            </div>
          )}
          {buyerRows.map(({ b, v, miss }) => (
            <div key={b.id} className="rounded-ctl bg-surface2 p-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-surface3 grid place-items-center text-[13px] font-semibold text-fg">{(b.name || "?").slice(0, 1).toUpperCase()}</div>
              <div className="flex-1 min-w-0"><div className="font-medium truncate text-fg">{b.name}</div><div className="text-[12px] text-muted">{miss ? `${miss} ${miss === 1 ? "pozycja" : miss < 5 ? "pozycje" : "pozycji"} bez wiarygodnej ceny — nie liczone` : "ma ceny dla całego towaru"}</div></div>
              <div className="font-semibold tnum text-fg">{zl(v)}</div>
            </div>
          ))}
          {sus.length > 0 && (
            <div className="rounded-ctl p-3.5 text-[13px] leading-snug" style={{ background: "rgba(239,68,68,.10)", color: "var(--text)" }}>
              <div className="font-semibold mb-1" style={{ color: "var(--red)" }}>Podejrzane ceny — nie liczone do zysku</div>
              {sus.slice(0, 6).map((s, i) => <div key={i} className="tnum">{s.who}: {s.m.n} {p2(s.price)} zł/kg (skup {p2(s.m.buy)})</div>)}
              {sus.length > 6 && <div className="text-muted mt-1">i {sus.length - 6} więcej</div>}
            </div>
          )}
        </div>
        <MetalMixToday todayTx={todayTx} />
        {!(buyers || []).length && <div className="mt-4 text-[13px] text-muted">Nie masz jeszcze odbiorców. Dodasz ich w Magazynie → „Odbiorcy i ich ceny”.</div>}
        <div className="mt-4 text-[13px] text-muted">Zysk = waga × (cena sprzedaży − cena zapłacona). Realizujesz go przy sprzedaży.</div>
      </Sheet>
      {/* stan kasy */}
      <Sheet open={cashOpen} onClose={() => setCashOpen(false)} title="Gotówka w kasie">
        <div className="text-[14px] text-muted leading-snug">Wpisz, ile gotówki było w kasie rano. Apka odejmie każdą wypłatę gotówką i pokaże, ile zostało.</div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-ctl bg-surface2 p-3.5"><Label>Wypłacono dziś</Label><div className="text-[18px] font-semibold tnum mt-1 text-fg">{zl(T.cash)}</div></div>
          <div className="rounded-ctl bg-surface2 p-3.5"><Label>Zostało</Label><div className="text-[18px] font-semibold tnum mt-1 text-fg">{cashNow != null ? zl(cashNow) : "—"}</div></div>
        </div>
        <div className="flex gap-2 mt-4">
          <input inputMode="decimal" value={cashVal} onChange={(e) => setCashVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveCash()} placeholder="Stan kasy rano, np. 40000" className="flex-1 h-12 rounded-ctl bg-surface2 border-0 px-4 text-[16px] text-fg outline-none" style={{ fontFamily: "inherit" }} />
          <Button onClick={saveCash}><Banknote size={18} /> Zapisz</Button>
        </div>
      </Sheet>
    </Screen>
  );
}

/* ─────────── PRACOWNIK (bez cen sprzedaży i marż) ─────────── */
export function WorkerHome({ tx, setViewDoc, openIntake, zadania, setZadania, currentUser, canIntake, setTab, plac }) {
  const [det, setDet] = useState(null);
  const today = L.fmtDateKey(Date.now());
  const todayTx = tx.filter((t) => L.fmtDateKey(t.ts) === today).sort((a, b) => b.ts - a.ts);
  const moje = (zadania || []).filter((z) => z.status !== "done" && (!z.assignee || z.assignee === (currentUser && currentUser.id))).sort((a, b) => (a.due || "9").localeCompare(b.due || "9")).slice(0, 5);
  const done = (id) => { buzz(10); setZadania && setZadania((zadania || []).map((z) => (z.id === id ? { ...z, status: "done", doneAt: Date.now() } : z))); };
  // 7777: powitanie, dopóki ta osoba nie zapisała na tym telefonie pierwszego przyjęcia (znacznik ustawia commitIntake)
  const uidKey = "sk_pierwsze_" + ((currentUser && currentUser.id) || "x");
  // znika też, gdy ta osoba ma już przyjęcia w punkcie (inny telefon), a kierownikowi — gdy punkt w ogóle ma przyjęcia
  const meId = currentUser && currentUser.id, kier = currentUser && currentUser.role === "operator";
  const nowy = useMemo(() => { try { return !!canIntake && !localStorage.getItem(uidKey) && !(kier && tx.length) && !tx.some((t) => t.kto && t.kto === meId); } catch (e) { return false; } }, [uidKey, canIntake, tx, kier, meId]);
  const imie = String((currentUser && currentUser.name) || "").split(" ")[0];
  return (
    <Screen>
      {nowy && (
        <div className="mt-5">
          <div className="text-[22px] font-semibold tracking-tight text-fg leading-tight">Witaj w zespole{imie ? `, ${imie}` : ""}</div>
          <div className="text-[15px] text-muted mt-1 leading-snug">{plac ? "Auto wjeżdża → karta z numerem → ważysz → kasa wypłaca. Numer FPO i wydruk zrobią się same." : "Twoje pierwsze przyjęcie zajmie minutę. Numer FPO i wydruk zrobią się same."}</div>
        </div>
      )}
      {canIntake && (
        <motion.button whileTap={{ scale: 0.98 }} onClick={() => { buzz(8); openIntake(); }} aria-label={plac ? "Nowe auto na placu" : "Rozpocznij przyjęcie"} className="mt-5 w-full rounded-[22px] bg-primary text-onprimary p-6 sm:p-8 flex items-center gap-5 shadow-glowGreen text-left border-0 cursor-pointer">
          <div className="h-16 w-16 rounded-card grid place-items-center shrink-0" style={{ background: "rgba(4,20,13,.14)" }}><Plus size={34} strokeWidth={2.2} /></div>
          <div><div className="text-[24px] sm:text-[28px] font-semibold tracking-tight leading-tight">{plac ? "Nowe auto" : "Nowe przyjęcie"}</div><div className="text-[14px] mt-0.5">{nowy ? "Twoje pierwsze — zacznij tutaj" : plac ? "Tablica → karta → ważenie → kasa" : "Klient → metal → waga → gotowe"}</div></div>
        </motion.button>
      )}
      {!(nowy && !todayTx.length) && <div className="mt-3 grid grid-cols-2 gap-3">
        <Card><Label>Przyjęcia dziś</Label><div className="text-kpi tnum mt-1 text-fg"><CountUp value={todayTx.length} format={(v) => Math.round(v)} /></div></Card>
        <Card><Label>Zważone dziś</Label><div className="text-kpi tnum mt-1 text-fg"><CountUp value={todayTx.reduce((a, t) => a + L.txMass(t), 0)} format={kgShort} /></div></Card>
      </div>}
      <SectionTitle action={<button onClick={() => setTab("zadania")} className="min-h-[48px] -my-3 px-1 text-sm text-primary font-medium flex items-center gap-1 border-0 bg-transparent cursor-pointer">Wszystkie <ChevronRight size={16} /></button>}>Zadania na dziś</SectionTitle>
      {moje.length === 0 ? <Card><EmptyState icon={CheckCircle2} title="Wszystko zrobione" sub="Nowe zadania od szefa pojawią się tutaj." /></Card> :
        moje.map((z) => (
          <Card key={z.id} className="flex items-center gap-3.5 py-3.5 mb-2.5">
            <button onClick={() => done(z.id)} aria-label="Oznacz jako zrobione" className="press h-12 w-12 -m-1 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer text-muted hover:text-primary"><Circle {...ICON} size={24} /></button>
            <div className="flex-1 min-w-0"><div className="text-[15px] text-fg leading-snug">{z.title}</div>{z.due && <div className="text-[12px] text-muted mt-0.5">do {L.dataPL(z.due)}</div>}</div>
          </Card>
        ))}
      {!(nowy && !todayTx.length) && <SectionTitle>Ostatnie przyjęcia</SectionTitle>}
      {todayTx.length === 0 ? (nowy ? null : <Card><EmptyState icon={Scale} title="Jeszcze nikt nie przyjechał" sub={canIntake ? "Przyjęcia z dzisiaj pojawią się tutaj." : null} /></Card>) :
        todayTx.slice(0, 6).map((t, i) => <TxCard key={t.id} t={t} delay={i * 0.04} highlight={i === 0 && isFresh(t)} onClick={() => setDet(t)} />)}
      <TxDetail t={det} onClose={() => setDet(null)} isOwner={false} setViewDoc={setViewDoc} />
    </Screen>
  );
}
