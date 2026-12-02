// SkupOS — komponenty bazowe nowego wyglądu (Tailwind + framer-motion, styl shadcn/ui)
import React, { useEffect, useRef } from "react";
import { motion, animate, useReducedMotion } from "framer-motion";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { L } from "./lib.js";

export const cn = (...a) => twMerge(clsx(a));
export const ICON = { size: 20, strokeWidth: 1.5 };
export const buzz = (p = 12) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

const nf0 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nfKg = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
export const zl = (n) => `${nf0.format(Math.round(n || 0))} zł`;
export const zlShort = (n) => (Math.abs(n) >= 1e6 ? `${nf1.format(n / 1e6)} mln zł` : Math.abs(n) >= 10000 ? `${nf1.format(n / 1000)} tys. zł` : zl(n));
export const kgShort = (n) => (n >= 1000 ? `${nf1.format(n / 1000)} t` : `${nfKg.format(Math.round((n || 0) * 10) / 10)} kg`);
export const pctChange = (a, b) => (b > 0 ? Math.round((a / b - 1) * 100) : null);
export const ago = (ts) => { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); if (m < 1) return "teraz"; if (m < 60) return `${m} min temu`; const h = Math.round(m / 60); if (h < 24) return `${h} h temu`; const d = Math.round(h / 24); return d === 1 ? "wczoraj" : `${d} dni temu`; };
export const dayKeysBack = (n) => { const out = []; const d = new Date(); for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push(L.fmtDateKey(x.getTime())); } return out; };
export const metalColor = (g) => ((L.C || {})[g] || {}).color || "#888";
export const metalLabel = (g) => ((L.C || {})[g] || {}).label || g;
// Kolor po MATERIALE (nie tylko po grupie): mosiądz = mosiądz, kable miedziane = miedź, kable alu = aluminium.
// Jasny motyw: ciemniejsze odcienie aluminium/nierdzewki/stali, żeby były widoczne na białym (słońce na placu).
const PALETA = {
  dark: { cu: "#B87333", br: "#C9A227", al: "#A8B2BD", fe: "#5B6770", pb: "#6E7B8B", ss: "#D6DCE1", zn: "#7F8B97", el: "#7C6F9B" },
  light: { cu: "#A0602A", br: "#9C7A12", al: "#6F7C8A", fe: "#4A5560", pb: "#5A6676", ss: "#8C97A3", zn: "#6B7783", el: "#6A5D8A" },
};
const GRUPA = { FE: "fe", CU: "cu", AL: "al", PB: "pb", ZN: "zn", SS: "ss", KAB: "cu", AKU: "pb", EL: "el" };
export const isLight = () => typeof document !== "undefined" && !!document.querySelector(".sk-root.sk-light");
export function matColor(m) {
  const n = String((m && m.n) || "").toLowerCase();
  const k = /mosi[aą]dz|brąz|braz/.test(n) ? "br" : /nierdz|kwasówk|kwasowk|inox/.test(n) ? "ss" : /alu/.test(n) ? "al"
    : /mied|kabl/.test(n) ? "cu" : /ołów|olow|akumul/.test(n) ? "pb" : /cynk/.test(n) ? "zn" : GRUPA[m && m.g] || "fe";
  return PALETA[isLight() ? "light" : "dark"][k];
}

export function Card({ className, interactive, ...p }) {
  return <div className={cn("rounded-card bg-surface shadow-card p-4 sm:p-5", interactive && "press cursor-pointer hover:bg-surface2", className)} {...p} />;
}
export const Label = ({ className, ...p }) => <div className={cn("text-[13px] font-medium text-muted", className)} {...p} />;

export function Button({ className, variant = "primary", size = "md", ...p }) {
  const v = { primary: "bg-primary text-onprimary hover:bg-primary-hover shadow-glowGreen", secondary: "bg-surface2 text-fg hover:bg-surface3", ghost: "bg-transparent text-muted hover:text-fg hover:bg-surface2" }[variant];
  const s = { sm: "h-12 px-4 text-[15px] rounded-ctl", md: "h-12 px-5 text-[15px] rounded-ctl", lg: "h-14 px-6 text-base rounded-card" }[size];
  return <button className={cn("press inline-flex items-center justify-center gap-2 font-semibold border-0 cursor-pointer select-none disabled:opacity-40 disabled:pointer-events-none", v, s, className)} {...p} />;
}

export function CountUp({ value, format = (v) => v, duration = 0.9 }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const prev = useRef(0);
  useEffect(() => {
    const node = ref.current; if (!node) return;
    if (reduce) { node.textContent = format(value); prev.current = value; return; }
    const c = animate(prev.current, value, { duration, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { node.textContent = format(v); } });
    prev.current = value;
    return () => c.stop();
  }, [value, reduce]);
  return <span ref={ref} className="tnum">{format(reduce ? value : 0)}</span>;
}

