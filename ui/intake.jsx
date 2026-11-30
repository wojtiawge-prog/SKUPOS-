// SkupOS — „Nowe przyjęcie” jako kreator: Klient → Metal → Waga → Podsumowanie.
// Logika (walidacja FPO/KPO, dane do commitIntake, ostrzeżenia, stały klient) przeniesiona 1:1 ze starego Intake.
import React, { useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronLeft, X, User, Building2, Truck, BadgeCheck, ChevronRight, Camera, Check, Trash2, Plus, AlertTriangle, FileText, Search, Delete, Scale } from "lucide-react";
import { cn, ICON, buzz, MetalDot, FilterChip } from "./kit.jsx";
import { L } from "./lib.js";

const STEPS = ["Klient", "Metal", "Waga", "Podsumowanie"];
const ZRODLA = ["Własne gospodarstwo domowe", "Własna działalność / demontaż", "Inne"];
const PRODUKTY = ["Rury i rynny", "Felgi", "Kable z remontu", "Sprzęt AGD", "Części maszyn", "Konstrukcja stalowa", "Akumulator samochodowy"];
const field = "w-full h-[52px] rounded-ctl border-0 px-4 text-[16px] outline-none box-border";
const fieldStyle = { background: "var(--field)", color: "var(--text)", fontFamily: "inherit" };

