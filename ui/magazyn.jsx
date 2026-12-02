// SkupOS — Magazyn (3333): 1 liczba hero („Na placu”) + 2 KPI, metale jako karty, szczegóły w arkuszach.
// Liczby przychodzą policzone z app.js (Magazyn) — tu tylko wygląd. Pracownik: zero złota i zero cen sprzedaży.
import React, { useState } from "react";
import { Truck, Factory, ChevronRight, ChevronDown, X, AlertTriangle, Route } from "lucide-react";
import { Card, Label, Button, CountUp, SectionTitle, EmptyState, ICON, zl, zlShort, kgShort, matColor, cn } from "./kit.jsx";
import { Sheet } from "./sheet.jsx";
import { L } from "./lib.js";

const LIST_TOP = 6; // tyle metali na wejściu; reszta po „Pokaż wszystkie” (ekran ≤ ~1,5 przewinięcia na 390 px)
const zlKg = (v) => `${(Math.round((v || 0) * 100) / 100).toFixed(2).replace(".", ",")} zł/kg`;
const pct = (v) => `${Math.round(v)}%`;

function Bar({ value, color }) {
  return (
    <div className="h-1.5 rounded-full bg-surface2 overflow-hidden mt-2.5" aria-hidden>
      <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

function ReadyKpi({ ready, onClick }) {
  const groups = [["Stal", ready.stal], ["Kolorowe", ready.kolor]].filter(([, g]) => g.mass > 0);
  const full = groups.filter(([, g]) => g.fill >= 90).map(([n]) => n);
  const main = !groups.length ? "Pusto" : full.length === groups.length ? (groups.length > 1 ? "Wszystko" : full[0]) : full.length ? full[0] : "Jeszcze nie";
  const wait = groups.filter(([, g]) => g.fill < 90).sort((a, b) => b[1].fill - a[1].fill)[0]; // najbliżej pełnego auta
  const sub = !groups.length ? "brak towaru" : wait ? `${wait[0].toLowerCase()}: ${pct(wait[1].fill)} auta` : "pełne auto — jedź";
  return (
    <Card interactive onClick={onClick} className="py-3.5 min-w-0" aria-label="Gotowe do wywozu — kiedy wywozić">
      <div className="flex items-center justify-between gap-2"><Label className="truncate">Do wywozu</Label><Route {...ICON} size={18} className="text-muted shrink-0" /></div>
      <div className={cn("text-[20px] font-semibold mt-1 truncate", full.length ? "text-primary" : "text-fg")}>{main}</div>
      <div className="text-[12.5px] text-muted mt-0.5 tnum truncate">{sub}</div>
    </Card>
  );
}

export function MagazynView({ isOwner, rows, totMass, totCost, totSell, profit, bezCeny, minus, ready, recent, wydaneDzis, onWydaj, onDelDisp, buyersCount, onBuyers, konsolidacja, dispatchFor, onNew }) {
  const [all, setAll] = useState(false);
  const [mat, setMat] = useState(null); // otwarty arkusz metalu
  const [kiedy, setKiedy] = useState(false); // arkusz „Kiedy wywozić”
  const maxCost = rows.length ? Math.max(...rows.map((m) => m.st * m.buy)) : 1;
  const shown = all ? rows : rows.slice(0, LIST_TOP);
  const sel = mat && rows.find((m) => m.id === mat);
  // 7777: pusta firma — bez hero „0 kg” i zer: 1 zdanie + 1 przycisk
  if (!rows.length && !minus.length && !(recent || []).length) return (
    <div className="px-4 pb-6">
      <header className="pt-6"><h1 className="m-0 text-[26px] font-semibold tracking-tight text-fg">Magazyn</h1></header>
      <Card className="mt-5"><EmptyState icon={Truck} title="Plac jest pusty" sub="Stany policzą się same z przyjęć — bez ręcznego wpisywania." action={onNew ? "Nowe przyjęcie" : null} onAction={onNew} /></Card>
    </div>
  );

  return (
    <div className="px-4 pb-6">
      <header className="pt-6 flex items-center justify-between gap-3">
        <h1 className="m-0 text-[26px] font-semibold tracking-tight text-fg">Magazyn</h1>
        <Button onClick={() => onWydaj()} aria-label="Wydaj towar do odbiorcy"><Truck {...ICON} /> Wydaj</Button>
      </header>

      {/* hero: masa na placu — biel, nie złoto (to nie pieniądze) */}
      <div className="rounded-[20px] bg-gradient-to-b from-surface2 to-surface p-5 shadow-card mt-4">
        <Label>Na placu</Label>
        <div className="text-[clamp(38px,10vw,52px)] font-semibold tracking-tight tnum mt-1 leading-none text-fg"><CountUp value={totMass} format={kgShort} /></div>
        <div className="text-[13px] text-muted mt-2 tnum">{rows.length} {rows.length === 1 ? "materiał" : rows.length < 5 && rows.length > 0 ? "materiały" : "materiałów"} · kupione za {zlShort(totCost)}</div>
        {isOwner && totSell > 0 && <div className="text-[13px] text-muted mt-0.5 tnum">sprzedasz za {zlShort(totSell)}</div>}
      </div>

      <div className="grid grid-cols-2 gap-3 mt-3">
        {isOwner ? (
          <Card className="py-3.5 min-w-0">
            <Label className="text-gold truncate">Zysk na placu</Label>
            <div className="text-[20px] font-semibold tnum mt-1 truncate" style={{ color: profit >= 0 ? "rgb(var(--c-gold))" : "rgb(var(--c-danger))" }}><CountUp value={profit} format={zlShort} /></div>
            <div className={cn("text-[12.5px] mt-0.5 truncate", bezCeny ? "text-warn" : "text-muted")}>{bezCeny ? `${bezCeny} bez ceny sprzedaży` : "po sprzedaży"}</div>
          </Card>
        ) : (
          <Card className="py-3.5 min-w-0">
            <Label className="truncate">Wydane dziś</Label>
            <div className="text-[20px] font-semibold tnum mt-1 text-fg truncate">{kgShort(wydaneDzis)}</div>
            <div className="text-[12.5px] text-muted mt-0.5 truncate">do odbiorców</div>
          </Card>
        )}
        <ReadyKpi ready={ready} onClick={() => setKiedy(true)} />
      </div>

      {isOwner && (
        <button onClick={onBuyers} className="press w-full mt-2 h-12 rounded-ctl bg-transparent border-0 cursor-pointer text-[14px] font-medium text-muted hover:text-fg inline-flex items-center justify-center gap-2">
          <Factory {...ICON} size={18} /> Odbiorcy i ich ceny ({buyersCount}) <ChevronRight size={16} />
        </button>
      )}

      {minus.length > 0 && (
        <Card className="mt-3" style={{ background: "rgb(var(--c-danger) / .08)", boxShadow: "0 0 0 1px rgb(var(--c-danger) / .3)" }}>
          <div className="flex items-start gap-2.5">
            <AlertTriangle {...ICON} className="text-danger shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-danger">Wydano więcej, niż przyjęto</div>
              <div className="text-[13.5px] text-muted mt-1 leading-snug">{minus.map((m) => `${m.n}: ${kgShort(m.st)}`).join(" · ")}. Sprawdź wydania albo dopisz brakujące przyjęcia.</div>
            </div>
          </div>
        </Card>
      )}

      {rows.length === 0 ? (
        <Card className="mt-6"><EmptyState icon={Truck} title="Plac jest pusty" sub="Stany pojawią się same po pierwszych przyjęciach." /></Card>
      ) : (
        <>
          <SectionTitle>Stany</SectionTitle>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {shown.map((m) => (
              <Card key={m.id} interactive onClick={() => setMat(m.id)} className="py-3.5" role="button" aria-label={`${m.n} — szczegóły`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-block h-2.5 w-2.5 rounded-full shrink-0" style={{ background: matColor(m) }} />
                    <span className="text-[15px] font-semibold text-fg truncate">{m.n}</span>
                  </div>
                  <span className="text-[16px] font-semibold tnum text-fg whitespace-nowrap">{kgShort(m.st)}</span>
                </div>
                <Bar value={(m.st * m.buy / maxCost) * 100} color={matColor(m)} />
                <div className="text-[12.5px] text-muted mt-1.5 tnum">kupione za {zlShort(m.st * m.buy)}</div>
              </Card>
            ))}
          </div>
          {rows.length > LIST_TOP && (
            <button onClick={() => setAll(!all)} className="press w-full mt-2 h-12 rounded-ctl bg-transparent border-0 cursor-pointer text-[14px] font-medium text-muted hover:text-fg inline-flex items-center justify-center gap-1.5">
              {all ? "Pokaż mniej" : `Pokaż wszystkie (${rows.length})`} <ChevronDown size={16} className={cn("transition-transform", all && "rotate-180")} />
            </button>
          )}
        </>
      )}

      {recent.length > 0 && (
        <>
          <SectionTitle>Ostatnie wydania</SectionTitle>
          <Card className="p-1.5 sm:p-2">
            {recent.map((d, i) => (
              <div key={d.id} className="flex items-center gap-3 px-2.5 py-2" style={i < recent.length - 1 ? { borderBottom: "1px solid var(--line)" } : undefined}>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold text-fg truncate">{d.matName}</div>
                  <div className="text-[13px] text-muted truncate">{d.contractor} · {L.dataPL(d.dateKey)}</div>
                </div>
                <span className="text-[15px] font-semibold tnum text-muted whitespace-nowrap">−{kgShort(d.w)}</span>
                <button onClick={() => onDelDisp(d.id)} aria-label="Usuń wydanie" title="Usuń" className="press h-11 w-11 shrink-0 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer text-muted hover:text-fg"><X size={16} /></button>
              </div>
            ))}
          </Card>
        </>
      )}

      {/* arkusz metalu */}
      <Sheet open={!!sel} onClose={() => setMat(null)} title={sel ? sel.n : ""}>
        {sel && (
          <div>
            <div className="text-[clamp(32px,9vw,40px)] font-semibold tnum text-fg leading-none">{kgShort(sel.st)}</div>
            <div className="text-[13px] text-muted mt-1.5">na placu · {L.C && L.C[sel.g] ? L.C[sel.g].label : sel.g}</div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <Card className="py-3.5"><Label>Średnio płaciłeś</Label><div className="text-[18px] font-semibold tnum mt-1 text-fg">{zlKg(sel.buy)}</div></Card>
              <Card className="py-3.5"><Label>Kupione za</Label><div className="text-[18px] font-semibold tnum mt-1 text-fg">{zlShort(sel.st * sel.buy)}</div></Card>
              {isOwner && +sel.sell > 0 && <Card className="py-3.5"><Label>Cena sprzedaży</Label><div className="text-[18px] font-semibold tnum mt-1 text-fg">{zlKg(sel.sell)}</div></Card>}
              {isOwner && +sel.sell > 0 && <Card className="py-3.5"><Label className="text-gold">Zysk na placu</Label><div className="text-[18px] font-semibold tnum mt-1" style={{ color: sel.sell >= sel.buy ? "rgb(var(--c-gold))" : "rgb(var(--c-danger))" }}>{zl(sel.st * (sel.sell - sel.buy))}</div></Card>}
            </div>
            {(() => {
              const ds = dispatchFor(sel.id);
              return ds.length > 0 && (
                <>
                  <div className="text-[14px] font-semibold text-fg mt-5 mb-2">Ostatnie wydania</div>
                  {ds.map((d, i) => (
                    <div key={d.id} className="flex items-center justify-between gap-3 py-2" style={i < ds.length - 1 ? { borderBottom: "1px solid var(--line)" } : undefined}>
                      <span className="text-[14px] text-muted truncate">{d.contractor} · {L.dataPL(d.dateKey)}</span>
                      <span className="text-[14px] font-semibold tnum text-fg whitespace-nowrap">−{kgShort(d.w)}</span>
                    </div>
                  ))}
                </>
              );
            })()}
            <Button className="w-full mt-5" size="lg" onClick={() => { const id = sel.id; setMat(null); onWydaj(id); }}><Truck {...ICON} /> Wydaj ten metal</Button>
          </div>
        )}
      </Sheet>

      {/* arkusz „Kiedy wywozić” = dotychczasowa konsolidacja transportu (bez zmian w obliczeniach) */}
      <Sheet open={kiedy} onClose={() => setKiedy(false)} title="Kiedy wywozić">{kiedy && konsolidacja}</Sheet>
    </div>
  );
}
