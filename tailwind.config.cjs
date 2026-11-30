/** SkupOS — design tokens („kolory pieniędzy”). Kolory z CSS vars (RGB) ustawianych w app.js (.sk-root / .sk-light). */
const c = (v) => `rgb(var(--c-${v}) / <alpha-value>)`;
module.exports = {
  content: ["./ui/**/*.{js,jsx}"],
  corePlugins: { preflight: false }, // stare ekrany mają style inline — nie resetujemy ich
  theme: {
    extend: {
      colors: {
        bg: c("bg"), surface: c("surface"), surface2: c("surface2"), surface3: c("surface3"),
        fg: c("fg"), muted: c("muted"), primary: { DEFAULT: c("primary"), hover: c("primary-hover") }, onprimary: c("onprimary"),
        gold: c("gold"), danger: c("danger"), warn: c("warn"),
        metal: { cu: "#B87333", brass: "#C9A227", al: "#A8B2BD", fe: "#5B6770", pb: "#6E7B8B", ss: "#D6DCE1" },
      },
      fontFamily: { sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"] },
      fontSize: { hero: ["clamp(40px, 10vw, 56px)", { lineHeight: "1.02", letterSpacing: "-0.035em", fontWeight: "600" }], kpi: ["24px", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "600" }] },
      borderRadius: { card: "16px", ctl: "12px" },
      boxShadow: {
        card: "var(--sh-card)", lift: "var(--sh-lift)",
        glowGold: "0 0 0 1px rgb(var(--c-gold) / 0.18), 0 30px 80px -30px rgb(var(--c-gold) / 0.45)",
        glowGreen: "0 0 0 1px rgb(var(--c-primary) / 0.25), 0 20px 50px -24px rgb(var(--c-primary) / 0.6)",
      },
      keyframes: { shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } } },
      animation: { shimmer: "shimmer 1.4s linear infinite" },
    },
  },
  plugins: [],
};