export function IntakeWizard({ materials, mm, company, onClose, commitIntake, tx }) {
  const reduce = useReducedMotion();
  const { uid, r2, kg, pln, lineVal, resizeImage, DocOverlay, PAY, C, fnorm } = L;
  // ── stan (jak w starym Intake) ──
  const [kind, setKind] = useState("FPO");
  const [osoba, setOsoba] = useState({ imie: "", nazwisko: "", adres: "", dowod: "", scanned: false });
  const [firma, setFirma] = useState({ nazwa: "", nip: "" });
  const [plate, setPlate] = useState("");
  const [pos, setPos] = useState([]);
  const [payment, setPayment] = useState("gotowka");
  const [photo, setPhoto] = useState(false);
  const [zrodlo, setZrodlo] = useState("");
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
  const go = (s) => { setDir(s > step ? 1 : -1); setStep(s); setErr(""); buzz(6); };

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
    if (prevTx.osoba) { setKind("FPO"); setOsoba({ imie: prevTx.osoba.imie || "", nazwisko: prevTx.osoba.nazwisko || "", adres: prevTx.osoba.adres || "", dowod: prevTx.osoba.dowod || "", scanned: false }); }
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
      if (m && m.buy > 0 && cena > 0) { const od = Math.abs(cena - m.buy) / m.buy; if (od > 0.4) o.push(`${p.n}: cena ${cena.toFixed(2)} zł/kg mocno odbiega od cennika (${m.buy.toFixed(2)} zł/kg) — sprawdź literówkę.`); }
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
  const fail = (msg, s) => { setErr(msg); if (s !== step) { setDir(s > step ? 1 : -1); setStep(s); } buzz([30, 40, 30]); };
  const submit = () => {
    if (!pos.length || mass <= 0) return fail("Dodaj co najmniej jedną pozycję z masą.", pos.length ? 2 : 1);
    if (kind === "FPO" && (!osoba.imie.trim() || !osoba.nazwisko.trim() || !osoba.adres.trim())) return fail("Uzupełnij dane przekazującego — bez adresu nie wolno przyjąć (wymóg FPO).", 0);
    if (kind === "FPO" && (!zrodlo.trim() || zrodlo.trim() === "Inne:")) return fail("Wskaż źródło pochodzenia odpadów (wymóg ustawowy FPO).", 3);
    if (kind === "FPO" && !oswOk) return fail("Przekazujący musi potwierdzić oświadczenie o pochodzeniu odpadów.", 3);
    if (kind === "KPO" && (!firma.nazwa.trim() || !firma.nip.trim())) return fail("Uzupełnij nazwę firmy i NIP.", 0);
    const data = { kind, payment, plate: plate.trim().toUpperCase(), pos: pos.map(({ rid, ...r }) => ({ ...r, w: numI(r.w), price: numI(r.price) })), ...(photo ? { photo } : {}), ...(kind === "FPO" ? { osoba, zrodlo: zrodlo.trim(), osw: true, ...(produkt.trim() ? { produkt: produkt.trim() } : {}), ...(uwagi.trim() ? { uwagi: uwagi.trim() } : {}) } : { firma }) };
    const t = commitIntake(data);
    setErr("");
    setSaved(t);
    buzz([18, 50, 18]);
    setTimeout(() => setResult(t), reduce ? 50 : 750);
  };
  if (result) return React.createElement(DocOverlay, { tx: result, company, onClose, onNew: () => { setResult(null); setSaved(null); setOsoba({ imie: "", nazwisko: "", adres: "", dowod: "", scanned: false }); setFirma({ nazwa: "", nip: "" }); setPlate(""); setPos([]); setPhoto(false); setZrodlo(""); setProdukt(""); setUwagi(""); setOswOk(false); setErr(""); setStep(0); }, created: true });

  const stepDone = [kind === "FPO" ? !!(osoba.imie.trim() && osoba.nazwisko.trim() && osoba.adres.trim()) : !!(firma.nazwa.trim() && firma.nip.trim()), pos.length > 0, pos.length > 0 && mass > 0, false];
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
  const matches = (m) => (!fam || m.g === fam) && (!q.trim() || fnorm(m.n).includes(fnorm(q)) || (C[m.g] && C[m.g].code.includes(q.trim())));
  const variants = { enter: (d) => ({ x: reduce ? 0 : d * 36, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d) => ({ x: reduce ? 0 : d * -36, opacity: 0 }) };
  const nextLabel = ["Dalej: towar", "Dalej: waga", "Dalej: podsumowanie"][step];

  return (
    <div className="fixed inset-0 z-[70] lg:grid lg:place-items-center" style={{ position: "fixed" }}>
      <div className="hidden lg:block absolute inset-0" style={{ background: "rgba(0,0,0,.65)", backdropFilter: "blur(3px)" }} onClick={onClose} />
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 360, damping: 34 }}
        className="relative h-full w-full max-w-[480px] mx-auto lg:h-[min(900px,94vh)] lg:max-w-[600px] lg:rounded-[24px] flex flex-col overflow-hidden" style={{ background: "var(--bg)", boxShadow: "0 0 0 1px var(--line), 0 30px 80px -30px rgba(0,0,0,.8)" }}>
        {/* nagłówek + postęp */}
        <div className="px-3 pb-3" style={{ paddingTop: "max(10px, env(safe-area-inset-top))" }}>
          <div className="flex items-center gap-2 h-12">
            <button onClick={() => (step === 0 ? onClose() : go(step - 1))} aria-label="Wstecz" className="press h-12 w-12 grid place-items-center rounded-full border-0 cursor-pointer bg-transparent" style={{ color: "var(--muted)" }}><ChevronLeft {...ICON} size={24} /></button>
            <div className="flex-1 text-center min-w-0">
              <div className="text-[12.5px]" style={{ color: "var(--muted)" }}>{kind === "FPO" ? "Formularz Przyjęcia Odpadów Metali" : "Karta Przekazania Odpadu"}</div>
              <div className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>Nowe przyjęcie</div>
            </div>
            <button onClick={onClose} aria-label="Zamknij" className="press h-12 w-12 grid place-items-center rounded-full border-0 cursor-pointer bg-transparent" style={{ color: "var(--muted)" }}><X {...ICON} size={22} /></button>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {STEPS.map((s, i) => (
              <button key={s} onClick={() => go(i)} className="border-0 bg-transparent cursor-pointer p-0 text-left" aria-label={`Krok ${i + 1}: ${s}`}>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface3)" }}><motion.div className="h-full bg-primary" initial={false} animate={{ width: i <= step ? "100%" : stepDone[i] ? "100%" : "0%", opacity: i <= step ? 1 : 0.45 }} transition={{ type: "spring", stiffness: 300, damping: 30 }} /></div>
                <div className="mt-1.5 text-[11.5px] font-medium truncate" style={{ color: i === step ? "var(--text)" : "var(--muted)" }}>{s}</div>
              </button>
            ))}
          </div>
        </div>
        {/* ostrzeżenia */}
        {ostrzezenia.length > 0 && (
          <div className="mx-4 mb-2 rounded-ctl px-3.5 py-2.5" style={{ background: "rgba(245,158,11,.12)" }}>
            <button onClick={() => setWarnOpen(!warnOpen)} className="w-full flex items-center gap-2 border-0 bg-transparent cursor-pointer p-0 text-left font-semibold text-[14px]" style={{ color: "var(--amber)" }}><AlertTriangle size={16} /> Sprawdź dane ({ostrzezenia.length})<span className="ml-auto text-[12.5px] font-medium opacity-70">{warnOpen ? "ukryj" : "pokaż"}</span></button>
            {warnOpen && ostrzezenia.map((w, i) => <div key={i} className="text-[13.5px] leading-snug mt-1.5 pl-6" style={{ color: "var(--text)" }}>• {w}</div>)}
          </div>
        )}
        {/* treść kroku */}
        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence custom={dir} mode="popLayout" initial={false}>
            <motion.div key={step} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0 overflow-y-auto px-4 pb-6" style={{ overscrollBehavior: "contain" }}>
              {step === 0 && (
                <div>
                  <div className="flex rounded-ctl p-1 relative" style={{ background: "var(--surface)" }}>
                    {[["FPO", "Osoba fizyczna", User], ["KPO", "Firma", Building2]].map(([k, l, Ic]) => (
                      <button key={k} onClick={() => setKind(k)} className="relative flex-1 h-12 rounded-[10px] border-0 bg-transparent cursor-pointer flex items-center justify-center gap-2 text-[15px] font-semibold" style={{ color: kind === k ? "var(--text)" : "var(--muted)" }}>
                        {kind === k && <motion.span layoutId="kind-pill" className="absolute inset-0 rounded-[10px]" style={{ background: "var(--surface3)" }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                        <Ic size={17} className="relative" /><span className="relative">{l}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 rounded-card p-3.5 flex items-center gap-3" style={{ background: "var(--surface)" }}>
                    <div className="h-10 w-10 rounded-ctl grid place-items-center shrink-0" style={{ background: "var(--surface2)", color: "var(--muted)" }}><Truck size={19} /></div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium" style={{ color: "var(--muted)" }}>Nr rejestracyjny pojazdu</div>
                      <input value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="np. SK 12345" className="sk-plate w-full border-0 outline-none bg-transparent p-0 mt-0.5 text-[19px] font-semibold tracking-wide" style={{ color: "var(--text)", boxShadow: "none" }} />
                    </div>
                    <span className="text-[12px] text-right max-w-[90px] leading-tight" style={{ color: "var(--faint)" }}>rozpozna stałego klienta</span>
                  </div>
                  {prevTx && prevUsed !== plateKey && (
                    <motion.button initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} onClick={fillPrev} className="press w-full mt-2.5 flex items-center gap-3 p-3.5 rounded-card border-0 cursor-pointer text-left" style={{ background: "rgba(16,185,129,.12)", boxShadow: "0 0 0 1px rgba(16,185,129,.35)" }}>
                      <BadgeCheck size={24} style={{ color: "var(--green)" }} />
                      <div className="flex-1 min-w-0"><div className="font-semibold text-[15px]" style={{ color: "var(--text)" }}>Stały klient: {prevName || plate}</div><div className="text-[13.5px] mt-0.5" style={{ color: "var(--muted)" }}>Wizyt: {prevVisits} · dotknij, aby uzupełnić dane i ostatnie towary</div></div>
                      <ChevronRight size={20} style={{ color: "var(--green)" }} />
                    </motion.button>
                  )}
                  {kind === "FPO" ? (
                    <div className="mt-5">
                      <div className="text-[13.5px] font-medium mb-2 px-1" style={{ color: "var(--muted)" }}>Dane przekazującego</div>
                      <div className="flex gap-2.5"><input className={field} style={fieldStyle} placeholder="Imię" value={osoba.imie} onChange={(e) => setOsoba({ ...osoba, imie: e.target.value })} /><input className={field} style={fieldStyle} placeholder="Nazwisko" value={osoba.nazwisko} onChange={(e) => setOsoba({ ...osoba, nazwisko: e.target.value })} /></div>
                      <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Adres zamieszkania (wymagany)" value={osoba.adres} onChange={(e) => setOsoba({ ...osoba, adres: e.target.value })} />
                      <div className="flex gap-2.5 mt-2.5">
                        <input className={cn(field, "flex-1")} style={fieldStyle} placeholder="Nr dowodu" value={osoba.dowod} onChange={(e) => setOsoba({ ...osoba, dowod: e.target.value })} />
                        <input id="dowod-foto" type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { const url = await resizeImage(f); setOsoba({ ...osoba, scanned: true, dowodFoto: url }); } catch (er) {} e.target.value = ""; }} />
                        <button onClick={() => { if (osoba.scanned) setOsoba({ ...osoba, scanned: false, dowodFoto: null }); else document.getElementById("dowod-foto").click(); }} className="press shrink-0 h-[52px] px-4 rounded-ctl border-0 cursor-pointer flex items-center gap-2 text-[14.5px] font-semibold" style={{ background: "var(--surface2)", color: osoba.scanned ? "var(--green)" : "var(--text)" }}>
                          {osoba.scanned ? <><Check size={16} /> Zdjęcie dowodu</> : <><Camera size={16} /> Zdjęcie dowodu</>}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5">
                      <div className="text-[13.5px] font-medium mb-2 px-1" style={{ color: "var(--muted)" }}>Dane firmy (KPO z BDO)</div>
                      <input className={field} style={fieldStyle} placeholder="Nazwa firmy" value={firma.nazwa} onChange={(e) => setFirma({ ...firma, nazwa: e.target.value })} />
                      <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="NIP" inputMode="numeric" value={firma.nip} onChange={(e) => setFirma({ ...firma, nip: e.target.value })} />
                    </div>
                  )}
                </div>
              )}
              {step === 1 && (
                <div>
                  <div className="relative">
                    <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--faint)" }} />
                    <input className={cn(field, "pl-11")} style={fieldStyle} placeholder="Szukaj (np. miedź, 17 04…)" value={q} onChange={(e) => setQ(e.target.value)} />
                  </div>
                  <div className="mt-3 -mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    <FilterChip active={!fam} onClick={() => setFam(null)}>Wszystkie</FilterChip>
                    {Object.keys(C).filter((g) => materials.some((m) => m.g === g)).map((g) => (
                      <button key={g} onClick={() => setFam(fam === g ? null : g)} className={cn("press h-9 px-3.5 rounded-full text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 border-0 cursor-pointer", fam === g ? "bg-fg text-bg" : "bg-surface2 text-fg")}><MetalDot g={g} />{C[g].label.split(",")[0]}</button>
                    ))}
                  </div>
                  {!q && !fam && topMats.length > 0 && (
                    <>
                      <div className="text-[13px] font-medium mt-4 mb-2 px-1" style={{ color: "var(--muted)" }}>Najczęściej skupowane</div>
                      <div className="grid grid-cols-2 gap-2.5">{topMats.map((m) => <MatTile key={"t" + m.id} m={m} onPick={addPos} inPos={pos.some((p) => p.matId === m.id)} />)}</div>
                      <div className="text-[13px] font-medium mt-5 mb-2 px-1" style={{ color: "var(--muted)" }}>Cały cennik</div>
                    </>
                  )}
                  <div className={cn("grid grid-cols-2 gap-2.5", (q || fam || !topMats.length) && "mt-4")}>{materials.filter(matches).map((m) => <MatTile key={m.id} m={m} onPick={addPos} inPos={pos.some((p) => p.matId === m.id)} />)}</div>
                  {!materials.filter(matches).length && <div className="text-center py-8 text-[14px]" style={{ color: "var(--muted)" }}>Nic nie pasuje do „{q}”.</div>}
                </div>
              )}
              {step === 2 && (
                <div>
                  {pos.length === 0 ? (
                    <div className="flex flex-col items-center text-center py-12 gap-3">
                      <div className="h-14 w-14 rounded-card grid place-items-center" style={{ background: "var(--surface2)", color: "var(--muted)" }}><Scale size={26} strokeWidth={1.5} /></div>
                      <div className="text-[15px] font-semibold" style={{ color: "var(--text)" }}>Najpierw wybierz metal</div>
                      <button onClick={() => go(1)} className="press h-12 px-5 rounded-ctl bg-primary text-onprimary font-semibold border-0 cursor-pointer">Wybierz metal</button>
                    </div>
                  ) : (
                    <>
                      {pos.map((p) => {
                        const on = activePos && p.rid === activePos.rid;
                        return (
                          <motion.div layout key={p.rid} onClick={() => setActive(p.rid)} className="rounded-card p-3.5 mb-2.5 cursor-pointer" style={{ background: "var(--surface)", boxShadow: on ? "0 0 0 2px rgba(16,185,129,.7)" : "var(--sh-card)" }}>
                            <div className="flex items-center gap-2.5">
                              <MetalDot g={p.g} size={11} />
                              <div className="flex-1 min-w-0"><div className="text-[15px] font-semibold truncate" style={{ color: "var(--text)" }}>{p.n}</div><div className="text-[12px] font-mono" style={{ color: C[p.g] ? C[p.g].color : "var(--muted)", fontFamily: "var(--code)" }}>{C[p.g] ? C[p.g].code : ""}</div></div>
                              <button onClick={(e) => { e.stopPropagation(); del(p.rid); }} title="Usuń pozycję" aria-label="Usuń pozycję" className="press h-11 w-11 -mr-1 grid place-items-center rounded-full border-0 bg-transparent cursor-pointer" style={{ color: "var(--faint)" }}><Trash2 size={17} /></button>
                            </div>
                            <div className="flex gap-2.5 mt-2.5 items-end">
                              <label className="flex-[1.4] min-w-0"><div className="text-[12.5px] mb-1" style={{ color: "var(--muted)" }}>Masa (kg)</div>
                                <input type="number" inputMode="decimal" autoFocus={on && typeof window !== "undefined" && window.innerWidth >= 1024} value={p.w || ""} placeholder="0" onFocus={() => setActive(p.rid)} onChange={(e) => upd(p.rid, { w: e.target.value })} className={cn(field, "text-[22px] font-semibold tnum")} style={fieldStyle} /></label>
                              <label className="flex-1 min-w-0"><div className="text-[12.5px] mb-1" style={{ color: "var(--muted)" }}>Cena zł/kg</div>
                                <input type="number" inputMode="decimal" value={p.price} placeholder="0.00" onChange={(e) => upd(p.rid, { price: e.target.value })} className={cn(field, "text-[18px] font-semibold tnum")} style={fieldStyle} /></label>
                            </div>
                            <div className="flex justify-between items-center mt-2.5 text-[14px]"><span style={{ color: "var(--muted)" }}>Wartość pozycji</span><span className="font-semibold tnum" style={{ color: "var(--copper)" }}>{pln(lineVal(p))}</span></div>
                          </motion.div>
                        );
                      })}
                      <button onClick={() => go(1)} className="press w-full h-12 rounded-ctl border-0 cursor-pointer flex items-center justify-center gap-2 font-semibold text-[15px] bg-transparent" style={{ color: "var(--copper)", boxShadow: "inset 0 0 0 1.5px rgba(16,185,129,.4)" }}><Plus size={18} /> Kolejny metal</button>
                      {/* duża klawiatura (telefon, rękawice) */}
                      {activePos && (
                        <div className="lg:hidden mt-4">
                          <div className="text-[12.5px] mb-2 px-1" style={{ color: "var(--muted)" }}>Klawiatura: {activePos.n}</div>
                          <div className="grid grid-cols-3 gap-2">
                            {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"].map((k) => (
                              <motion.button key={k} whileTap={{ scale: 0.94 }} onClick={() => key(k)} aria-label={k === "del" ? "Usuń cyfrę" : `Cyfra ${k}`} className="h-14 rounded-card border-0 cursor-pointer text-[24px] font-medium tnum grid place-items-center" style={{ background: "var(--surface)", color: "var(--text)" }}>
                                {k === "del" ? <Delete size={22} strokeWidth={1.6} /> : k}
                              </motion.button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {step === 3 && (
                <div>
                  <div className="text-center pt-1">
                    <div className="text-[13px]" style={{ color: "var(--muted)" }}>Do wypłaty{(kind === "FPO" ? `${osoba.imie} ${osoba.nazwisko}` : firma.nazwa).trim() ? " · " + (kind === "FPO" ? `${osoba.imie} ${osoba.nazwisko}` : firma.nazwa).trim() : ""}</div>
                    <div className="text-hero mt-1 tnum" style={{ color: "var(--text)" }}>{pln(total)}</div>
                    <div className="text-[14px] mt-1 tnum" style={{ color: "var(--muted)" }}>{kg(mass)} · {pos.length} {pos.length === 1 ? "pozycja" : pos.length < 5 ? "pozycje" : "pozycji"}</div>
                  </div>
                  <div className="mt-4 rounded-card overflow-hidden" style={{ background: "var(--surface)" }}>
                    {pos.map((p, i) => (
                      <button key={p.rid} onClick={() => { setActive(p.rid); go(2); }} className="w-full flex items-center gap-3 px-3.5 py-3 border-0 bg-transparent cursor-pointer text-left" style={{ borderTop: i ? "1px solid var(--line)" : "none" }}>
                        <MetalDot g={p.g} /><span className="flex-1 min-w-0 truncate text-[14.5px]" style={{ color: "var(--text)" }}>{p.n}</span>
                        <span className="text-[13px] tnum" style={{ color: "var(--muted)" }}>{kg(numI(p.w))}</span><span className="text-[14.5px] font-semibold tnum w-24 text-right" style={{ color: "var(--text)" }}>{pln(lineVal(p))}</span>
                      </button>
                    ))}
                  </div>
                  {kind === "FPO" && (
                    <>
                      <div className="text-[13.5px] font-medium mt-6 mb-2 px-1" style={{ color: "var(--muted)" }}>Pochodzenie odpadów</div>
                      <div className="flex flex-wrap gap-2">
                        {ZRODLA.map((z) => { const act = zrodlo === z || (z === "Inne" && zrodlo.startsWith("Inne")); return <button key={z} onClick={() => setZrodlo(z === "Inne" ? "Inne: " : z)} className="press min-h-[44px] px-4 rounded-full border-0 cursor-pointer text-[14px] font-semibold" style={{ background: act ? "var(--copper)" : "var(--surface2)", color: act ? "var(--onAccent)" : "var(--text)" }}>{z}</button>; })}
                      </div>
                      {zrodlo.startsWith("Inne") && <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Wpisz źródło pochodzenia (np. rozbiórka altany na własnej działce)" value={zrodlo.slice(6)} onChange={(e) => setZrodlo("Inne: " + e.target.value)} />}
                      <div className="text-[13.5px] font-medium mt-5 mb-2 px-1" style={{ color: "var(--muted)" }}>Z czego powstały odpady (rodzaj produktu)</div>
                      <div className="flex flex-wrap gap-2">
                        {PRODUKTY.map((pr) => <button key={pr} onClick={() => setProdukt(produkt === pr ? "" : pr)} className="press min-h-[40px] px-3.5 rounded-full border-0 cursor-pointer text-[13.5px] font-semibold" style={{ background: produkt === pr ? "var(--copper)" : "var(--surface2)", color: produkt === pr ? "var(--onAccent)" : "var(--text)" }}>{pr}</button>)}
                      </div>
                      <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Albo wpisz (np. stare grzejniki żeliwne)" value={produkt} onChange={(e) => setProdukt(e.target.value)} />
                      <input className={cn(field, "mt-2.5")} style={fieldStyle} placeholder="Uwagi (opcjonalnie)" value={uwagi} onChange={(e) => setUwagi(e.target.value)} />
                      <label className="mt-3 flex gap-3 items-start p-3.5 rounded-card cursor-pointer" style={{ background: oswOk ? "rgba(16,185,129,.10)" : "var(--surface)", boxShadow: oswOk ? "0 0 0 1.5px var(--green)" : "none" }}>
                        <input type="checkbox" checked={oswOk} onChange={(e) => setOswOk(e.target.checked)} className="w-5 h-5 mt-0.5 shrink-0" style={{ accentColor: "#10B981" }} />
                        <span className="text-[13px] leading-relaxed" style={{ color: "var(--text)" }}><b>Oświadczenie przekazującego:</b> odpady stanowią moją własność, pochodzą z legalnego źródła wskazanego powyżej, są wolne od praw i roszczeń osób trzecich i nie pochodzą z czynu zabronionego. Świadomy(-a) odpowiedzialności karnej (art. 291–292 k.k.).</span>
                      </label>
                    </>
                  )}
                  <div className="text-[13.5px] font-medium mt-6 mb-2 px-1" style={{ color: "var(--muted)" }}>Forma płatności</div>
                  <div className="grid grid-cols-3 gap-2">
                    {Object.entries(PAY).map(([k, v]) => { const Ic = v.icon; return (
                      <button key={k} onClick={() => { setPayment(k); buzz(5); }} className="relative h-16 rounded-card border-0 cursor-pointer flex flex-col items-center justify-center gap-1 text-[14px] font-semibold" style={{ background: "var(--surface)", color: "var(--text)" }}>
                        {payment === k && <motion.span layoutId="pay-pill" className="absolute inset-0 rounded-card" style={{ background: "rgba(16,185,129,.12)", boxShadow: "0 0 0 2px var(--copper)" }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                        <Ic size={19} className="relative" style={{ color: payment === k ? "var(--copper)" : "var(--muted)" }} /><span className="relative">{v.label}</span>
                      </button>); })}
                  </div>
                  <input id="tw-foto" type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; try { const url = await resizeImage(f); setPhoto(url); } catch (er) {} e.target.value = ""; }} />
                  <button onClick={() => { if (photo) setPhoto(false); else document.getElementById("tw-foto").click(); }} className="press w-full mt-3 h-[52px] rounded-ctl border-0 cursor-pointer flex items-center justify-center gap-2 font-semibold text-[15px]" style={{ background: "var(--surface2)", color: photo ? "var(--green)" : "var(--text)" }}>
                    {photo ? <><Check size={17} /> Zdjęcie dodane — kliknij, by usunąć</> : <><Camera size={17} /> Dodaj zdjęcie towaru</>}
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        {/* stopka: kwota + akcja */}
        <div className="px-4 pt-3" style={{ background: "var(--surface)", boxShadow: "0 -1px 0 var(--line)", paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}>
          <AnimatePresence>{err && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2 items-center mb-2.5 px-3 py-2.5 rounded-ctl text-[14px] font-medium" style={{ background: "rgba(239,68,68,.12)", color: "var(--red)" }}><AlertTriangle size={16} className="shrink-0" />{err}</motion.div>}</AnimatePresence>
          {step < 3 && <div className="flex items-center justify-between mb-2.5"><span className="text-[14px] font-medium" style={{ color: "var(--muted)" }}>Do wypłaty</span><span className="text-[24px] font-semibold tnum tracking-tight" style={{ color: "var(--text)" }}>{pln(total)}</span></div>}
          {step < 3 ? (
            <button onClick={() => go(step + 1)} className="press w-full h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] flex items-center justify-center gap-2 shadow-glowGreen">{nextLabel} <ChevronRight size={19} /></button>
          ) : (
            <button onClick={submit} className="press w-full h-14 rounded-card bg-primary text-onprimary border-0 cursor-pointer font-semibold text-[16px] flex items-center justify-center gap-2 shadow-glowGreen"><FileText size={19} /> {kind === "FPO" ? "Wystaw FPO i wypłać" : "Zapisz i wystaw KPO"}</button>
          )}
        </div>
        {/* mikro-nagroda po zapisie */}
        <AnimatePresence>
          {saved && (
            <motion.div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-5" style={{ background: "var(--bg)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="h-28 w-28 rounded-full grid place-items-center shadow-glowGreen" style={{ background: "rgba(16,185,129,.15)" }}>
                <svg viewBox="0 0 52 52" width="64" height="64"><motion.path d="M14 27 l8 8 l16 -18" fill="none" stroke="#10B981" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.12, ease: "easeOut" }} /></svg>
              </motion.div>
              <motion.div initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="text-center">
                <div className="text-[22px] font-semibold" style={{ color: "var(--text)" }}>Zapisano {saved.no || ""}</div>
                <div className="mt-1 tnum" style={{ color: "var(--muted)" }}>{pln(total)} · wystawiam dokument…</div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

function MatTile({ m, onPick, inPos }) {
  const { C } = L;
  return (
    <button onClick={() => onPick(m)} className="press relative min-h-[76px] rounded-card border-0 cursor-pointer p-3.5 text-left overflow-hidden" style={{ background: "var(--surface)", boxShadow: inPos ? "0 0 0 1.5px rgba(16,185,129,.55)" : "none" }}>
      <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full" style={{ background: C[m.g] ? C[m.g].color : "#888" }} />
      <div className="text-[14.5px] font-semibold leading-snug pl-1.5 pr-4" style={{ color: "var(--text)" }}>{m.n}</div>
      <div className="text-[13px] tnum mt-1 pl-1.5" style={{ color: "var(--muted)" }}>{(+m.buy || 0).toFixed(2)} zł/kg</div>
      {inPos && <Check size={15} className="absolute top-3 right-3" style={{ color: "var(--copper)" }} />}
    </button>
  );
}
