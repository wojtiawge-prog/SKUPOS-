// SkupOS v2 — komponenty bazowe w stylu shadcn/ui (Tailwind + cva + framer-motion)
import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, animate, useReducedMotion } from "framer-motion";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { X, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { METALS } from "./data.js";

export const cn = (...a) => twMerge(clsx(a));
export const ICON = { size: 20, strokeWidth: 1.5 };
export const buzz = (ms = 12) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

export const buttonVariants = cva(
  "press inline-flex items-center justify-center gap-2 font-semibold select-none disabled:opacity-40 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary: "bg-primary text-[#04140d] hover:bg-primary-hover shadow-glowGreen",
        secondary: "bg-surface2 text-fg hover:bg-surface3",
        ghost: "text-muted hover:text-fg hover:bg-surface2",
        danger: "bg-danger/15 text-danger hover:bg-danger/25",
      },
      size: { sm: "h-10 px-3.5 text-sm rounded-ctl", md: "h-12 px-5 text-[15px] rounded-ctl", lg: "h-14 px-6 text-base rounded-card", icon: "h-12 w-12 rounded-ctl" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);
export const Button = React.forwardRef(({ className, variant, size, ...p }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...p} />
));

export const Card = ({ className, interactive, ...p }) => (
  <div className={cn("rounded-card bg-surface shadow-card p-4 sm:p-5", interactive && "press cursor-pointer hover:bg-surface2 hover:shadow-lift", className)} {...p} />
);

export const Label = ({ className, ...p }) => <div className={cn("text-[13px] font-medium text-muted", className)} {...p} />;

/* Licznik count-up (framer animate), respektuje reduced motion */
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

/* Trend: strzałka + % (zielony/czerwony), opis maks. kilka słów */
export function Trend({ pct, label = "vs średnia", invert = false, className }) {
  if (pct == null) return null;
  const up = pct > 0, flat = pct === 0;
  const good = invert ? !up : up;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[13px] font-semibold tnum", flat ? "text-muted" : good ? "text-primary" : "text-danger", className)}>
      <Icon size={15} strokeWidth={2} /> {up ? "+" : ""}{pct}% <span className="text-muted font-medium">{label}</span>
    </span>
  );
}

/* Mini-sparkline (SVG), rysuje się animacją */
export function Sparkline({ data, color = "rgb(var(--primary))", height = 36, className, fill = true }) {
  const reduce = useReducedMotion();
  const w = 120, h = height, max = Math.max(1, ...data), min = Math.min(0, ...data);
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * w, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const id = useRef("sg" + Math.random().toString(36).slice(2)).current;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("w-full", className)} style={{ height }} preserveAspectRatio="none">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {fill && <path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />}
      <motion.path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: "easeOut" }} />
      {pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={color} />}
    </svg>
  );
}

/* Karta KPI: wartość, trend, mini-sparkline */
export function KpiCard({ label, value, format, trend, trendLabel, spark, sparkColor, onClick, icon: Icon }) {
  return (
    <Card interactive={!!onClick} onClick={onClick} className="flex flex-col gap-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <Label className="truncate">{label}</Label>
        {Icon && <Icon {...ICON} size={18} className="text-muted shrink-0" />}
      </div>
      <div className="text-kpi tnum truncate"><CountUp value={value} format={format} /></div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 sm:gap-3 min-h-[28px]">
        {trend != null ? <Trend pct={trend} label={trendLabel} className="whitespace-nowrap" /> : <span className="hidden sm:block" />}
        {spark && <div className="w-full sm:w-20 shrink-0"><Sparkline data={spark} color={sparkColor} height={26} /></div>}
      </div>
    </Card>
  );
}

/* Chip metalu */
export function MetalChip({ metal, label, active, onClick, className, size = "md" }) {
  const m = METALS[metal] || { color: "#888", label: metal };
  const Comp = onClick ? "button" : "span";
  return (
    <Comp onClick={onClick} className={cn("press inline-flex items-center gap-2 rounded-full font-medium whitespace-nowrap",
      size === "sm" ? "h-7 px-2.5 text-xs" : "h-9 px-3.5 text-sm",
      active ? "bg-fg text-bg" : "bg-surface2 text-fg hover:bg-surface3", className)}>
      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: m.color, boxShadow: `0 0 0 2px ${m.color}33` }} />
      {label || m.label}
    </Comp>
  );
}

/* Chip filtra */
export const FilterChip = ({ active, children, onClick, count }) => (
  <button onClick={onClick} className={cn("press h-9 px-3.5 rounded-full text-sm font-medium whitespace-nowrap inline-flex items-center gap-1.5",
    active ? "bg-primary text-[#04140d]" : "bg-surface2 text-muted hover:text-fg hover:bg-surface3")}>
    {children}{count != null && <span className={cn("tnum text-xs", active ? "opacity-70" : "opacity-60")}>{count}</span>}
  </button>
);

/* Bottom sheet na mobile / panel z prawej na desktopie */
export function Sheet({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-label={title}
            className={cn("absolute bg-surface shadow-lift flex flex-col max-h-[88vh] bottom-0 inset-x-0 rounded-t-[22px]",
              "md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:rounded-none md:rounded-l-[22px]", wide ? "md:w-[520px]" : "md:w-[420px]")}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 32, stiffness: 340 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(e, i) => { if (i.offset.y > 120) onClose(); }}>
            <div className="md:hidden mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-surface3" />
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <div className="text-lg font-semibold">{title}</div>
              <button onClick={onClose} className="press h-10 w-10 grid place-items-center rounded-full bg-surface2 text-muted hover:text-fg" aria-label="Zamknij"><X {...ICON} /></button>
            </div>
            <div className="overflow-y-auto px-5 pb-8 pt-1">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export const Skeleton = ({ className }) => <div className={cn("skeleton", className)} />;

export function EmptyState({ icon: Icon, title, action, onAction }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-6 gap-4">
      <div className="h-14 w-14 rounded-card bg-surface2 grid place-items-center text-muted"><Icon {...ICON} size={26} /></div>
      <div className="text-[15px] font-medium">{title}</div>
      {action && <Button onClick={onAction} size="md">{action}</Button>}
    </div>
  );
}

/* Wejście ekranu: fade + 8px */
export const Screen = ({ children, className }) => (
  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} className={className}>
    {children}
  </motion.div>
);

export const SectionTitle = ({ children, action }) => (
  <div className="flex items-end justify-between mt-8 mb-3 px-1">
    <h2 className="text-[17px] font-semibold tracking-tight">{children}</h2>
    {action}
  </div>
);

export function useMedia(q) {
  const [m, setM] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); }, [q]);
  return m;
}