export function Trend({ pct, label = "vs średnia", className }) {
  if (pct == null || !isFinite(pct)) return null;
  const up = pct > 0, flat = pct === 0;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[13px] font-semibold tnum whitespace-nowrap", flat ? "text-muted" : up ? "text-primary" : "text-danger", className)}>
      <Icon size={15} strokeWidth={2} /> {up ? "+" : ""}{pct}% <span className="text-muted font-medium">{label}</span>
    </span>
  );
}

export function Sparkline({ data, color = "rgb(var(--c-primary))", height = 28, className }) {
  const reduce = useReducedMotion();
  const idRef = useRef("sg" + Math.random().toString(36).slice(2));
  const w = 120, h = height, max = Math.max(1, ...data), min = Math.min(0, ...data);
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * w, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("w-full block", className)} style={{ height }} preserveAspectRatio="none">
      <defs><linearGradient id={idRef.current} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${idRef.current})`} />
      <motion.path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: "easeOut" }} />
    </svg>
  );
}

export function KpiCard({ label, value, format, trend, trendLabel, spark, sparkColor, onClick, icon: Icon, tone }) {
  return (
    <Card interactive={!!onClick} onClick={onClick} className="flex flex-col gap-2 min-w-0">
      <div className="flex items-center justify-between gap-2"><Label className="truncate">{label}</Label>{Icon && <Icon {...ICON} size={18} className="text-muted shrink-0" />}</div>
      <div className={cn("text-kpi tnum truncate", tone === "warn" && "text-warn")}><CountUp value={value} format={format} /></div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 min-h-[26px]">
        {trend != null ? <Trend pct={trend} label={trendLabel} /> : <span className="hidden sm:block" />}
        {spark && <div className="w-full sm:w-20 shrink-0"><Sparkline data={spark} color={sparkColor} height={26} /></div>}
      </div>
    </Card>
  );
}

export function MetalDot({ g, size = 10 }) {
  const c = metalColor(g);
  return <span className="inline-block rounded-full shrink-0" style={{ width: size, height: size, background: c, boxShadow: `0 0 0 2px ${c}33` }} />;
}
export function MetalChip({ g, label, active, onClick, size = "md" }) {
  const Comp = onClick ? "button" : "span";
  return (
    <Comp onClick={onClick} className={cn("press inline-flex items-center gap-2 rounded-full font-medium whitespace-nowrap border-0", onClick && "cursor-pointer",
      size === "sm" ? "h-10 px-3 text-[13px]" : "h-12 px-4 text-[15px]", active ? "bg-fg text-bg" : "bg-surface2 text-fg hover:bg-surface3")}>
      <MetalDot g={g} />{label || metalLabel(g)}
    </Comp>
  );
}
export const FilterChip = ({ active, children, onClick, count }) => (
  <button onClick={onClick} className={cn("press h-12 px-4 rounded-full text-[15px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 border-0 cursor-pointer",
    active ? "bg-primary text-onprimary" : "bg-surface2 text-muted hover:text-fg hover:bg-surface3")}>
    {children}{count != null && <span className="tnum text-xs opacity-70">{count}</span>}
  </button>
);
export const SectionTitle = ({ children, action }) => (
  <div className="flex items-end justify-between mt-8 mb-3 px-1"><h2 className="m-0 text-[17px] font-semibold tracking-tight text-fg">{children}</h2>{action}</div>
);
export function EmptyState({ icon: Icon, title, sub, action, onAction }) {
  return (
    <div className="flex flex-col items-center text-center py-9 px-6 gap-3">
      <div className="h-14 w-14 rounded-card bg-surface2 grid place-items-center text-muted"><Icon {...ICON} size={26} /></div>
      <div className="text-[15px] font-semibold text-fg">{title}</div>
      {sub && <div className="text-[14px] text-muted max-w-xs leading-snug">{sub}</div>}
      {action && <Button onClick={onAction}>{action}</Button>}
    </div>
  );
}
export const Screen = ({ children, className }) => (
  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} className={className}>{children}</motion.div>
);

/* Zakładki segmentowe z płynnym „pill” (zastępują stary SegBar) */
let segN = 0;
export function SegTabs({ items, active, onPick, className }) {
  const idRef = useRef("seg" + ++segN);
  if (!items || items.length < 2) return null;
  return (
    <div className={cn("mx-4 mt-3.5 flex gap-1 p-1 rounded-ctl bg-surface overflow-x-auto no-scrollbar", className)} role="tablist">
      {items.map(([id, label]) => {
        const on = active === id;
        return (
          <button key={id} role="tab" aria-selected={on} onClick={() => { buzz(5); onPick(id); }} className={cn("relative flex-1 min-w-max h-12 px-3 rounded-[10px] border-0 bg-transparent cursor-pointer text-[14px] font-semibold whitespace-nowrap", on ? "text-fg" : "text-muted hover:text-fg")}>
            {on && <motion.span layoutId={idRef.current} className="absolute inset-0 rounded-[10px] bg-surface3 shadow-card" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
