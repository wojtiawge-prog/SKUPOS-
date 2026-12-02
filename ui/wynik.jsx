// SkupOS — Wynik (4444): „ile zarobiłem w tym miesiącu” w 1 sekundę.
// Hero: marża zrealizowana (złoto) + trend m/m; 3 KPI; zysk per odbiorca jako karty; alarm marży jako 1 karta;
// narzędzia (zdrowie marży, notowania, prognozy, kiedy sprzedać) w arkuszach. Liczby z app.js (calcWynik) — bez zmian.
import React from "react";
import { TrendingUp, TrendingDown, ShieldCheck, AlertTriangle, ChevronRight, ChevronLeft, Activity, LineChart, Sparkles, Clock, Factory, Eye } from "lucide-react";
import { Card, Label, CountUp, SectionTitle, ICON, Button, zl, zlShort, kgShort, cn } from "./kit.jsx";

const pct1 = (v) => `${Math.abs(v).toFixed(1).replace(".", ",")}%`;

function Trend({ now, prev, label }) {
  if (!(prev > 0) || !(now != null)) return null;
  const ch = ((now - prev) / prev) * 100;
  const up = ch >= 0;
  const Ic = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[13px] font-semibold tnum", up ? "text-primary" : "text-danger")}>
      <Ic size={15} strokeWidth={2} /> {up ? "+" : "−"}{pct1(ch)} <span className="text-muted font-normal">vs {label}</span>
    </span>
  );
}

function Row({ icon: Ic, title, sub, onClick, tone }) {
  return (
    <button onClick={onClick} className="press w-full flex items-center gap-3 px-3.5 py-3 min-h-[56px] bg-transparent border-0 cursor-pointer text-left">
      <span className={cn("grid place-items-center h-9 w-9 rounded-full shrink-0 bg-surface2", tone || "text-muted")}><Ic {...ICON} size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-fg truncate">{title}</span>
        {sub && <span className="block text-[13px] text-muted truncate">{sub}</span>}
      </span>
      <ChevronRight size={18} className="text-muted shrink-0" />
    </button>
  );
}

