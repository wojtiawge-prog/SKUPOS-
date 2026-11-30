// SkupOS — bottom sheet (mobile) / modal na środku (desktop), ruch framer-motion, przeciąganie w dół zamyka
import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

export function Sheet({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => { if (e.key === "Escape") onClose && onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="sk-sheet-ov fixed inset-0 z-[80] flex items-end lg:items-center justify-center lg:p-8" style={{ position: "fixed" }}>
          <motion.div className="absolute inset-0" style={{ background: "rgba(0,0,0,.6)", backdropFilter: "blur(3px)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
          <motion.div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}
            className={"sk-sheet relative w-full flex flex-col rounded-t-[24px] lg:rounded-[22px] " + (wide ? "max-w-[720px]" : "max-w-[480px] lg:max-w-[640px]")}
            style={{ background: "var(--bg)", boxShadow: "0 -24px 60px -24px rgba(0,0,0,.6), 0 0 0 1px var(--line)", maxHeight: "88vh" }}
            initial={{ y: "100%", opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "100%", opacity: 0 }} transition={{ type: "spring", damping: 34, stiffness: 360 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.5 }} dragListener={false} onDragEnd={(e, i) => { if (i.offset.y > 120) onClose && onClose(); }}>
            <SheetHandle onClose={onClose} />
            <div className="flex items-center justify-between gap-3 px-5 pt-2 pb-3">
              <h3 className="m-0 text-[19px] font-semibold tracking-tight" style={{ color: "var(--text)" }}>{title}</h3>
              <button onClick={onClose} aria-label="Zamknij" className="press h-11 w-11 shrink-0 grid place-items-center rounded-full border-0 cursor-pointer" style={{ background: "var(--surface2)", color: "var(--muted)" }}><X size={18} strokeWidth={1.8} /></button>
            </div>
            <div className="overflow-y-auto px-[18px] pb-7" style={{ overscrollBehavior: "contain" }}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
function SheetHandle() {
  return <div className="lg:hidden mx-auto mt-2.5 mb-1 h-1.5 w-10 rounded-full" style={{ background: "var(--line2)" }} />;
}
