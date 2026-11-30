// SkupOS v2 — szkielet: sidebar (desktop), tab bar + FAB (mobile), command palette (Ctrl+K)
import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutDashboard, ReceiptText, Warehouse, Coins, Users, BarChart3, Settings, Wallet, Truck, FileText, Plus, Search, ChevronsLeft, ChevronsRight, MoreHorizontal, ArrowRight, User, CornerDownLeft } from "lucide-react";
import { cn, ICON, Sheet, buzz } from "./ui.jsx";
import { COMPANY, CLIENTS, zl, txTotal, timeHM } from "./data.js";

export const ROLES = { wlasciciel: "Właściciel", pracownik: "Pracownik", klient: "Klient" };

export const NAV = {
  wlasciciel: [
    { id: "pulpit", label: "Pulpit", icon: LayoutDashboard },
    { id: "transakcje", label: "Przyjęcia", icon: ReceiptText },
    { id: "magazyn", label: "Magazyn", icon: Warehouse },
    { id: "ceny", label: "Ceny", icon: Coins },
    { id: "klienci", label: "Klienci", icon: Users },
    { id: "raporty", label: "Raporty", icon: BarChart3, badge: 1 },
  ],
  pracownik: [
    { id: "pulpit", label: "Pulpit", icon: LayoutDashboard },
    { id: "transakcje", label: "Przyjęcia", icon: ReceiptText },
    { id: "klienci", label: "Klienci", icon: Users },
  ],
  klient: [
    { id: "rozliczenia", label: "Rozliczenia", icon: Wallet },
    { id: "dostawy", label: "Dostawy", icon: Truck },
    { id: "dokumenty", label: "Dokumenty", icon: FileText },
  ],
};
const NAV_BOTTOM = { wlasciciel: [{ id: "ustawienia", label: "Ustawienia", icon: Settings }], pracownik: [], klient: [] };

