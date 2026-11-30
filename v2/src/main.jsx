// SkupOS v2 — wejście aplikacji
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { Sidebar, TabBar, MoreSheet, CommandPalette, NAV } from "./shell.jsx";
import { OwnerDashboard, WorkerDashboard, Transactions, ClientPortal, Placeholder, TxDetail } from "./screens.jsx";
import { Przyjecie } from "./przyjecie.jsx";
import { Skeleton, cn } from "./ui.jsx";
import { TX } from "./data.js";

const HOME = { wlasciciel: "pulpit", pracownik: "pulpit", klient: "rozliczenia" };
const TITLES = { magazyn: "Magazyn", ceny: "Ceny", klienci: "Klienci", raporty: "Raporty", ustawienia: "Ustawienia" };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

function App() {
  const params = new URLSearchParams(location.search);
  const [role, setRoleS] = useState(() => params.get("rola") || lsGet("v2_role", "wlasciciel"));
  const [route, setRoute] = useState(() => params.get("ekran") || HOME[role]);
  const [collapsed, setCollapsedS] = useState(() => lsGet("v2_collapsed", false));
  const [palette, setPalette] = useState(false);
  const [more, setMore] = useState(false);
  const [wizard, setWizard] = useState(() => params.get("ekran") === "przyjecie");
  const [tx, setTx] = useState(TX);
  const [detail, setDetail] = useState(null);
  const [clientFilter, setClientFilter] = useState(null);
  const [newId, setNewId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { const t = setTimeout(() => setLoading(false), 450); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const setRole = (r) => { setRoleS(r); lsSet("v2_role", r); setRoute(HOME[r]); setClientFilter(null); };
  const setCollapsed = (c) => { setCollapsedS(c); lsSet("v2_collapsed", c); };
  const go = (r) => { if (r === "przyjecie") { setWizard(true); return; } setRoute(r); if (r !== "transakcje") setClientFilter(null); window.scrollTo({ top: 0 }); };
  const openNew = () => setWizard(true);
  const onSaved = (t) => { setTx((L) => [t, ...L]); setNewId(t.id); setTimeout(() => setNewId(null), 2500); };
  const allowed = [...NAV[role].map((n) => n.id), "ustawienia"];
  const r = allowed.includes(route) ? route : HOME[role];

  let screen;
  if (loading) screen = <div className="pt-6 flex flex-col gap-4"><Skeleton className="h-6 w-40" /><Skeleton className="h-9 w-64" /><Skeleton className="h-40 w-full rounded-[22px]" /><div className="grid grid-cols-2 gap-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div><Skeleton className="h-20" /><Skeleton className="h-20" /></div>;
  else if (role === "klient") screen = <ClientPortal key={r} tx={tx} openTx={setDetail} route={r} />;
  else if (r === "pulpit") screen = role === "wlasciciel" ? <OwnerDashboard key="p" tx={tx} openTx={setDetail} go={go} newId={newId} /> : <WorkerDashboard key="w" tx={tx} openTx={setDetail} openNew={openNew} newId={newId} />;
  else if (r === "transakcje") screen = <Transactions key="t" tx={tx} openTx={setDetail} role={role} clientFilter={clientFilter} setClientFilter={setClientFilter} newId={newId} />;
  else screen = <Placeholder key={r} title={TITLES[r] || r} />;

  return (
    <MotionConfig reducedMotion="user">
      <Sidebar role={role} route={r} go={go} collapsed={collapsed} setCollapsed={setCollapsed} openPalette={() => setPalette(true)} openNew={openNew} setRole={setRole} />
      <main className={cn("min-h-full transition-[padding] duration-300 ease-out", collapsed ? "md:pl-[72px]" : "md:pl-[240px]")}>
        <div className="mx-auto max-w-[1080px] px-4 md:px-8 pt-[max(12px,env(safe-area-inset-top))] pb-28 md:pb-12">
          <AnimatePresence mode="wait">{screen}</AnimatePresence>
        </div>
      </main>
      <TabBar role={role} route={r} go={go} openNew={openNew} openMore={() => setMore(true)} />
      <MoreSheet open={more} onClose={() => setMore(false)} role={role} go={go} setRole={setRole} />
      <CommandPalette open={palette} onClose={() => setPalette(false)} role={role} go={go} tx={tx} openTx={setDetail} openClient={(id) => { setClientFilter(id); setRoute("transakcje"); }} />
      <TxDetail t={detail} onClose={() => setDetail(null)} role={role} />
      <Przyjecie open={wizard} onClose={() => setWizard(false)} onSaved={onSaved} />
    </MotionConfig>
  );
}

createRoot(document.getElementById("root")).render(<App />);
