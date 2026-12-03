// SkupOS — szkielet nowego wyglądu: sidebar (desktop), dolny pasek + FAB (mobile), command palette (Ctrl+K)
import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, ChevronsLeft, ChevronsRight, ChevronDown, CornerDownLeft, User, Receipt, Coins, MoreHorizontal, MapPin } from "lucide-react";
import { cn, ICON, buzz, zl } from "./kit.jsx";
import { L } from "./lib.js";

const spring = { type: "spring", stiffness: 420, damping: 34 };

function SideItem({ item, active, collapsed, onClick, badge }) {
  const Icon = item.icon;
  return (
    <button onClick={onClick} aria-current={active ? "page" : undefined}
      className={cn("group relative w-full h-12 flex items-center gap-3 rounded-ctl px-3 text-[14.5px] font-medium border-0 bg-transparent cursor-pointer transition-colors text-left",
        active ? "text-fg" : "text-muted hover:text-fg hover:bg-surface2/60", collapsed && "justify-center px-0")}>
      {active && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-ctl bg-surface2 shadow-card" transition={spring} />}
      {active && <motion.span layoutId="side-bar" className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-primary" transition={spring} />}
      <Icon {...ICON} className={cn("relative shrink-0", active && "text-primary")} />
      {!collapsed && <span className="relative truncate">{item.label}</span>}
      {badge ? <span className={cn("relative ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-warn/20 text-warn text-[11px] font-bold grid place-items-center tnum", collapsed && "absolute top-1 right-2 ml-0 min-w-[16px] h-4 px-1 text-[10px]")}>{badge}</span> : null}
      {collapsed && <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-surface3 text-fg text-[13px] whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shadow-lift z-50">{item.label}</span>}
    </button>
  );
}

const ICON_SRC = (typeof location !== "undefined" && /\/klient\//.test(location.pathname) ? "../" : "") + "icon.svg";
const monogram = (name) => { const w = String(name || "").replace(/sp\.?\s*z\s*o\.?\s*o\.?|s\.?a\.?|s\.c\./gi, "").trim().split(/[\s\-]+/).filter(Boolean); if (!w.length) return "S"; return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); };
export function Sidebar({ main, more, activeId, onPick, canIn, onIntake, intakeLabel = "Nowe przyjęcie", collapsed, setCollapsed, onSearch, userName, userRole, onUser, badges = {}, company }) {
  const moreActive = more.some((m) => m.id === activeId);
  const [open, setOpen] = useState(moreActive);
  useEffect(() => { if (moreActive) setOpen(true); }, [moreActive]);
  const moreBadge = more.reduce((a, m) => a + (badges[m.id] || 0), 0);
  return (
    <motion.aside initial={false} animate={{ width: collapsed ? 72 : 240 }} transition={{ type: "spring", stiffness: 380, damping: 36 }}
      className="sk-side hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col px-3 py-5 overflow-y-auto overflow-x-visible no-scrollbar" style={{ background: "var(--sidebg)" }}>
      <div className={cn("flex items-center gap-2.5 px-2 h-10", collapsed && "justify-center px-0")}>
        <div className="h-10 w-10 rounded-ctl grid place-items-center font-bold text-[16px] shrink-0 tracking-tight" title={company || "Twój skup"} style={{ background: "rgba(16,185,129,.14)", color: "var(--copper)", boxShadow: "inset 0 0 0 1px rgba(16,185,129,.28)" }}>{monogram(company)}</div>
        {!collapsed && <div className="min-w-0"><div className="font-semibold tracking-tight leading-tight text-fg text-[16px] truncate" title={company || ""}>{company || "Twój skup"}</div><div className="flex items-center gap-1 mt-0.5 text-[11px] text-muted"><img src={ICON_SRC} alt="" width="12" height="12" style={{ borderRadius: 3 }} />SkupOS</div></div>}
      </div>
      {canIn && (
        <button onClick={onIntake} title={intakeLabel} className={cn("press mt-6 h-12 rounded-ctl bg-primary text-onprimary font-semibold text-[15px] flex items-center justify-center gap-2 border-0 cursor-pointer hover:bg-primary-hover shadow-glowGreen", collapsed && "w-12 mx-auto")}>
          <Plus size={20} strokeWidth={2.2} />{!collapsed && intakeLabel}
        </button>
      )}
      <button onClick={onSearch} title="Szukaj (Ctrl+K)" className={cn("press mt-3 h-12 rounded-ctl bg-surface/70 text-muted hover:text-fg flex items-center gap-2.5 px-3 text-sm border-0 cursor-pointer", collapsed && "w-12 mx-auto justify-center px-0")}>
        <Search {...ICON} size={18} />{!collapsed && <><span className="flex-1 text-left">Szukaj…</span><kbd className="text-[11px] px-1.5 py-0.5 rounded bg-surface2 text-muted font-sans">Ctrl K</kbd></>}
      </button>
      <div role="navigation" aria-label="Menu główne" className="sk-side-nav mt-6 flex flex-col gap-1">
        {main.map((it) => <SideItem key={it.id} item={it} active={activeId === it.id} collapsed={collapsed} badge={badges[it.id]} onClick={() => onPick(it.id)} />)}
        {more.length > 0 && (
          <>
            <button onClick={() => (collapsed ? (setCollapsed(false), setOpen(true)) : setOpen(!open))} title="Więcej" className={cn("relative w-full h-11 flex items-center gap-3 rounded-ctl px-3 text-[14.5px] font-medium border-0 bg-transparent cursor-pointer text-muted hover:text-fg hover:bg-surface2/60", collapsed && "justify-center px-0")}>
              <MoreHorizontal {...ICON} className="shrink-0" />
              {!collapsed && <span className="flex-1 text-left">Więcej</span>}
              {!collapsed && <ChevronDown size={16} className={cn("transition-transform", open && "rotate-180")} />}
              {moreBadge > 0 && (!open || collapsed) ? <span className={cn("min-w-[18px] h-[18px] px-1 rounded-full bg-warn/20 text-warn text-[10px] font-bold grid place-items-center", collapsed && "absolute top-1 right-2")}>{moreBadge}</span> : null}
            </button>
            <AnimatePresence initial={false}>
              {open && !collapsed && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden flex flex-col gap-1 pl-2">
                  {more.map((it) => <SideItem key={it.id} item={it} active={activeId === it.id} collapsed={false} badge={badges[it.id]} onClick={() => onPick(it.id)} />)}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
      <div className="mt-auto pt-4 flex flex-col gap-1">
        <button onClick={onUser} title="Konto i ustawienia" className={cn("press w-full h-12 rounded-ctl flex items-center gap-3 px-2.5 hover:bg-surface2/60 border-0 bg-transparent cursor-pointer text-left", collapsed && "justify-center px-0")}>
          <div className="h-8 w-8 rounded-full bg-surface3 grid place-items-center text-muted shrink-0"><User {...ICON} size={16} /></div>
          {!collapsed && <div className="min-w-0"><div className="text-sm font-medium truncate text-fg">{userName}</div><div className="text-[12px] text-muted truncate">{userRole} · ustawienia</div></div>}
        </button>
        <button onClick={() => setCollapsed(!collapsed)} title={collapsed ? "Rozwiń menu" : "Zwiń menu"} className={cn("press h-12 rounded-ctl text-muted hover:text-fg hover:bg-surface2/60 flex items-center gap-3 px-3 text-sm border-0 bg-transparent cursor-pointer", collapsed && "justify-center px-0")}>
          {collapsed ? <ChevronsRight {...ICON} size={18} /> : <><ChevronsLeft {...ICON} size={18} /> Zwiń</>}
        </button>
      </div>
    </motion.aside>
  );
}

/* Mobile: dolny pasek (4 sekcje + centralny FAB). Etykiety przycisków = test e2e. */
export function MobileNav({ items, onIntake, canIn, intakeLabel = "Nowe przyjęcie", intakeShort = "Przyjęcie" }) {
  const btn = (it) => {
    const Icon = it.icon;
    return (
      <button key={it.id} onClick={it.onClick} aria-current={it.on ? "page" : undefined} className="relative flex-1 min-w-0 h-[60px] flex flex-col items-center justify-center gap-1 border-0 bg-transparent cursor-pointer p-0">
        {it.on && <motion.span layoutId="mnav-pill" className="absolute top-1.5 h-8 w-14 rounded-full bg-primary/15" transition={spring} />}
        <Icon {...ICON} className={cn("relative", it.on ? "text-primary" : "text-muted")} />
        <span className={cn("relative text-[11px] font-medium leading-none", it.on ? "text-fg" : "text-muted")}>{it.label}</span>
        {it.badge ? <span className="absolute top-1.5 right-[calc(50%-22px)] min-w-[16px] h-4 px-1 rounded-full bg-warn text-[10px] font-bold text-black grid place-items-center">{it.badge}</span> : null}
      </button>
    );
  };
  const els = items.map(btn);
  if (canIn) els.splice(Math.min(2, els.length), 0, (
    <button key="intake" onClick={() => { buzz(8); onIntake(); }} aria-label={intakeLabel} className="sk-fab relative flex-1 min-w-0 flex flex-col items-center justify-start gap-1 border-0 bg-transparent cursor-pointer p-0">
      <motion.span whileTap={{ scale: 0.92 }} className="-mt-6 h-[60px] w-[60px] rounded-full bg-primary text-onprimary grid place-items-center shadow-glowGreen" style={{ boxShadow: "0 0 0 5px var(--bg), 0 16px 30px -12px rgba(16,185,129,.7)" }}>
        <Plus size={28} strokeWidth={2.4} />
      </motion.span>
      <span className="text-[11px] font-semibold leading-none text-primary">{intakeShort}</span>
    </button>
  ));
  return (
    <nav className="sk-nav lg:hidden fixed bottom-0 inset-x-0 z-40 flex items-stretch px-1.5 pt-1" style={{ background: "var(--navbg)", backdropFilter: "blur(20px) saturate(1.5)", WebkitBackdropFilter: "blur(20px) saturate(1.5)", paddingBottom: "max(6px, env(safe-area-inset-bottom))", boxShadow: "0 -1px 0 var(--line)" }}>
      {els}
    </nav>
  );
}

/* Command palette (Ctrl+K): sekcje, klienci, przyjęcia, materiały */
export function CommandPalette({ open, onClose, sections, tx = [], materials = [], onSection, onTx, onClient, onMaterial, showMoney = true, punkty = [], punktSel = "", onPunkt }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inp = useRef(null);
  useEffect(() => { if (open) { setQ(""); setSel(0); setTimeout(() => inp.current && inp.current.focus(), 40); } }, [open]);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/\s+/g, "");
  const results = useMemo(() => {
    const n = norm(q);
    const out = sections.filter((s) => !n || norm(s.label).includes(n)).map((s) => ({ type: "Sekcje", key: "s" + s.id, label: s.label, icon: s.icon, run: () => onSection(s.id) }));
    // punkty skupu (6666): przełącz widok na punkt (właściciel); „wszystkie” wraca do całej firmy
    const pk = onPunkt && punkty.length ? [{ id: "", nazwa: "Wszystkie punkty" }, ...punkty]
      .filter((p) => n && (norm(p.nazwa).includes(n) || norm("punkt").includes(n) || norm(p.prefix || "").includes(n)))
      .map((p) => ({ type: "Punkty", key: "p" + (p.id || "all"), label: p.id ? `Punkt: ${p.nazwa}` : p.nazwa, sub: p.id === punktSel || (!p.id && !punktSel) ? "teraz wybrany" : p.adres || "pokaż liczby tego punktu", icon: MapPin, run: () => onPunkt(p.id) })) : [];
    if (!n) return out;
    const seen = new Set(), cl = [];
    for (const t of tx) {
      const name = L.supplierName ? L.supplierName(t) : "";
      const k = norm(name) + "|" + norm(t.plate);
      if (seen.has(k)) continue;
      if (norm(name).includes(n) || norm(t.plate).includes(n)) { seen.add(k); cl.push({ type: "Klienci", key: "c" + k, label: name, sub: t.plate || (t.kind === "KPO" ? "firma" : "osoba"), icon: User, run: () => onClient(name) }); }
      if (cl.length >= 5) break;
    }
    const tr = tx.filter((t) => norm(t.no).includes(n) || norm(L.supplierName ? L.supplierName(t) : "").includes(n)).slice(0, 6)
      .map((t) => ({ type: "Przyjęcia", key: "t" + t.id, label: `${t.no || ""} · ${L.supplierName ? L.supplierName(t) : ""}`, sub: `${new Date(t.ts).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}${showMoney ? " · " + zl(L.txTotal(t)) : ""}`, icon: Receipt, run: () => onTx(t) }));
    const mats = materials.filter((m) => norm(m.n).includes(n)).slice(0, 5).map((m) => ({ type: "Materiały", key: "m" + m.id, label: m.n, sub: `skup ${(+m.buy || 0).toFixed(2).replace(".", ",")} zł/kg`, icon: Coins, run: () => onMaterial(m) }));
    return [...out, ...pk, ...cl, ...tr, ...mats];
  }, [q, sections, tx, materials, punkty, punktSel]);
  const run = (r) => { if (!r) return; onClose(); r.run(); buzz(6); };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); run(results[sel]); }
    else if (e.key === "Escape") onClose();
  };
  let last = null;
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center pt-[10vh] px-4">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative w-full max-w-xl rounded-[20px] bg-surface shadow-lift overflow-hidden" role="dialog" aria-label="Szukaj">
            <div className="flex items-center gap-3 px-4 h-14">
              <Search {...ICON} className="text-muted shrink-0" />
              <input ref={inp} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={onKey} placeholder="Sekcja, klient, tablica, nr przyjęcia, materiał…" className="flex-1 bg-transparent border-0 outline-none shadow-none text-[16px] text-fg placeholder:text-muted p-0" style={{ boxShadow: "none" }} />
              <kbd className="text-[11px] px-1.5 py-0.5 rounded bg-surface2 text-muted font-sans">Esc</kbd>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-2 pt-0">
              {results.length === 0 && <div className="px-3 py-8 text-center text-muted text-sm">Nic nie znaleziono</div>}
              {results.map((r, i) => {
                const head = r.type !== last; last = r.type; const Icon = r.icon;
                return (
                  <React.Fragment key={r.key}>
                    {head && <div className="px-3 pt-3 pb-1.5 text-[12px] font-medium text-muted">{r.type}</div>}
                    <button onMouseEnter={() => setSel(i)} onClick={() => run(r)} className={cn("w-full min-h-[48px] rounded-ctl flex items-center gap-3 px-3 text-left border-0 cursor-pointer", sel === i ? "bg-surface2" : "bg-transparent")}>
                      <Icon {...ICON} size={18} className="text-muted shrink-0" />
                      <span className="flex-1 min-w-0"><span className="block truncate text-[15px] text-fg">{r.label}</span>{r.sub && <span className="block truncate text-[12px] text-muted tnum">{r.sub}</span>}</span>
                      {sel === i && <CornerDownLeft size={16} className="text-muted" />}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
