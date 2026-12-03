// SkupOS — „Nowe przyjęcie”: kreator 1:1 jak w podglądzie v2 — Klient (lista stałych klientów) → Metal (kafelki) → Waga (duża liczba + klawiatura) → Podsumowanie.
// Logika (walidacja FPO/KPO, dane do commitIntake, ostrzeżenia, stały klient po tablicy) bez zmian względem starego Intake.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronLeft, X, User, Building2, BadgeCheck, ChevronRight, Camera, Check, Trash2, Plus, AlertTriangle, Search, Delete, UserPlus, Pencil } from "lucide-react";
import { cn, ICON, buzz, MetalDot, FilterChip, ago } from "./kit.jsx";
import { L } from "./lib.js";

const STEPS = ["Klient", "Metal", "Waga", "Podsumowanie"];
const ZRODLA = ["Własne gospodarstwo domowe", "Własna działalność / demontaż", "Inne"];
const PRODUKTY = ["Rury i rynny", "Felgi", "Kable z remontu", "Sprzęt AGD", "Części maszyn", "Konstrukcja stalowa", "Akumulator samochodowy"];
const field = "w-full h-[52px] rounded-ctl border-0 px-4 text-[16px] outline-none box-border";
const fieldStyle = { background: "var(--surface)", color: "var(--text)", fontFamily: "inherit" };
const plN = (n) => new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 }).format(Math.round(n || 0)) + " zł";
const pl2 = (n) => (+n || 0).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// wizyta (Plac, 101): kasa wypłaca kartę auta — pozycje i masy z ważeń są zablokowane (nie da się dopisać wagi „luzem”), kasa uzupełnia tylko klienta i płatność.
export function IntakeWizard({ materials, mm, company, onClose, commitIntake, tx, wizyta }) {
  const reduce = useReducedMotion();
  const { uid, r2, kg, pln, lineVal, resizeImage, DocOverlay, PAY, C, fnorm } = L;
  // ── stan (jak w starym Intake) ──
  const [kind, setKind] = useState("FPO");
  const [osoba, setOsoba] = useState({ imie: "", nazwisko: "", adres: "", dowod: "", scanned: false });
  const [firma, setFirma] = useState({ nazwa: "", nip: "" });
  const [plate, setPlate] = useState(() => (wizyta && wizyta.plate) || "");
  const [pos, setPos] = useState(() => (wizyta ? (wizyta.pos || []).map((p) => ({ ...p, rid: L.uid() })) : []));
  const [payment, setPayment] = useState("gotowka");
  const [photo, setPhoto] = useState(false);
  const [zrodlo, setZrodlo] = useState("");
  const [zrodloZ, setZrodloZ] = useState(false);
  const [lastTx, setLastTx] = useState(null); // ostatnie przyjęcie wybranego stałego klienta — podpowiedź wariantu („jak ostatnio”) // 8888: źródło podpowiedziane z poprzedniego przyjęcia stałego klienta (widoczne, do zmiany; oświadczenie i tak zaznacza się za każdym razem)
  const [oswOk, setOswOk] = useState(false);
  const [produkt, setProdukt] = useState("");
  const [uwagi, setUwagi] = useState("");
  const [warnOpen, setWarnOpen] = useState(true);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState("");
  // ── stan kreatora ──
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [active, setActive] = useState(null);
  const [q, setQ] = useState("");
  const [fam, setFam] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false); // zapis w toku: blokada podwójnego tapnięcia (rękawice) — numer rezerwuje baza
  const [formMode, setFormMode] = useState(false);
  const [cq, setCq] = useState("");
  const [priceEdit, setPriceEdit] = useState(false);
  const go = (s0) => { const s = wizyta && (s0 === 1 || s0 === 2) ? (s0 > step ? 3 : 0) : s0; setDir(s > step ? 1 : -1); setStep(s); setErr(""); buzz(6); };

  const numI = (x) => { const n = parseFloat(x); return isNaN(n) ? 0 : n; };
  const total = r2(pos.reduce((a, p) => a + r2(numI(p.w) * numI(p.price)), 0));
  const mass = pos.reduce((a, p) => a + numI(p.w), 0);
  // ── stały klient po tablicy ──
  const [prevUsed, setPrevUsed] = useState("");
  const plateKey = (plate || "").replace(/\s/g, "").toUpperCase();
  const prevTx = plateKey.length >= 4 ? (tx || []).find((t) => (t.plate || "").replace(/\s/g, "").toUpperCase() === plateKey) : null;
  const prevName = prevTx ? (prevTx.osoba ? `${prevTx.osoba.imie || ""} ${prevTx.osoba.nazwisko || ""}`.trim() : (prevTx.firma ? prevTx.firma.nazwa : "")) : "";
  const prevVisits = prevTx ? (tx || []).filter((t) => (t.plate || "").replace(/\s/g, "").toUpperCase() === plateKey).length : 0;
  const fillPrev = () => {
    if (!prevTx) return;
    setLastTx(prevTx);
    if (prevTx.osoba) { setKind("FPO"); setOsoba({ imie: prevTx.osoba.imie || "", nazwisko: prevTx.osoba.nazwisko || "", adres: prevTx.osoba.adres || "", dowod: prevTx.osoba.dowod || "", scanned: false }); if (prevTx.zrodlo && !zrodlo) { setZrodlo(prevTx.zrodlo); setZrodloZ(true); } }
    else if (prevTx.firma) { setKind("KPO"); setFirma({ nazwa: prevTx.firma.nazwa || "", nip: prevTx.firma.nip || "" }); }
    if (!pos.length) {
      const add = [];
      (prevTx.pos || []).forEach((qq) => { const m = materials.find((x) => x.id === qq.matId); if (m) add.push({ rid: uid(), matId: m.id, n: m.n, g: m.g, w: 0, price: m.buy }); });
      if (add.length) { setPos(add); setActive(add[0].rid); }
    }
    setPrevUsed(plateKey);
    buzz(10);
  };
  // ── ostrzeżenia (jak wcześniej) ──
  const nipValid = (nip) => { const d = (nip || "").replace(/[^0-9]/g, ""); if (d.length !== 10) return false; const w = [6, 5, 7, 2, 3, 4, 5, 6, 7]; const s = w.reduce((a, x, i) => a + x * (+d[i]), 0) % 11; return s !== 10 && s === (+d[9]); };
  const dowodOk = (s) => /^[A-Za-z]{3}\s?\d{6}$/.test((s || "").trim());
  const ostrzezenia = (() => {
    const o = [];
    pos.forEach((p) => {
      const m = materials.find((x) => x.id === p.matId);
      const cena = numI(p.price), waga = numI(p.w);
      if (m && m.buy > 0 && cena > 0) { const od = Math.abs(cena - m.buy) / m.buy; if (od > 0.4) o.push(`${p.n}: cena ${cena.toFixed(2).replace(".", ",")} zł/kg mocno odbiega od cennika (${m.buy.toFixed(2).replace(".", ",")} zł/kg) — sprawdź literówkę.`); }
      if (waga > 30000) o.push(`${p.n}: masa ${kg(waga)} nietypowo duża dla jednej pozycji — upewnij się, że to nie błąd.`);
    });
    if (kind === "KPO" && firma.nip.trim() && !nipValid(firma.nip)) o.push(`NIP ${firma.nip} ma błędną sumę kontrolną — sprawdź numer.`);
    if (kind === "FPO" && osoba.dowod.trim() && !dowodOk(osoba.dowod)) o.push(`Numer dowodu „${osoba.dowod}" ma nietypowy format (np. ABC 123456).`);
    return o;
  })();
  const topMats = useMemo(() => {
    const since = Date.now() - 30 * 86400000, cnt = {};
    (tx || []).forEach((t) => { if (t.ts >= since) (t.pos || []).forEach((p) => { cnt[p.matId] = (cnt[p.matId] || 0) + 1; }); });
    return Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([id]) => materials.find((m) => m.id === id)).filter(Boolean).slice(0, 6);
  }, [tx, materials]);
  const addPos = (m) => { const rid = uid(); setPos((p) => [...p, { rid, matId: m.id, n: m.n, g: m.g, w: 0, price: m.buy }]); setActive(rid); go(2); };
  const upd = (rid, patch) => setPos((p) => p.map((x) => (x.rid === rid ? { ...x, ...patch } : x)));
  const del = (rid) => setPos((p) => p.filter((x) => x.rid !== rid));
  const fail = (msg, s) => { setErr(msg); if (s === 0) setFormMode(true); if (s !== step) { setDir(s > step ? 1 : -1); setStep(s); } buzz([30, 40, 30]); };
  const submit = async () => {
    if (busy) return;
    if (!pos.length || mass <= 0) return fail("Dodaj co najmniej jedną pozycję z masą.", pos.length ? 2 : 1);
    if (kind === "FPO" && (!osoba.imie.trim() || !osoba.nazwisko.trim() || !osoba.adres.trim())) return fail("Uzupełnij dane przekazującego — bez adresu nie wolno przyjąć (wymóg FPO).", 0);
    if (kind === "FPO" && (!zrodlo.trim() || zrodlo.trim() === "Inne:")) return fail("Wskaż źródło pochodzenia odpadów (wymóg ustawowy FPO).", 3);
    if (kind === "FPO" && !oswOk) return fail("Przekazujący musi potwierdzić oświadczenie o pochodzeniu odpadów.", 3);
    if (kind === "KPO" && (!firma.nazwa.trim() || !firma.nip.trim())) return fail("Uzupełnij nazwę firmy i NIP.", 0);
    const data = { kind, payment, plate: plate.trim().toUpperCase(), pos: pos.map(({ rid, ...r }) => ({ ...r, w: numI(r.w), price: numI(r.price) })), ...(photo ? { photo } : {}), ...(kind === "FPO" ? { osoba, zrodlo: zrodlo.trim(), osw: true, ...(produkt.trim() ? { produkt: produkt.trim() } : {}), ...(uwagi.trim() ? { uwagi: uwagi.trim() } : {}) } : { firma }) };
    setBusy(true);
    let t;
    try { t = await commitIntake(wizyta ? { ...data, wizyta: wizyta.id } : data); } catch (e) { setBusy(false); return fail((e && e.message) || "Nie udało się zapisać.", 3); }
    setBusy(false);
    setErr("");
    setSaved(t);
    buzz([18, 50, 18]);
    setTimeout(() => setResult(t), reduce ? 50 : 750);
  };


  // ── stali klienci z historii (najczęściej przyjeżdżający) ──
  const clients = (() => {
    const m = new Map();
    (tx || []).forEach((t) => {
      const name = t.osoba ? `${t.osoba.imie || ""} ${t.osoba.nazwisko || ""}`.trim() : (t.firma ? t.firma.nazwa : "");
      if (!name) return;
      const key = (t.firma && t.firma.nip ? "n" + t.firma.nip : "o" + name.toLowerCase());
      const c = m.get(key);
      const hasVar = (t.pos || []).some((p) => p.ukryty || String(p.matId || "").startsWith("m_w_"));
      if (!c) m.set(key, { key, name, t, visits: 1, firma: !!t.firma, tVar: hasVar ? t : null });
      else { c.visits++; if (t.ts > c.t.ts) c.t = t; if (hasVar && (!c.tVar || t.ts > c.tVar.ts)) c.tVar = t; }
    });
    return [...m.values()].sort((a, b) => b.visits - a.visits || b.t.ts - a.t.ts);
  })();
  const cn2 = fnorm(cq).replace(/\s/g, "");
  const clientsShown = clients.filter((c) => !cn2 || fnorm(c.name).replace(/\s/g, "").includes(cn2) || fnorm(c.t.plate || "").replace(/\s/g, "").includes(cn2)).slice(0, 40);
  const pickClient = (c) => {
    const t = c.t;
    setLastTx(c.tVar || t); // ostatnie przyjęcie z wariantem (cena specjalna), a gdy nie było — ostatnia wizyta
    if (t.osoba) { setKind("FPO"); setOsoba({ imie: t.osoba.imie || "", nazwisko: t.osoba.nazwisko || "", adres: t.osoba.adres || "", dowod: t.osoba.dowod || "", scanned: false }); if (t.zrodlo && !zrodlo) { setZrodlo(t.zrodlo); setZrodloZ(true); } }
    else if (t.firma) { setKind("KPO"); setFirma({ nazwa: t.firma.nazwa || "", nip: t.firma.nip || "" }); }
    setPlate(t.plate || "");
    setPrevUsed((t.plate || "").replace(/\s/g, "").toUpperCase());
    buzz(8);
    const ok = t.osoba ? !!((t.osoba.imie || "").trim() && (t.osoba.nazwisko || "").trim() && (t.osoba.adres || "").trim()) : !!(t.firma && (t.firma.nazwa || "").trim() && (t.firma.nip || "").trim());
    if (ok) { setFormMode(false); go(1); } else setFormMode(true);
  };
  // kasa karty (Plac): stały klient po tablicy z karty — dane, źródło i płatność jak ostatnio, od razu podsumowanie
  const autoRef = useRef(false);
  useEffect(() => {
    if (!wizyta || autoRef.current) return; autoRef.current = true;
    const p = (wizyta.plate || "").replace(/\s/g, "").toUpperCase(); if (!p) return;
    // tablica ≠ tożsamość: sam podpinamy tylko jednego pasującego klienta; przy kilku (ojciec/syn, auto firmowe) kasjer wybiera z listy zawężonej do tej tablicy
    const m = clients.filter((x) => (x.t.plate || "").replace(/\s/g, "").toUpperCase() === p);
    if (m.length === 1) pickClient(m[0]); else if (m.length > 1) setCq(wizyta.plate);
  }, []); // eslint-disable-line
  // wynik zapisu: po wszystkich hookach (React #300 — inaczej mniej hooków w tym renderze)
  if (result) return React.createElement(DocOverlay, { tx: result, company, onClose, onNew: wizyta ? onClose : () => { setResult(null); setSaved(null); setOsoba({ imie: "", nazwisko: "", adres: "", dowod: "", scanned: false }); setFirma({ nazwa: "", nip: "" }); setPlate(""); setPos([]); setPhoto(false); setZrodlo(""); setProdukt(""); setUwagi(""); setOswOk(false); setErr(""); setStep(0); setFormMode(false); setCq(""); }, created: true });
  const clientName = (kind === "FPO" ? `${osoba.imie} ${osoba.nazwisko}` : firma.nazwa).trim();
  const activePos = pos.find((p) => p.rid === active) || pos[pos.length - 1];
  const key = (k) => {
    if (!activePos) return; buzz(4);
    const v = String(activePos.w || "").replace(".", ",");
    let nv;
    if (k === "del") nv = v.slice(0, -1);
    else if (k === ",") nv = v.includes(",") ? v : (v || "0") + ",";
    else { const dec = v.split(",")[1]; if (dec != null && dec.length >= 1) return; if (v.replace(",", "").length >= 6) return; nv = v === "0" ? k : v + k; }
    upd(activePos.rid, { w: nv.replace(",", ".") });
  };
  const mostUsed = (() => { const since = Date.now() - 30 * 86400000, cnt = {}; (tx || []).forEach((t) => { if (t.ts >= since) (t.pos || []).forEach((p) => { cnt[p.matId] = (cnt[p.matId] || 0) + 1; }); }); return cnt; })();
  const matsShown = materials.filter((m) => (!fam || m.g === fam) && (!q.trim() || fnorm(m.n).includes(fnorm(q)) || (C[m.g] && C[m.g].code.includes(q.trim())))).slice().sort((a, b) => (mostUsed[b.id] || 0) - (mostUsed[a.id] || 0));
  const variants = { enter: (d) => ({ x: reduce ? 0 : d * 40, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d) => ({ x: reduce ? 0 : d * -40, opacity: 0 }) };
  const wNum = activePos ? numI(activePos.w) : 0;
  const wTxt = activePos ? String(activePos.w || "").replace(".", ",") : "";
  const coarse = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  return (
    <div className="fixed inset-0 z-[70] lg:grid lg:place-items-center" style={{ position: "fixed" }}>
      <div className="hidden lg:block absolute inset-0" style={{ background: "rgba(0,0,0,.7)", backdropFilter: "blur(4px)" }} onClick={onClose} />
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 360, damping: 34 }}
        className="relative h-full w-full max-w-[480px] mx-auto lg:h-[min(860px,92vh)] lg:max-w-[560px] lg:rounded-[24px] flex flex-col overflow-hidden" style={{ background: "var(--bg)", boxShadow: "0 0 0 1px var(--line), 0 30px 80px -30px rgba(0,0,0,.8)" }}>
        {/* nagłówek: Krok N z 4 + postęp */}
        <div className="px-4 pb-3" style={{ paddingTop: "max(12px, env(safe-area-inset-top))" }}>
          <div className="flex items-center gap-2 h-12">
            <button onClick={() => (step === 0 ? (formMode ? setFormMode(false) : onClose()) : go(step - 1))} aria-label="Wstecz" className="press h-12 w-12 -ml-1 grid place-items-center rounded-full border-0 cursor-pointer bg-transparent" style={{ color: "var(--muted)" }}><ChevronLeft {...ICON} size={24} /></button>
            <div className="flex-1 text-center"><div className="text-[13px]" style={{ color: "var(--muted)" }}>{wizyta ? `Kasa · karta ${wizyta.no}${wizyta.plate ? " · " + wizyta.plate : ""}` : `Krok ${step + 1} z 4`}</div><div className="text-[16px] font-semibold" style={{ color: "var(--text)" }}>{STEPS[step]}</div></div>
            <button onClick={onClose} aria-label="Zamknij" className="press h-12 w-12 -mr-1 grid place-items-center rounded-full border-0 cursor-pointer bg-transparent" style={{ color: "var(--muted)" }}><X {...ICON} size={22} /></button>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {STEPS.map((s, i) => (
              <button key={s} onClick={() => go(i)} aria-label={`Krok ${i + 1}: ${s}`} className="h-12 -my-[21px] p-0 border-0 bg-transparent cursor-pointer flex items-center">{/* 8888: cel dotyku 48 px, pasek nadal 6 px */}
                <span className="block h-1.5 w-full rounded-full overflow-hidden" style={{ background: "var(--surface3)" }}>
                  <motion.span className="block h-full bg-primary" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} />
                </span>
              </button>
            ))}
          </div>
        </div>
        {ostrzezenia.length > 0 && ((step === 0 && formMode) || step === 3) && (
          <div className="mx-4 mb-2 rounded-ctl px-3.5 py-2.5" style={{ background: "rgba(245,158,11,.12)" }}>
            <button onClick={() => setWarnOpen(!warnOpen)} className="w-full flex items-center gap-2 border-0 bg-transparent cursor-pointer p-0 text-left font-semibold text-[14px]" style={{ color: "var(--amber)" }}><AlertTriangle size={16} /> Sprawdź dane ({ostrzezenia.length})<span className="ml-auto text-[12.5px] font-medium opacity-70">{warnOpen ? "ukryj" : "pokaż"}</span></button>
            {warnOpen && ostrzezenia.map((w, i) => <div key={i} className="text-[13.5px] leading-snug mt-1.5 pl-6" style={{ color: "var(--text)" }}>• {w}</div>)}
          </div>
        )}
        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence custom={dir} mode="popLayout" initial={false}>
            <motion.div key={step + (step === 0 && formMode ? "f" : "")} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0 flex flex-col">
              {/* ── KROK 1: KLIENT ── */}
              {step === 0 && !formMode && (
                <div className="flex flex-col h-full">
                  <div className="px-4">
                    <div className="relative">
                      <Search {...ICON} size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted)" }} />
                      <input value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Nazwisko lub tablica, np. GKS 4F21" className={cn(field, "h-14 pl-11")} style={fieldStyle} />
                    </div>
                    <button onClick={() => { setFormMode(true); setLastTx(null); const v = cq.trim(); if (v) { if (/\d/.test(v) && v.replace(/\s/g, "").length <= 9) setPlate(v.toUpperCase()); else { const [a, ...b] = v.split(" "); setOsoba({ ...osoba, imie: a, nazwisko: b.join(" ") }); } } buzz(6); }} className="press w-full min-h-[56px] mt-2.5 rounded-card px-4 flex items-center gap-3.5 text-left border-0 cursor-pointer font-semibold text-[15px]" style={{ color: "var(--copper)", background: "rgba(16,185,129,.08)", boxShadow: "inset 0 0 0 1px rgba(16,185,129,.25)" }}>
                      <div className="h-10 w-10 rounded-full grid place-items-center shrink-0" style={{ background: "rgba(16,185,129,.15)" }}><UserPlus {...ICON} size={18} /></div>{cq.trim() ? `Nowy klient: „${cq.trim()}”` : "Nowy klient"}
                    </button>
                    <div className="text-[13px] mt-4 mb-2 px-1" style={{ color: "var(--muted)" }}>{cq ? "Wyniki" : "Najczęściej przyjeżdżają"}</div>
                  </div>
                  <div className="flex-1 overflow-y-auto px-4 pb-4 flex flex-col gap-2" style={{ overscrollBehavior: "contain" }}>
                    {clientsShown.map((c) => (
                      <button key={c.key} onClick={() => pickClient(c)} className="press w-full min-h-[64px] rounded-card px-4 flex items-center gap-3.5 text-left border-0 cursor-pointer" style={{ background: "var(--surface)" }}>
                        <div className="h-10 w-10 rounded-full grid place-items-center shrink-0" style={{ background: "var(--surface3)", color: "var(--muted)" }}>{c.firma ? <Building2 {...ICON} size={18} /> : <User {...ICON} size={18} />}</div>
                        <div className="flex-1 min-w-0"><div className="text-[16px] font-semibold truncate" style={{ color: "var(--text)" }}>{c.name}</div><div className="text-[13px] tnum" style={{ color: "var(--muted)" }}>{c.t.plate ? c.t.plate + " · " : ""}{c.visits} {c.visits === 1 ? "wizyta" : c.visits < 5 ? "wizyty" : "wizyt"} · {ago(c.t.ts)}</div></div>
                      </button>
                    ))}
                    {clientsShown.length === 0 && clients.length > 0 && <div className="text-center py-6 text-[14px]" style={{ color: "var(--muted)" }}>Nie ma takiego klienta — dodaj nowego.</div>}

                  </div>
                </div>
              )}
              {step === 0 && formMode && (
                <div className="flex-1 overflow-y-auto px-4 pb-6" style={{ overscrollBehavior: "contain" }}>
                  <div className="flex rounded-ctl p-1 relative" style={{ background: "var(--surface)" }}>
                    {[["FPO", "Osoba fizyczna", User], ["KPO", "Firma", Building2]].map(([k, l, Ic]) => (
                      <button key={k} onClick={() => setKind(k)} className="relative flex-1 h-12 rounded-[10px] border-0 bg-transparent cursor-pointer flex items-center justify-center gap-2 text-[15px] font-semibold" style={{ color: kind === k ? "var(--text)" : "var(--muted)" }}>
                        <span className="absolute inset-0 rounded-[10px] transition-all duration-200" style={{ background: "var(--surface3)", opacity: kind === k ? 1 : 0, transform: kind === k ? "scale(1)" : "scale(.96)" }} />
                        <Ic size={17} className="relative" /><span className="relative">{l}</span>
                      </button>
                    ))}
                  </div>
                  <input value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="np. SK 12345" aria-label="Nr rejestracyjny" className={cn(field, "mt-3 text-[18px] font-semibold tracking-wide")} style={{ ...fieldStyle, fontFamily: "var(--code)" }} />
                  {prevTx && prevUsed !== plateKey && (
                    <motion.button initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} onClick={fillPrev} className="press w-full mt-2.5 flex items-center gap-3 p-3.5 rounded-card border-0 cursor-pointer text-left" style={{ background: "rgba(16,185,129,.12)", boxShadow: "0 0 0 1px rgba(16,185,129,.35)" }}>
                      <BadgeCheck size={24} style={{ color: "var(--green)" }} />
                      <div className="flex-1 min-w-0"><div className="font-semibold text-[15px]" style={{ color: "var(--text)" }}>Stały klient: {prevName || plate}</div><div className="text-[13.5px] mt-0.5" style={{ color: "var(--muted)" }}>Wizyt: {prevVisits} · dotknij, aby uzupełnić dane i ostatnie towary</div></div>
                      <ChevronRight size={20} style={{ color: "var(--green)" }} />
                    </motion.button>
                  )}
                  {kind === "FPO" ? (
                    <div className="mt-5">
                      <div className="text-[13px] mb-2 px-1" style={{ color: "var(--muted)" }}>Dane przekazującego (FPO)</div>
                      <div className="flex gap-2.5"><input className={field} style={fieldStyle} placeholder="Imię" value={osoba.imie} onChange={(e) => setOsoba({ ...osoba, imie: e.target.value })} /><input className={field} style={fieldStyle} placeholder="Nazwisko" value={osoba.nazwisko} onChange={(e) => setOsoba({ ...osoba, nazwisko: e.target.value })} /></div>
                      <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Adres zamieszkania (wymagany)" value={osoba.adres} onChange={(e) => setOsoba({ ...osoba, adres: e.target.value })} />
                      <div className="flex gap-2.5 mt-2.5">
                        <input className={cn(field, "flex-1")} style={fieldStyle} placeholder="Nr dowodu" value={osoba.dowod} onChange={(e) => setOsoba({ ...osoba, dowod: e.target.value })} />
                        <input id="dowod-foto" type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { const url = await resizeImage(f); setOsoba({ ...osoba, scanned: true, dowodFoto: url }); } catch (er) {} e.target.value = ""; }} />
                        <button onClick={() => { if (osoba.scanned) setOsoba({ ...osoba, scanned: false, dowodFoto: null }); else document.getElementById("dowod-foto").click(); }} className="press shrink-0 h-[52px] px-4 rounded-ctl border-0 cursor-pointer flex items-center gap-2 text-[14.5px] font-semibold" style={{ background: "var(--surface2)", color: osoba.scanned ? "var(--green)" : "var(--text)" }}>
                          {osoba.scanned ? <Check size={16} /> : <Camera size={16} />} Zdjęcie dowodu
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5">
                      <div className="text-[13px] mb-2 px-1" style={{ color: "var(--muted)" }}>Dane firmy (KPO z BDO)</div>
                      <input className={field} style={fieldStyle} placeholder="Nazwa firmy" value={firma.nazwa} onChange={(e) => setFirma({ ...firma, nazwa: e.target.value })} />
                      <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="NIP" inputMode="numeric" value={firma.nip} onChange={(e) => setFirma({ ...firma, nip: e.target.value })} />
                    </div>
                  )}
                  <button onClick={() => go(1)} className="press w-full mt-6 h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] flex items-center justify-center gap-2 shadow-glowGreen">Dalej: towar <ChevronRight size={19} /></button>
                </div>
              )}
              {/* ── KROK 2: METAL ── */}
              {step === 1 && (
                <div className="flex flex-col h-full">
                  <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 pb-3">
                    <FilterChip active={!fam} onClick={() => setFam(null)}>Wszystkie</FilterChip>
                    {Object.keys(C).filter((g) => materials.some((m) => m.g === g)).map((g) => (
                      <button key={g} onClick={() => setFam(fam === g ? null : g)} className={cn("press h-12 px-4 rounded-full text-[15px] font-medium whitespace-nowrap inline-flex items-center gap-2 border-0 cursor-pointer", fam === g ? "bg-fg text-bg" : "bg-surface2 text-fg")}><MetalDot g={g} />{C[g].label.split(",")[0]}</button>
                    ))}
                  </div>
                  {materials.length > 12 && (
                    <div className="px-4 pb-3 relative">
                      <Search size={17} className="absolute left-7 top-[22px] -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted)" }} />
                      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj metalu" className={cn(field, "h-12 pl-10 text-[15px]")} style={fieldStyle} />
                    </div>
                  )}
                  <div className="flex-1 overflow-y-auto px-4 pb-4 grid grid-cols-2 gap-2.5 content-start" style={{ overscrollBehavior: "contain" }}>
                    {(() => { // stały klient: wariant (cena specjalna) użyty u niego ostatnio — na górze, żeby pracownik nie musiał pamiętać
                      const ids = [...new Set(((lastTx && lastTx.pos) || []).map((p) => p.matId))];
                      const jak = ids.map((id) => materials.find((m) => m.id === id)).filter((m) => m && (m.pub === false || m.wariantOd));
                      if (!jak.length || q || fam) return null;
                      return (
                        <div className="col-span-2 rounded-card p-3" style={{ background: "var(--surface)", border: "1px solid rgb(var(--c-warn) / .45)" }}>
                          <div className="text-[13px] font-semibold mb-2" style={{ color: "var(--amber)" }}>Jak ostatnio u tego klienta</div>
                          <div className="flex flex-col gap-2">
                            {jak.map((m) => (
                              <button key={m.id} onClick={() => addPos(m)} aria-label={`Jak ostatnio: ${m.n}`} className="press w-full min-h-[52px] rounded-ctl px-3.5 flex items-center justify-between gap-3 border-0 cursor-pointer text-left" style={{ background: "var(--surface2)" }}>
                                <span className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>{m.n}</span>
                                <span className="text-[15px] font-semibold tnum" style={{ color: "var(--text)" }}>{pl2(m.buy)} zł/kg</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                    {matsShown.map((m, i) => (
                      <motion.button key={m.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 14) * 0.02 }} onClick={() => addPos(m)}
                        className="press relative min-h-[84px] rounded-card p-3.5 text-left overflow-hidden border-0 cursor-pointer" style={{ background: "var(--surface)", boxShadow: pos.some((p) => p.matId === m.id) ? "0 0 0 1.5px rgba(16,185,129,.55)" : "none" }}>
                        <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full" style={{ background: C[m.g] ? C[m.g].color : "#888" }} />
                        <div className="text-[15px] font-semibold leading-snug pl-1.5 pr-3" style={{ color: "var(--text)" }}>{m.n}</div>
                        <div className="text-[13px] tnum mt-1.5 pl-1.5" style={{ color: "var(--muted)" }}>{pl2(m.buy)} zł/kg{m.pub === false && <span className="ml-1.5 font-semibold" style={{ color: "var(--amber)" }}>· tylko u nas</span>}</div>
                      </motion.button>
                    ))}
                    {!matsShown.length && <div className="col-span-2 text-center py-8 text-[14px]" style={{ color: "var(--muted)" }}>Nic nie pasuje.</div>}
                  </div>
                </div>
              )}
              {/* ── KROK 3: WAGA ── */}
              {step === 2 && (
                !activePos ? (
                  <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center">
                    <div className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>Najpierw wybierz metal</div>
                    <button onClick={() => go(1)} className="press h-12 px-5 rounded-ctl bg-primary text-onprimary font-semibold border-0 cursor-pointer">Wybierz metal</button>
                  </div>
                ) : (
                  <div className="flex flex-col h-full px-4" style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}>
                    <div className="flex items-center justify-center gap-2">
                      <span className="inline-flex items-center gap-2 h-7 px-2.5 rounded-full text-xs font-medium" style={{ background: "var(--surface2)", color: "var(--text)" }}><MetalDot g={activePos.g} />{activePos.n}</span>
                      {priceEdit ? (
                        <span className="inline-flex items-center gap-1 text-[13px]" style={{ color: "var(--muted)" }}>
                          <input autoFocus type="text" inputMode="decimal" value={String(activePos.price ?? "").replace(".", ",")} onChange={(e) => { let v = e.target.value.replace(/[^\d.,]/g, "").replace(",", "."); const d = v.indexOf("."); if (d >= 0) v = v.slice(0, d + 1) + v.slice(d + 1).replace(/\./g, "").slice(0, 2); upd(activePos.rid, { price: v }); }} onBlur={() => setPriceEdit(false)} onKeyDown={(e) => e.key === "Enter" && setPriceEdit(false)} aria-label="Cena zł/kg" className="w-20 h-8 rounded-lg border-0 px-2 text-[14px] font-semibold tnum outline-none" style={{ background: "var(--surface2)", color: "var(--text)", fontFamily: "inherit" }} /> zł/kg
                        </span>
                      ) : (
                        <button onClick={() => setPriceEdit(true)} title="Zmień cenę dla tej pozycji" className="inline-flex items-center gap-1 text-[13px] tnum border-0 bg-transparent cursor-pointer p-1" style={{ color: "var(--muted)" }}>{pl2(activePos.price)} zł/kg <Pencil size={12} /></button>
                      )}
                    </div>
                    <div className="flex-1 flex flex-col items-center justify-center min-h-[130px]">
                      <label className="flex items-baseline justify-center gap-2 w-full">
                        <input type="text" inputMode={coarse ? "none" : "decimal"} aria-label="Masa w kg" value={wTxt} placeholder="0" onChange={(e) => { let v = e.target.value.replace(/[^\d.,]/g, "").replace(",", "."); const d = v.indexOf("."); if (d >= 0) v = v.slice(0, d + 1) + v.slice(d + 1).replace(/\./g, "").slice(0, 2); upd(activePos.rid, { w: v }); }}
                          className="sk-bigw bg-transparent border-0 outline-none text-right p-0 font-semibold tracking-tight tnum" style={{ color: activePos.w ? "var(--text)" : "var(--faint)", fontSize: 64, lineHeight: 1, width: `${Math.max(1, wTxt.length || 1) * 0.62 + 0.2}em`, maxWidth: "70%", fontFamily: "inherit", boxShadow: "none" }} />
                        <span className="text-[24px] font-medium" style={{ color: "var(--muted)" }}>kg</span>
                      </label>
                      <motion.div key={wNum} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-[18px] font-semibold tnum" style={{ color: "var(--copper)" }}>{pln(lineVal(activePos))}</motion.div>
                      {pos.length > 1 && <div className="mt-2 text-[12.5px]" style={{ color: "var(--muted)" }}>Pozycja {pos.indexOf(activePos) + 1} z {pos.length} · razem {pln(total)}</div>}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"].map((k) => (
                        <motion.button key={k} whileTap={{ scale: 0.94 }} onClick={() => key(k)} aria-label={k === "del" ? "Usuń cyfrę" : `Cyfra ${k}`} className="h-[60px] rounded-card border-0 cursor-pointer text-[26px] font-medium tnum grid place-items-center" style={{ background: "var(--surface)", color: "var(--text)" }}>
                          {k === "del" ? <Delete size={24} strokeWidth={1.6} /> : k}
                        </motion.button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <button disabled={wNum <= 0} onClick={() => { setPriceEdit(false); go(1); }} className="press h-14 rounded-card border-0 cursor-pointer font-semibold text-[16px] flex items-center justify-center gap-2 disabled:opacity-40" style={{ background: "var(--surface2)", color: "var(--text)" }}><Plus size={20} /> Metal</button>
                      <button disabled={wNum <= 0} onClick={() => { setPriceEdit(false); go(3); }} className="press h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] disabled:opacity-40">Dalej</button>
                    </div>
                  </div>
                )
              )}
              {/* ── KROK 4: PODSUMOWANIE ── */}
              {step === 3 && (
                <div className="flex flex-col h-full">
                  <div className="flex-1 overflow-y-auto px-4 pb-4" style={{ overscrollBehavior: "contain" }}>
                    <div className="text-center pt-1">
                      <div className="text-[13px]" style={{ color: "var(--muted)" }}>Do wypłaty{clientName ? " · " + clientName : ""}</div>
                      <div className="text-hero mt-1 tnum" style={{ color: "var(--text)" }}>{pln(total)}</div>
                      <div className="text-[14px] mt-1 tnum" style={{ color: "var(--muted)" }}>{kg(mass)} · {pos.length} {pos.length === 1 ? "pozycja" : pos.length < 5 ? "pozycje" : "pozycji"}</div>
                    </div>
                    <div className="mt-5 flex flex-col gap-2">
                      <AnimatePresence initial={false}>
                        {pos.map((p) => (
                          <motion.div key={p.rid} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="rounded-card flex items-center gap-3 pl-3.5 pr-1.5 py-2" style={{ background: "var(--surface)" }}>
                            <button disabled={!!wizyta} onClick={() => { if (wizyta) return; setActive(p.rid); go(2); }} aria-label={wizyta ? p.n : `Zmień wagę: ${p.n}`} className="flex-1 min-w-0 flex items-center gap-3 border-0 bg-transparent cursor-pointer text-left p-0 py-1.5">
                              <MetalDot g={p.g} />
                              <div className="flex-1 min-w-0"><div className="font-medium truncate text-[15px]" style={{ color: "var(--text)" }}>{p.n}</div><div className="text-[13px] tnum" style={{ color: numI(p.w) > 0 ? "var(--muted)" : "var(--amber)" }}>{kg(numI(p.w))} × {pl2(p.price)} zł{p.brutto != null && p.tara != null ? ` · ${kg(p.brutto)} − ${kg(p.tara)}${p.zAuta ? " − " + kg(p.zAuta) : ""}` : p.taraPoj ? ` · ${kg(p.brutto)} − pojemnik ${kg(p.taraPoj)}` : ""}</div></div>
                              <div className="font-semibold tnum text-[15px]" style={{ color: "var(--text)" }}>{pln(lineVal(p))}</div>
                            </button>
                            {!wizyta && <button onClick={() => del(p.rid)} aria-label="Usuń pozycję" className="press h-12 w-12 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer" style={{ color: "var(--muted)" }}><Trash2 size={18} strokeWidth={1.6} /></button>}
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      {!wizyta && <button onClick={() => go(1)} className="press min-h-[52px] rounded-card border-0 bg-transparent cursor-pointer font-semibold flex items-center justify-center gap-2 text-[15px]" style={{ color: "var(--copper)" }}><Plus size={18} /> Dodaj metal</button>}
                    </div>
                    <div className="text-[13px] mt-3 mb-2 px-1" style={{ color: "var(--muted)" }}>Płatność</div>
                    <div className="grid grid-cols-3 gap-2">
                      {Object.entries(PAY).map(([k, v]) => { const Ic = v.icon; return (
                        <button key={k} onClick={() => { setPayment(k); buzz(5); }} className="relative h-16 rounded-card border-0 cursor-pointer flex flex-col items-center justify-center gap-1 text-[14px] font-medium" style={{ background: "var(--surface)", color: "var(--text)" }}>
                          <span className="absolute inset-0 rounded-card transition-all duration-200" style={{ background: "rgba(16,185,129,.10)", boxShadow: "0 0 0 2px var(--copper)", opacity: payment === k ? 1 : 0, transform: payment === k ? "scale(1)" : "scale(.97)" }} />
                          <Ic size={19} className="relative" style={{ color: payment === k ? "var(--copper)" : "var(--muted)" }} /><span className="relative">{v.label}</span>
                        </button>); })}
                    </div>
                    {kind === "FPO" && (
                      <>
                        <div className="text-[13px] mt-6 mb-2 px-1" style={{ color: "var(--muted)" }}>Pochodzenie odpadów (wymóg FPO){zrodloZ && zrodlo ? " · jak ostatnio, zmień jeśli inne" : ""}</div>
                        <div className="flex flex-wrap gap-2">
                          {ZRODLA.map((z) => { const act = zrodlo === z || (z === "Inne" && zrodlo.startsWith("Inne")); return <button key={z} onClick={() => { setZrodlo(z === "Inne" ? "Inne: " : z); setZrodloZ(false); }} className="press min-h-[44px] px-4 rounded-full border-0 cursor-pointer text-[14px] font-semibold" style={{ background: act ? "var(--copper)" : "var(--surface2)", color: act ? "var(--onAccent)" : "var(--text)" }}>{z}</button>; })}
                        </div>
                        {zrodlo.startsWith("Inne") && <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Wpisz źródło pochodzenia (np. rozbiórka altany na własnej działce)" value={zrodlo.slice(6)} onChange={(e) => setZrodlo("Inne: " + e.target.value)} />}
                        <div className="text-[13px] mt-5 mb-2 px-1" style={{ color: "var(--muted)" }}>Z czego powstały odpady</div>
                        <div className="flex flex-wrap gap-2">
                          {PRODUKTY.map((pr) => <button key={pr} onClick={() => setProdukt(produkt === pr ? "" : pr)} className="press min-h-[48px] px-3.5 rounded-full border-0 cursor-pointer text-[13.5px] font-semibold" style={{ background: produkt === pr ? "var(--copper)" : "var(--surface2)", color: produkt === pr ? "var(--onAccent)" : "var(--text)" }}>{pr}</button>)}
                        </div>
                        <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Albo wpisz (np. stare grzejniki żeliwne)" value={produkt} onChange={(e) => setProdukt(e.target.value)} />
                        <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Uwagi (opcjonalnie)" value={uwagi} onChange={(e) => setUwagi(e.target.value)} />
                        <label className="mt-3 flex gap-3 items-start p-3.5 rounded-card cursor-pointer" style={{ background: oswOk ? "rgba(16,185,129,.10)" : "var(--surface)", boxShadow: oswOk ? "0 0 0 1.5px var(--green)" : "none" }}>
                          <input type="checkbox" checked={oswOk} onChange={(e) => setOswOk(e.target.checked)} className="w-5 h-5 mt-0.5 shrink-0" style={{ accentColor: "#10B981" }} />
                          <span className="text-[13px] leading-relaxed" style={{ color: "var(--text)" }}><b>Oświadczenie przekazującego:</b> odpady stanowią moją własność, pochodzą z legalnego źródła wskazanego powyżej, są wolne od praw i roszczeń osób trzecich i nie pochodzą z czynu zabronionego. Świadomy(-a) odpowiedzialności karnej (art. 291–292 k.k.).</span>
                        </label>
                      </>
                    )}
                    {!wizyta && <input id="tw-foto" type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { const url = await resizeImage(f); setPhoto(url); } catch (er) {} e.target.value = ""; }} />}
                    {!wizyta && <button onClick={() => { if (photo) setPhoto(false); else document.getElementById("tw-foto").click(); }} className="press w-full mt-3 h-[52px] rounded-ctl border-0 cursor-pointer flex items-center justify-center gap-2 font-semibold text-[15px]" style={{ background: "var(--surface2)", color: photo ? "var(--green)" : "var(--text)" }}>
                      {photo ? <><Check size={17} /> Zdjęcie dodane — dotknij, by usunąć</> : <><Camera size={17} /> Dodaj zdjęcie towaru</>}
                    </button>}
                  </div>
                  <div className="px-4 pt-2" style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}>
                    <AnimatePresence>{err && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2 items-center mb-2.5 px-3 py-2.5 rounded-ctl text-[14px] font-medium" style={{ background: "rgba(239,68,68,.12)", color: "var(--red)" }}><AlertTriangle size={16} className="shrink-0" />{err}</motion.div>}</AnimatePresence>
                    <button onClick={submit} disabled={busy} aria-busy={busy} className="press w-full h-16 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[17px] flex items-center justify-center gap-2 shadow-glowGreen disabled:opacity-80">{busy ? <>Nadaję numer…</> : <><Check size={22} strokeWidth={2.4} /> Zapisz przyjęcie · {pln(total)}</>}</button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          {err && step !== 3 && <div className="absolute left-4 right-4 bottom-4 z-10 flex gap-2 items-center px-3 py-2.5 rounded-ctl text-[14px] font-medium" style={{ background: "var(--surface2)", color: "var(--red)", boxShadow: "var(--sh-lift)" }}><AlertTriangle size={16} className="shrink-0" />{err}</div>}
        </div>
        {/* mikro-nagroda po zapisie */}
        <AnimatePresence>
          {saved && (
            <motion.div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5" style={{ background: "var(--bg)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="h-28 w-28 rounded-full grid place-items-center shadow-glowGreen" style={{ background: "rgba(16,185,129,.15)" }}>
                <svg viewBox="0 0 52 52" width="64" height="64"><motion.path d="M14 27 l8 8 l16 -18" fill="none" stroke="#10B981" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.15, ease: "easeOut" }} /></svg>
              </motion.div>
              <motion.div initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }} className="text-center">
                <div className="text-[22px] font-semibold" style={{ color: "var(--text)" }}>Zapisano</div>
                <div className="mt-1 tnum" style={{ color: "var(--muted)" }}>{pln(total)}{clientName ? " · " + clientName : ""}</div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