export function WynikView({ monthLabel, W, Wprev, prevLabel, buyers, alarm, notCount, onOpen, isCurrent = true, canPrev = false, onPrev, onNext, onToday, pusty = false, onNew, specN = 0 }) {
  const sold = W.sprzedaz > 0;
  const maxB = buyers.length ? Math.max(...buyers.map((b) => Math.abs(b.marza))) || 1 : 1;
  return (
    <div className="px-4 pb-6">
      <header className="pt-6 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-[26px] font-semibold tracking-tight text-fg">Wynik</h1>
          <div className="text-[14px] text-muted mt-0.5 flex items-center gap-2">
            <span>{monthLabel}</span>
            {!isCurrent && <button onClick={onToday} className="press border-0 bg-transparent p-0 cursor-pointer text-[13px] font-semibold text-primary">bieżący</button>}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={onPrev} disabled={!canPrev} aria-label="Poprzedni miesiąc" className="press h-12 w-12 grid place-items-center rounded-full border-0 bg-surface2 text-fg cursor-pointer disabled:opacity-30 disabled:cursor-default"><ChevronLeft size={22} /></button>
          <button onClick={onNext} disabled={isCurrent} aria-label="Następny miesiąc" className="press h-12 w-12 grid place-items-center rounded-full border-0 bg-surface2 text-fg cursor-pointer disabled:opacity-30 disabled:cursor-default"><ChevronRight size={22} /></button>
        </div>
      </header>

      <div className="relative mt-4">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-8 h-48 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative rounded-[20px] bg-gradient-to-b from-surface2 to-surface p-5 shadow-card">
          <Label className="text-gold">Marża zrealizowana</Label>
          {sold ? (
            <>
              <div className="text-[clamp(38px,10vw,52px)] font-semibold tracking-tight tnum mt-1 leading-none" style={{ color: W.marza >= 0 ? "rgb(var(--c-gold))" : "rgb(var(--c-danger))" }}><CountUp value={W.marza} format={zl} /></div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Trend now={W.marza} prev={Wprev.marza} label={prevLabel} />
                <span className="text-[13px] text-muted tnum">{W.sprzedaz > 0 ? `${((W.marza / W.sprzedaz) * 100).toFixed(1).replace(".", ",")}% od sprzedaży` : ""}</span>
              </div>
            </>
          ) : (
            <>
              <div className="text-[20px] font-semibold text-fg mt-2 leading-snug">{isCurrent ? "Pojawi się po pierwszym wywozie" : "W tym miesiącu nie było sprzedaży"}</div>
              {pusty && <div className="text-[14px] text-muted mt-1.5 leading-snug">Najpierw przyjęcia, potem wydanie do huty — marża policzy się sama.</div>}
              {pusty && onNew && <Button className="mt-4 w-full sm:w-auto" onClick={onNew}>Nowe przyjęcie</Button>}
            </>
          )}
        </div>
      </div>

      {!pusty && <div className="grid grid-cols-3 gap-2.5 mt-3">
        {[["Sprzedaż", W.sprzedaz], ["Koszt", W.koszt], ["Niesprzedane", W.naMagazyn]].map(([l, v]) => (
          <Card key={l} className="py-3 px-2.5 min-w-0">
            <Label className="truncate text-[12px]">{l}</Label>
            <div className="text-[15px] font-semibold tnum mt-1 text-fg whitespace-nowrap">{zlShort(v)}</div>
          </Card>
        ))}
      </div>}

      {/* alarm marży: 1 karta, szczegóły w arkuszu */}
      <Card interactive onClick={() => onOpen("alarmy")} className="mt-3 py-3.5" aria-label="Alarm marży — szczegóły">
        <div className="flex items-center gap-3">
          {alarm.n > 0
            ? <AlertTriangle {...ICON} className={alarm.krytyczne ? "text-danger shrink-0" : "text-warn shrink-0"} />
            : <ShieldCheck {...ICON} className="text-primary shrink-0" />}
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold text-fg">{alarm.n > 0 ? `${alarm.n} ${alarm.n === 1 ? "metal" : alarm.n < 5 ? "metale" : "metali"} z niską marżą` : "Marże w normie"}</div>
            <div className="text-[13px] text-muted truncate">{alarm.n > 0 ? alarm.names.join(", ") : `żaden metal poniżej ${alarm.prog}% w cenniku`}</div>
          </div>
          <ChevronRight size={18} className="text-muted shrink-0" />
        </div>
      </Card>

      {!pusty && <SectionTitle>Zysk per odbiorca</SectionTitle>}
      {pusty ? null : buyers.length === 0 ? (
        <Card className="py-4"><div className="text-[14px] text-muted">{isCurrent ? "W tym miesiącu nie było jeszcze wydań do odbiorców." : "W tym miesiącu nie było wydań do odbiorców."}</div></Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {buyers.map((b) => (
            <Card key={b.name} className="py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0"><Factory {...ICON} size={18} className="text-muted shrink-0" /><span className="text-[15px] font-semibold text-fg truncate">{b.name}</span></div>
                <span className="text-[16px] font-semibold tnum whitespace-nowrap" style={{ color: b.marza >= 0 ? "rgb(var(--c-fg))" : "rgb(var(--c-danger))" }}>{b.marza >= 0 ? "+" : ""}{zlShort(b.marza)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-surface2 overflow-hidden mt-2.5" aria-hidden><div className="h-full rounded-full" style={{ width: `${Math.max(2, (Math.abs(b.marza) / maxB) * 100)}%`, background: b.marza >= 0 ? "rgb(var(--c-primary))" : "rgb(var(--c-danger))" }} /></div>
              <div className="text-[12.5px] text-muted mt-1.5 tnum">{kgShort(b.masa)} · sprzedaż {zlShort(b.sprzedaz)}</div>
            </Card>
          ))}
        </div>
      )}

      <SectionTitle>Narzędzia</SectionTitle>
      <Card className="p-1">
        <Row icon={Activity} title="Zdrowie marży" sub="każdy metal z cennika i progi alarmu" onClick={() => onOpen("alarmy")} />
        <div style={{ height: 1, background: "var(--line)", margin: "0 14px" }} />
        <Row icon={LineChart} title="Notowania" sub={notCount ? `${notCount} ${notCount === 1 ? "metal" : notCount < 5 ? "metale" : "metali"} śledzonych` : "wpisz ceny z giełdy lub huty"} onClick={() => onOpen("notowania")} />
        <div style={{ height: 1, background: "var(--line)", margin: "0 14px" }} />
        <Row icon={Sparkles} title="Prognozy AI" sub="kierunek cen na 2–4 tygodnie" onClick={() => onOpen("predykcje")} />
        <div style={{ height: 1, background: "var(--line)", margin: "0 14px" }} />
        <Row icon={Clock} title="Kiedy sprzedać" sub="co z zapasu sprzedać teraz" onClick={() => onOpen("sygnaly")} />
        <div style={{ height: 1, background: "var(--line)", margin: "0 14px" }} />
        <Row icon={Eye} title="Ceny specjalne" sub={specN ? `${specN} ${specN === 1 ? "pozycja" : specN < 5 ? "pozycje" : "pozycji"} w 30 dni — kto, komu, ile` : "kto kupił drożej niż cennik i komu"} onClick={() => onOpen("specjalne")} />
      </Card>
    </div>
  );
}