function NavItem({ item, active, collapsed, onClick }) {
  const Icon = item.icon;
  return (
    <button onClick={onClick} title={collapsed ? item.label : undefined} aria-current={active ? "page" : undefined}
      className={cn("group relative w-full h-11 flex items-center gap-3 rounded-ctl px-3 text-[15px] font-medium transition-colors",
        active ? "text-fg" : "text-muted hover:text-fg hover:bg-surface2/60", collapsed && "justify-center px-0")}>
      {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-ctl bg-surface2 shadow-card" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
      {active && <motion.span layoutId="nav-bar" className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
      <Icon {...ICON} className="relative shrink-0" />
      {!collapsed && <span className="relative truncate">{item.label}</span>}
      {item.badge ? <span className={cn("relative ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-warn/20 text-warn text-[11px] font-bold grid place-items-center tnum", collapsed && "absolute top-1 right-2 ml-0 min-w-[16px] h-4 text-[10px]")}>{item.badge}</span> : null}
      {collapsed && <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-surface3 text-fg text-[13px] whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shadow-lift z-50">{item.label}</span>}
    </button>
  );
}

export function Sidebar({ role, route, go, collapsed, setCollapsed, openPalette, openNew, setRole }) {
  const items = NAV[role], bottom = NAV_BOTTOM[role];
  return (
    <motion.aside animate={{ width: collapsed ? 72 : 240 }} transition={{ type: "spring", stiffness: 380, damping: 36 }}
      className="hidden md:flex fixed inset-y-0 left-0 z-30 flex-col bg-[#0C1310] px-3 py-5 overflow-visible">
      <div className={cn("flex items-center gap-2.5 px-2 h-10", collapsed && "justify-center px-0")}>
        <div className="h-9 w-9 rounded-ctl bg-gradient-to-br from-primary to-[#0b7d58] grid place-items-center text-[#04140d] font-bold text-[15px] shrink-0">S</div>
        {!collapsed && <div className="min-w-0"><div className="font-semibold tracking-tight leading-none">SkupOS</div><div className="text-[12px] text-muted truncate mt-1">{COMPANY.name}</div></div>}
      </div>
      {role !== "klient" && (
        <button onClick={openNew} className={cn("press mt-6 h-12 rounded-ctl bg-primary text-[#04140d] font-semibold flex items-center justify-center gap-2 hover:bg-primary-hover shadow-glowGreen", collapsed && "w-12 mx-auto")} title="Nowe przyjęcie">
          <Plus size={20} strokeWidth={2} />{!collapsed && "Nowe przyjęcie"}
        </button>
      )}
      <button onClick={openPalette} className={cn("press mt-3 h-10 rounded-ctl bg-surface/70 text-muted hover:text-fg flex items-center gap-2.5 px-3 text-sm", collapsed && "w-12 mx-auto justify-center px-0")} title="Szukaj (Ctrl+K)">
        <Search {...ICON} size={18} />{!collapsed && <><span className="flex-1 text-left">Szukaj…</span><kbd className="text-[11px] px-1.5 py-0.5 rounded bg-surface2 text-muted">Ctrl K</kbd></>}
      </button>
      <nav className="mt-6 flex flex-col gap-1">{items.map((it) => <NavItem key={it.id} item={it} active={route === it.id} collapsed={collapsed} onClick={() => go(it.id)} />)}</nav>
      <div className="mt-auto flex flex-col gap-1">
        {bottom.map((it) => <NavItem key={it.id} item={it} active={route === it.id} collapsed={collapsed} onClick={() => go(it.id)} />)}
        <RoleSwitch role={role} setRole={setRole} collapsed={collapsed} />
        <button onClick={() => setCollapsed(!collapsed)} className={cn("press h-10 rounded-ctl text-muted hover:text-fg hover:bg-surface2/60 flex items-center gap-3 px-3 text-sm", collapsed && "justify-center px-0")} title={collapsed ? "Rozwiń menu" : "Zwiń menu"}>
          {collapsed ? <ChevronsRight {...ICON} size={18} /> : <><ChevronsLeft {...ICON} size={18} /> Zwiń</>}
        </button>
      </div>
    </motion.aside>
  );
}

function RoleSwitch({ role, setRole, collapsed }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className={cn("press w-full h-12 rounded-ctl flex items-center gap-3 px-2.5 hover:bg-surface2/60", collapsed && "justify-center px-0")} title="Zmień widok roli (demo)">
        <div className="h-8 w-8 rounded-full bg-surface3 grid place-items-center text-muted shrink-0"><User {...ICON} size={16} /></div>
        {!collapsed && <div className="min-w-0 text-left"><div className="text-sm font-medium truncate">{role === "klient" ? "Jan Formela" : role === "pracownik" ? "Karolina" : "Wojciech"}</div><div className="text-[12px] text-muted">{ROLES[role]} · zmień</div></div>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.16 }}
            className="absolute bottom-full mb-2 left-0 w-52 rounded-card bg-surface2 shadow-lift p-1.5 z-50">
            <div className="px-2.5 py-1.5 text-[12px] text-muted">Podgląd roli (demo)</div>
            {Object.entries(ROLES).map(([k, v]) => (
              <button key={k} onClick={() => { setRole(k); setOpen(false); }} className={cn("w-full h-10 rounded-lg px-2.5 text-left text-sm", role === k ? "bg-surface3 text-fg" : "text-muted hover:text-fg hover:bg-surface3/60")}>{v}</button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* Mobile: 4 sekcje + centralny FAB „+ Przyjęcie” */
export function TabBar({ role, route, go, openNew, openMore }) {
  const items = NAV[role];
  const main = role === "klient" ? items : items.slice(0, 2);
  const rest = role === "klient" ? [] : role === "pracownik" ? items.slice(2, 3) : items.slice(2, 3);
  const Tab = ({ it }) => {
    const Icon = it.icon, active = route === it.id;
    return (
      <button onClick={() => go(it.id)} className="relative flex-1 h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium" aria-current={active ? "page" : undefined}>
        {active && <motion.span layoutId="tab-pill" className="absolute top-1.5 h-8 w-14 rounded-full bg-primary/15" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
        <Icon {...ICON} className={cn("relative", active ? "text-primary" : "text-muted")} />
        <span className={cn("relative", active ? "text-fg" : "text-muted")}>{it.label}</span>
      </button>
    );
  };
  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-30 pb-[env(safe-area-inset-bottom)] bg-[#0C1310]/95 backdrop-blur-xl">
      <div className="relative flex items-stretch h-[68px] px-2">
        {main.map((it) => <Tab key={it.id} it={it} />)}
        {role !== "klient" && (
          <div className="flex-1 flex items-start justify-center">
            <motion.button whileTap={{ scale: 0.92 }} onClick={openNew} aria-label="Nowe przyjęcie"
              className="-mt-6 h-16 w-16 rounded-full bg-primary text-[#04140d] grid place-items-center shadow-glowGreen ring-4 ring-bg">
              <Plus size={28} strokeWidth={2.2} />
            </motion.button>
          </div>
        )}
        {rest.map((it) => <Tab key={it.id} it={it} />)}
        {role !== "klient" && (
          <button onClick={openMore} className="flex-1 h-full flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted">
            <MoreHorizontal {...ICON} /><span>Więcej</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function MoreSheet({ open, onClose, role, go, setRole }) {
  const items = [...NAV[role].slice(3), ...NAV_BOTTOM[role]];
  return (
    <Sheet open={open} onClose={onClose} title="Więcej">
      <div className="grid grid-cols-3 gap-2.5">
        {items.map((it) => { const Icon = it.icon; return (
          <button key={it.id} onClick={() => { go(it.id); onClose(); }} className="press relative h-24 rounded-card bg-surface2 flex flex-col items-center justify-center gap-2 text-sm font-medium hover:bg-surface3">
            <Icon {...ICON} className="text-muted" />{it.label}
            {it.badge ? <span className="absolute top-2 right-2 h-5 min-w-[20px] px-1 rounded-full bg-warn/20 text-warn text-[11px] font-bold grid place-items-center">{it.badge}</span> : null}
          </button>); })}
      </div>
      <div className="mt-6 text-[13px] text-muted mb-2">Podgląd roli (demo)</div>
      <div className="flex gap-2">{Object.entries(ROLES).map(([k, v]) => <button key={k} onClick={() => { setRole(k); onClose(); }} className={cn("press h-10 px-4 rounded-full text-sm font-medium", role === k ? "bg-fg text-bg" : "bg-surface2 text-muted")}>{v}</button>)}</div>
    </Sheet>
  );
}

/* Command palette (Ctrl+K): sekcje, klienci, transakcje */
export function CommandPalette({ open, onClose, role, go, tx, openTx, openClient }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inp = useRef(null);
  useEffect(() => { if (open) { setQ(""); setSel(0); setTimeout(() => inp.current && inp.current.focus(), 30); } }, [open]);
  const results = useMemo(() => {
    const n = q.trim().toLowerCase();
    const sec = [...NAV[role], ...NAV_BOTTOM[role]].filter((s) => !n || s.label.toLowerCase().includes(n)).map((s) => ({ type: "Sekcje", id: s.id, label: s.label, icon: s.icon, run: () => go(s.id) }));
    if (role === "klient") return sec;
    const cl = CLIENTS.filter((c) => n && (c.name.toLowerCase().includes(n) || (c.plate || "").toLowerCase().replace(/\s/g, "").includes(n.replace(/\s/g, "")))).slice(0, 5)
      .map((c) => ({ type: "Klienci", id: c.id, label: c.name, sub: c.plate, icon: Users, run: () => openClient(c.id) }));
    const tr = tx.filter((t) => n && (t.id.toLowerCase().includes(n) || (CLIENTS.find((c) => c.id === t.client) || {}).name.toLowerCase().includes(n))).slice(0, 5)
      .map((t) => ({ type: "Przyjęcia", id: t.id, label: `${(CLIENTS.find((c) => c.id === t.client) || {}).name}`, sub: `${t.id} · ${timeHM(t.ts)} · ${role === "klient" ? "" : zl(txTotal(t))}`, icon: ReceiptText, run: () => openTx(t) }));
    return [...sec, ...cl, ...tr];
  }, [q, role, tx]);
  const run = (r) => { if (!r) return; r.run(); onClose(); buzz(6); };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); run(results[sel]); }
    else if (e.key === "Escape") onClose();
  };
  let lastType = null;
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] px-4">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative w-full max-w-xl rounded-[20px] bg-surface shadow-lift overflow-hidden">
            <div className="flex items-center gap-3 px-4 h-14">
              <Search {...ICON} className="text-muted" />
              <input ref={inp} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={onKey} placeholder={role === "klient" ? "Przejdź do…" : "Sekcja, klient, tablica, nr przyjęcia…"} className="flex-1 bg-transparent outline-none focus-visible:outline-none text-[16px] placeholder:text-muted" />
              <kbd className="text-[11px] px-1.5 py-0.5 rounded bg-surface2 text-muted">Esc</kbd>
            </div>
            <div className="max-h-[50vh] overflow-y-auto p-2 pt-0">
              {results.length === 0 && <div className="px-3 py-8 text-center text-muted text-sm">Nic nie znaleziono</div>}
              {results.map((r, i) => {
                const head = r.type !== lastType; lastType = r.type; const Icon = r.icon;
                return (
                  <React.Fragment key={r.type + r.id}>
                    {head && <div className="px-3 pt-3 pb-1.5 text-[12px] font-medium text-muted">{r.type}</div>}
                    <button onMouseEnter={() => setSel(i)} onClick={() => run(r)} className={cn("w-full h-12 rounded-ctl flex items-center gap-3 px-3 text-left", sel === i ? "bg-surface2" : "")}>
                      <Icon {...ICON} size={18} className="text-muted shrink-0" />
                      <span className="flex-1 min-w-0"><span className="block truncate text-[15px]">{r.label}</span>{r.sub && <span className="block truncate text-[12px] text-muted tnum">{r.sub}</span>}</span>
                      {sel === i ? <CornerDownLeft size={16} className="text-muted" /> : <ArrowRight size={16} className="text-transparent" />}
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
