// SkupOS — pierwsze uruchomienie w chmurze (7777): 3 kroki dla właściciela nowej firmy.
// 1) Dane na FPO  2) Zatwierdź cennik (przykładowe ceny huty NIE przechodzą po cichu)  3) Zespół (kod zaproszenia).
// Stan w settings.onb = { dane, cennik, zespol, done } — ustawienia idą do bazy, więc kreator nie wraca na innym telefonie.
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Building2, Receipt, Users, Check, X, Copy, ChevronLeft } from "lucide-react";
import { Button, Label, ICON, cn, buzz } from "./kit.jsx";
import { L } from "./lib.js";

const inp = "w-full h-12 rounded-ctl bg-surface2 border-0 px-4 text-[16px] text-fg outline-none placeholder:text-muted";
const fz = { fontFamily: "inherit", boxSizing: "border-box" };
const num = (v) => { const n = parseFloat(String(v == null ? "" : v).replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : null; };
const pl2 = (n) => (n == null || !isFinite(n) ? "" : n.toFixed(2).replace(".", ","));
export const nipOk = (v) => { const d = String(v || "").replace(/\D/g, ""); if (d.length !== 10) return false; const w = [6, 5, 7, 2, 3, 4, 5, 6, 7]; const s = w.reduce((a, x, i) => a + x * +d[i], 0) % 11; return s !== 10 && s === +d[9]; };
export const onbState = (settings) => (settings && settings.onb) || {};
export const onbLeft = (settings) => { const o = onbState(settings); return ["dane", "cennik", "zespol"].filter((k) => !o[k]).length; };

const KROKI = [["dane", "Dane na FPO", Building2], ["cennik", "Cennik", Receipt], ["zespol", "Zespół", Users]];

export function Onboarding({ company, setCompany, materials, setMaterials, settings, setSettings, invite, onClose, onFirstIntake }) {
  const o = onbState(settings);
  const first = KROKI.findIndex(([k]) => !o[k]);
  const [i, setI] = useState(first < 0 ? 2 : first);
  const mark = (k, extra) => setSettings((s) => ({ ...s, onb: { ...onbState(s), [k]: Date.now(), ...(extra || {}) } }));
  const next = () => { buzz(8); setI((x) => Math.min(2, x + 1)); };
  return (
    <div className="fixed inset-0 z-[95] bg-bg overflow-y-auto" role="dialog" aria-modal="true" aria-label="Pierwsze uruchomienie">
      <div className="mx-auto max-w-[560px] px-4 pb-10" style={{ paddingTop: "calc(16px + env(safe-area-inset-top))" }}>
        <div className="flex items-center gap-2">
          {i > 0 ? <button onClick={() => setI(i - 1)} aria-label="Wstecz" className="press h-12 w-12 rounded-ctl bg-surface2 text-muted grid place-items-center border-0 cursor-pointer"><ChevronLeft {...ICON} /></button> : <div className="w-11" />}
          <div className="flex-1 flex gap-1.5" aria-label={`Krok ${i + 1} z 3`}>
            {KROKI.map(([k], j) => <div key={k} className={cn("h-1.5 flex-1 rounded-full", j < i || o[k] ? "bg-primary" : j === i ? "bg-primary/50" : "bg-surface3")} />)}
          </div>
          <button onClick={onClose} aria-label="Zrobię później" className="press h-12 px-3 rounded-ctl bg-transparent text-muted text-[14px] font-medium border-0 cursor-pointer inline-flex items-center gap-1"><X size={16} /> Później</button>
        </div>
        <div className="mt-5 text-[13px] text-muted">Krok {i + 1} z 3 · {KROKI[i][1]}</div>
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
            {i === 0 && <KrokDane company={company} onSave={(c) => { setCompany(c); mark("dane"); next(); }} />}
            {i === 1 && <KrokCennik materials={materials} onSave={(m) => { setMaterials(m); mark("cennik"); next(); }} />}
            {i === 2 && <KrokZespol invite={invite} onDone={() => { mark("zespol", { done: Date.now() }); onFirstIntake(); }} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function KrokDane({ company, onSave }) {
  const [c, setC] = useState({ name: company.name || "", nip: company.nip || "", addr: company.addr || "", bdo: company.bdo || "" });
  const [err, setErr] = useState("");
  const f = (k, label, ph, extra = {}) => (
    <label className="block mt-4">
      <Label>{label}</Label>
      <input value={c[k]} onChange={(e) => { setC({ ...c, [k]: e.target.value }); setErr(""); }} placeholder={ph} className={cn(inp, "mt-1.5")} style={fz} {...extra} />
    </label>
  );
  const save = () => {
    if (!c.name.trim()) return setErr("Wpisz nazwę firmy.");
    if (!nipOk(c.nip)) return setErr("NIP ma 10 cyfr — sprawdź, czy nie ma literówki.");
    if (!c.addr.trim()) return setErr("Wpisz adres skupu.");
    onSave({ ...company, name: c.name.trim(), nip: c.nip.replace(/\D/g, ""), addr: c.addr.trim(), bdo: c.bdo.replace(/\s/g, "") });
  };
  return (
    <div>
      <h1 className="m-0 mt-1 text-[26px] font-semibold tracking-tight text-fg leading-tight">Twoje dane na dokumentach</h1>
      <p className="mt-2 mb-0 text-[15px] text-muted leading-snug">Drukują się na każdym FPO i KPO jako nabywca.</p>
      {f("name", "Nazwa firmy", "np. Skup Metali Kowalski")}
      {f("nip", "NIP", "10 cyfr, bez kresek", { inputMode: "numeric", autoComplete: "off" })}
      {f("addr", "Adres skupu", "ulica, kod, miasto")}
      {f("bdo", "Numer BDO (zalecany)", "9 cyfr z rejestru BDO", { inputMode: "numeric" })}
      {err && <div className="mt-3 text-[14px] font-medium text-danger" role="alert">{err}</div>}
      <Button size="lg" className="w-full mt-6" onClick={save}>Dalej</Button>
    </div>
  );
}

function KrokCennik({ materials, onSave }) {
  const [v, setV] = useState(() => Object.fromEntries((materials || []).map((m) => [m.id, { buy: pl2(+m.buy), sell: "" }])));
  const groups = [];
  (materials || []).forEach((m) => { let grp = groups.find((x) => x.g === m.g); if (!grp) groups.push((grp = { g: m.g, items: [] })); grp.items.push(m); });
  const set = (id, k, val) => setV({ ...v, [id]: { ...v[id], [k]: val } });
  const withSell = Object.values(v).filter((x) => num(x.sell) > 0).length;
  const save = () => onSave((materials || []).map((m) => { const r = v[m.id] || {}; const b = num(r.buy), s = num(r.sell); return { ...m, buy: b != null && b >= 0 ? b : +m.buy, sell: s != null && s > 0 ? s : 0 }; }));
  return (
    <div>
      <h1 className="m-0 mt-1 text-[26px] font-semibold tracking-tight text-fg leading-tight">Ile płacisz za kilogram?</h1>
      <p className="mt-2 mb-0 text-[15px] text-muted leading-snug">To ceny przykładowe — popraw na swoje. Cenę huty wpisz, jeśli znasz: bez niej zysk na tym metalu się nie liczy.</p>
      <div className="mt-4 grid grid-cols-[1fr_88px_88px] gap-2 px-1 text-[12px] text-muted"><span>Metal</span><span className="text-right">Płacisz</span><span className="text-right">Huta</span></div>
      {groups.map(({ g, items }) => (
        <div key={g} className="mt-3">
          <div className="text-[13px] font-semibold text-fg px-1 mb-1.5">{(L.C && L.C[g] && L.C[g].label.split(",")[0]) || g}</div>
          <div className="rounded-card bg-surface overflow-hidden">
            {items.map((m, j) => (
              <div key={m.id} className={cn("grid grid-cols-[1fr_88px_88px] gap-2 items-center px-3 py-2", j && "border-t border-surface3")}>
                <span className="text-[14px] text-fg leading-tight">{m.n}</span>
                <input aria-label={`${m.n} — płacisz zł/kg`} inputMode="decimal" value={v[m.id].buy} onChange={(e) => set(m.id, "buy", e.target.value)} className="h-12 rounded-ctl bg-surface2 border-0 px-2 text-right text-[16px] text-fg tnum outline-none" style={fz} />
                <input aria-label={`${m.n} — huta zł/kg`} inputMode="decimal" value={v[m.id].sell} onChange={(e) => set(m.id, "sell", e.target.value)} placeholder="—" className="h-12 rounded-ctl bg-surface2 border-0 px-2 text-right text-[16px] text-fg tnum outline-none placeholder:text-muted" style={fz} />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-2 mt-4 bg-bg" style={{ paddingBottom: "calc(8px + env(safe-area-inset-bottom))" }}>
        <Button size="lg" className="w-full" onClick={save}>Zatwierdź cennik</Button>
        <div className="text-center text-[13px] text-muted mt-2">{withSell ? `Ceny huty: ${withSell} z ${(materials || []).length}` : "Ceny huty dopiszesz później w zakładce Ceny"}</div>
      </div>
    </div>
  );
}

function KrokZespol({ invite, onDone }) {
  const [rola, setRola] = useState("pracownik");
  const [kod, setKod] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const link = kod ? (typeof location !== "undefined" ? location.origin + location.pathname : "") + "?tryb=chmura&kod=" + kod : "";
  const gen = async () => {
    setErr(""); setBusy(true); setKod("");
    try { const k = invite ? await invite(rola) : null; if (!k) throw new Error("brak"); setKod(String(k)); buzz(8); }
    catch (e) { setErr("Nie udało się utworzyć kodu. Sprawdź internet i spróbuj jeszcze raz."); }
    setBusy(false);
  };
  const copy = () => { try { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch (e) { } };
  return (
    <div>
      <h1 className="m-0 mt-1 text-[26px] font-semibold tracking-tight text-fg leading-tight">Dodaj ludzi z placu</h1>
      <p className="mt-2 mb-0 text-[15px] text-muted leading-snug">Każdy dostaje własny kod. Pracownik nie widzi cen huty ani Twojego zysku.</p>
      <div className="mt-5 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Rola">
        {[["pracownik", "Pracownik", "przyjęcia i waga"], ["operator", "Kierownik", "plac, wywozy, raporty"]].map(([k, l, d]) => (
          <button key={k} role="radio" aria-checked={rola === k} onClick={() => { setRola(k); setKod(""); }} className={cn("press text-left rounded-card p-3.5 min-h-[64px] border-0 cursor-pointer", rola === k ? "bg-primary/15 ring-2 ring-primary" : "bg-surface2")} style={fz}>
            <div className={cn("text-[15px] font-semibold", rola === k ? "text-primary" : "text-fg")}>{l}</div>
            <div className="text-[13px] text-muted mt-0.5">{d}</div>
          </button>
        ))}
      </div>
      {kod ? (
        <div className="mt-4">
          <div className="rounded-card bg-surface2 border border-dashed border-primary py-4 text-center text-[30px] font-semibold tracking-[.18em] text-fg tnum" aria-label="Kod zaproszenia">{kod}</div>
          <Button variant="secondary" className="w-full mt-2.5" onClick={copy}>{copied ? <><Check size={18} /> Skopiowano</> : <><Copy size={18} /> Kopiuj link z kodem</>}</Button>
          <div className="text-[13px] text-muted mt-2 leading-snug">Wyślij SMS-em. Kod działa 7 dni, jeden raz. Następny pracownik — następny kod.</div>
          <button onClick={gen} className="press mt-1 h-12 px-1 bg-transparent border-0 text-primary text-[14px] font-medium cursor-pointer">Kod dla kolejnej osoby</button>
        </div>
      ) : (
        <Button variant="secondary" size="lg" className="w-full mt-4" onClick={gen} disabled={busy}>{busy ? "Tworzę kod…" : "Wygeneruj kod"}</Button>
      )}
      {err && <div className="mt-3 text-[14px] font-medium text-danger" role="alert">{err}</div>}
      <Button size="lg" className="w-full mt-6" onClick={onDone}>{kod ? "Gotowe — pierwsze przyjęcie" : "Pomiń — pierwsze przyjęcie"}</Button>
    </div>
  );
}
