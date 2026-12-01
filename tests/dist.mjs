// Buduje folder dist/ z WYŁĄCZNIE publicznymi plikami aplikacji (bez legal/, supabase/, docs/, tests/, v2/, CLAUDE.md).
import fs from "fs";
import path from "path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "dist");
const FILES = ["index.html", "404.html", "config.js", "skupos.bundle.js", "skupos.css", "sw.js", "sw-reg.js", "manifest.webmanifest", "_headers",
  "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icon-v2-192.png", "icon-v2-512.png", "icon-v2-maskable-512.png", "apple-touch-icon.png", "apple-touch-icon-v2.png",
  "klient/index.html", "klient/config.js", "klient/manifest.webmanifest"];
fs.rmSync(OUT, { recursive: true, force: true });
for (const f of FILES) {
  const src = path.join(ROOT, f);
  if (!fs.existsSync(src)) { console.error("BRAK PLIKU:", f); process.exit(1); }
  fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });
  fs.copyFileSync(src, path.join(OUT, f));
}
// bezpiecznik: żadnych sekretów w dist (JWT z rolą service_role, klucze API Anthropic, klucze prywatne)
const jwtRe = /eyJ[A-Za-z0-9_-]{10,}\.([A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g;
const keyRe = /sk-ant-(api|admin)\d{2}-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sb_secret_[A-Za-z0-9]{10,}/;
for (const f of FILES) {
  const t = fs.readFileSync(path.join(OUT, f), "latin1");
  if (keyRe.test(t)) { console.error("SEKRET w", f); process.exit(1); }
  for (const m of t.matchAll(jwtRe)) { let pl = ""; try { pl = Buffer.from(m[1], "base64url").toString(); } catch (e) {} if (/service_role/.test(pl)) { console.error("KLUCZ service_role w", f); process.exit(1); } }
}
console.log(`dist/ gotowy: ${FILES.length} plików`);
