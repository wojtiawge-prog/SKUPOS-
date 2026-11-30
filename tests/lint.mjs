// Lint: pełna kompilacja paczki (składnia JSX/JS, importy, podejrzane konstrukcje esbuild) — każde ostrzeżenie = błąd.
import { build } from "esbuild";
const r = await build({ entryPoints: ["entry.js"], bundle: true, format: "iife", jsx: "automatic", loader: { ".js": "jsx" }, write: false, logLevel: "silent" }).catch((e) => ({ errors: e.errors || [e], warnings: [] }));
const all = [...(r.errors || []), ...(r.warnings || [])];
all.forEach((m) => console.log(`✗ ${m.location ? m.location.file + ":" + m.location.line : ""} ${m.text}`));
console.log(all.length ? `lint: ${all.length} problemów` : "lint: OK (0 błędów, 0 ostrzeżeń)");
process.exit(all.length ? 1 : 0);
