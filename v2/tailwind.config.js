/** SkupOS v2 — design tokens („kolory pieniędzy”) */
export default {
  content: ["./src/**/*.{js,jsx}", "./index.html"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        surface2: "rgb(var(--surface2) / <alpha-value>)",
        surface3: "rgb(var(--surface3) / <alpha-value>)",
        fg: "rgb(var(--fg) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        primary: { DEFAULT: "rgb(var(--primary) / <alpha-value>)", hover: "rgb(var(--primary-hover) / <alpha-value>)" },
        gold: "rgb(var(--gold) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
        warn: "rgb(var(--warn) / <alpha-value>)",
        metal: { cu: "#B87333", brass: "#C9A227", al: "#A8B2BD", fe: "#5B6770", pb: "#6E7B8B", ss: "#D6DCE1" },
      },
      fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"] },
      fontSize: { hero: ["clamp(40px, 9vw, 56px)", { lineHeight: "1.02", letterSpacing: "-0.035em", fontWeight: "600" }], kpi: ["24px", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "600" }] },
      borderRadius: { card: "16px", ctl: "12px" },
      boxShadow: {
        card: "0 1px 0 0 rgb(255 255 255 / 0.03) inset, 0 12px 32px -18px rgb(0 0 0 / 0.7)",
        lift: "0 1px 0 0 rgb(255 255 255 / 0.05) inset, 0 18px 40px -16px rgb(0 0 0 / 0.8)",
        glowGold: "0 0 0 1px rgb(212 165 55 / 0.18), 0 30px 80px -30px rgb(212 165 55 / 0.45)",
        glowGreen: "0 0 0 1px rgb(16 185 129 / 0.25), 0 20px 50px -24px rgb(16 185 129 / 0.6)",
      },
      transitionTimingFunction: { out: "cubic-bezier(.2,.8,.2,1)" },
      keyframes: { shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } } },
      animation: { shimmer: "shimmer 1.4s linear infinite" },
    },
  },
  plugins: [],
};
