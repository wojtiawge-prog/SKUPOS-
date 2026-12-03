// SkupOS — warstwa danych: aplikacja ↔ tabele Supabase (migracja 0001 + 0002).
// Włączana przełącznikiem window.SKUPOS_DB = "tables" (config.js). Bez przełącznika nic się nie zmienia.
// Aplikacja dalej pracuje na swoich kluczach (sk_mat_v2, sk_tx_v2, sk_disp_v2); ten moduł tłumaczy je na wiersze.

const r2 = (n) => Math.round(((+n || 0) + Number.EPSILON) * 100) / 100;
const r1 = (n) => Math.round((+n || 0) * 10) / 10;

// ── klucz klienta: firma po NIP, osoba po numerze dowodu (fallback: nazwisko + adres) ──
export const klientKey = (t) => t.firma
  ? ((n) => n.length === 10 ? "F:" + n : "F:" + String(t.firma.nazwa || "").toUpperCase().trim())(String(t.firma.nip || "").replace(/\D/g, ""))
  : "O:" + String((t.osoba && (t.osoba.dowod || (t.osoba.nazwisko + "|" + t.osoba.adres))) || t.plate || "").toUpperCase().replace(/\s/g, "");

// 0009 (cennik: widoczność, warianty, migawka ceny specjalnej): nowe kolumny wysyłamy dopiero, gdy baza je ma
// (cloud.js sprawdza przy starcie) — inaczej PostgREST odrzuci cały zapis i stanie synchronizacja.
let V0009 = false;
export const setV0009 = (b) => { V0009 = !!b; };
export const hasV0009 = () => V0009;
// 0010 (Plac: karty wizyt i ważenia w tabelach). Przed 0010 karty jadą jako zwykły klucz w „ustawienia” (jak dotąd).
let V0010 = false;
export const setV0010 = (b) => { V0010 = !!b; if (V0010 && !TABLE_KEYS.includes("sk_plac_v1")) TABLE_KEYS.push("sk_plac_v1"); if (!V0010 && TABLE_KEYS.includes("sk_plac_v1")) TABLE_KEYS.splice(TABLE_KEYS.indexOf("sk_plac_v1"), 1); };
export const hasV0010 = () => V0010;

// ── aplikacja → wiersze ──
export const matToRow = (m, firma_id) => ({ firma_id, app_id: m.id, kod: m.code || null, nazwa: m.n, grupa: m.g || "FE", cena_skup: r2(m.buy), cena_sprzedaz: r2(m.sell), aktywny: m.active !== false,
  ...(V0009 ? { publiczny: m.pub !== false, wariant_od: m.wariantOd || null } : {}) });

export const klientToRow = (t, firma_id) => t.firma
  ? { firma_id, app_id: klientKey(t), typ: "firma", nazwa: t.firma.nazwa || "", nip: t.firma.nip || null, rejestracje: t.plate ? [t.plate] : [] }
  : { firma_id, app_id: klientKey(t), typ: "osoba", imie: (t.osoba || {}).imie || "", nazwisko: (t.osoba || {}).nazwisko || "", adres: (t.osoba || {}).adres || "", dowod_nr: (t.osoba || {}).dowod || null, rejestracje: t.plate ? [t.plate] : [] };

export const txToRows = (t, firma_id, klient_id, matIdByApp, wizIdByApp = {}) => ({
  tx: { firma_id, app_id: t.id, ...(V0010 && t.wizyta && wizIdByApp[t.wizyta] ? { wizyta_id: wizIdByApp[t.wizyta] } : {}), ...(t.punkt ? { punkt_id: t.punkt } : {}), nr: t.no || null, rodzaj: t.kind === "KPO" ? "KPO" : "FPO", klient_id, rejestracja: t.plate || null, platnosc: ["gotowka", "przelew", "blik"].includes(t.payment) ? t.payment : "gotowka", pochodzenie: t.zrodlo || null, produkt: t.produkt || null, uwagi: t.uwagi || null, oswiadczenie: !!(t.osw || t.kind === "KPO"), suma: r2((t.pos || []).reduce((a, p) => a + r2((+p.w || 0) * (+p.price || 0)), 0)), masa: r1((t.pos || []).reduce((a, p) => a + (+p.w || 0), 0)), created_at: new Date(t.ts).toISOString() },
  pozycje: (t.pos || []).filter((p) => +p.w > 0).map((p) => ({ firma_id, towar_id: matIdByApp[p.matId] || null, nazwa: p.n, masa: r1(p.w), cena: r2(p.price),
    ...(V0009 ? { wariant_ukryty: !!p.ukryty, cena_bazowa: p.bazowa != null ? r2(p.bazowa) : null, cena_cennik: p.cennik != null ? r2(p.cennik) : null } : {}),
    ...(V0010 ? { brutto: p.brutto != null ? r1(p.brutto) : null, tara: p.tara != null ? r1(p.tara) : null, tara_pojemnika: p.taraPoj != null ? r1(p.taraPoj) : null } : {}) })),
});

export const dispToRow = (d, firma_id, matIdByApp) => ({ firma_id, app_id: d.id, ...(d.punkt ? { punkt_id: d.punkt } : {}), towar_id: matIdByApp[d.matId] || null, masa: r1(d.w), cena: d.price != null ? r2(d.price) : null, odbiorca: d.contractor || null, data: d.dateKey || new Date(d.ts).toISOString().slice(0, 10) });

// ── wiersze → aplikacja ──
export const rowToMat = (r) => ({ id: r.app_id || r.id, code: r.kod || undefined, n: r.nazwa, g: r.grupa, buy: +r.cena_skup, sell: +r.cena_sprzedaz, stock: 0, _dbId: r.id,
  ...(r.publiczny === false ? { pub: false } : {}), ...(r.wariant_od ? { wariantOd: r.wariant_od } : {}) });
export const rowsToTx = (txRows, pozRows, klienci, appIdByMatId, grupaByMatId = {}, wizAppById = {}) => {
  const byTx = {}; pozRows.forEach((p) => { (byTx[p.transakcja_id] = byTx[p.transakcja_id] || []).push(p); });
  const kl = {}; klienci.forEach((k) => { kl[k.id] = k; });
  return txRows.filter((t) => !t.anulowana).map((t) => {
    const k = kl[t.klient_id] || {};
    const base = { id: t.app_id || t.id, ...(t.punkt_id ? { punkt: t.punkt_id } : {}), no: t.nr, ts: Date.parse(t.created_at), kind: t.rodzaj, payment: t.platnosc, plate: t.rejestracja || "", zrodlo: t.pochodzenie || "", _dbId: t.id,
      ...(t.produkt ? { produkt: t.produkt } : {}), ...(t.uwagi ? { uwagi: t.uwagi } : {}),
      ...(t.utworzyl ? { kto: t.utworzyl } : {}), // autor z bazy (auth.uid przy zapisie — nie do podmiany z telefonu)
      pos: (byTx[t.id] || []).map((p) => ({ matId: appIdByMatId[p.towar_id] || p.towar_id, n: p.nazwa, g: grupaByMatId[p.towar_id] || "FE", w: +p.masa, price: +p.cena,
        ...(p.wariant_ukryty ? { ukryty: true } : {}), ...(p.cena_bazowa != null ? { bazowa: +p.cena_bazowa } : {}), ...(p.cena_cennik != null ? { cennik: +p.cena_cennik } : {}),
        ...(p.brutto != null ? { brutto: +p.brutto } : {}), ...(p.tara != null ? { tara: +p.tara } : {}), ...(p.tara_pojemnika != null && +p.tara_pojemnika > 0 ? { taraPoj: +p.tara_pojemnika } : {}) })),
      ...(t.wizyta_id ? { wizyta: wizAppById[t.wizyta_id] || t.wizyta_id } : {}) };
    if (t.rodzaj === "KPO") base.firma = { nazwa: k.nazwa || "", nip: k.nip || "" };
    else base.osoba = { imie: k.imie || "", nazwisko: k.nazwisko || "", adres: k.adres || "", dowod: k.dowod_nr || "" };
    return base;
  }).sort((a, b) => b.ts - a.ts);
};
// ── Plac (0010): karta + ważenia ↔ wiersze ──
export const wizToRow = (w, firma_id) => ({ firma_id, app_id: w.id, punkt_id: w.punkt || null, numer: w.no || null, kolor: (+w.kolor || 0) % 16, tablica: w.plate || null, typ: w.typ });
export const wazToRow = (z, firma_id, wizyta_id, matIdByApp, zdjecie) => ({ firma_id, wizyta_id, app_id: z.id, rodzaj: z.rodzaj, towar_id: z.rodzaj === "tara" ? null : (matIdByApp[z.matId] || null), nazwa: z.n || null, masa: r1(z.w),
  tara_pojemnika: z.rodzaj === "kolor" ? r1(z.taraPoj || 0) : 0, z_brutto: z.rodzaj === "kolor" && !!z.zBrutto, cena: z.rodzaj === "tara" ? null : r2(z.price), powod_ceny: z.powod || null, zdjecie: zdjecie || null });
export const rowsToWiz = (wizRows, wazRows, appIdByMatId = {}, grupaByMatId = {}) => {
  const by = {}; wazRows.forEach((z) => { (by[z.wizyta_id] = by[z.wizyta_id] || []).push(z); });
  return wizRows.map((w) => ({ id: w.app_id || w.id, _dbId: w.id, no: w.numer, kolor: w.kolor || 0, plate: w.tablica || "", typ: w.typ, status: w.status, ...(w.punkt_id ? { punkt: w.punkt_id } : {}),
    ts: Date.parse(w.created_at), kto: w.utworzyl, ...(w.do_kasy_at ? { doKasyTs: Date.parse(w.do_kasy_at) } : {}), ...(w.wyplacono_at ? { wyplTs: Date.parse(w.wyplacono_at) } : {}),
    ...(w.transakcja_id ? { txDbId: w.transakcja_id } : {}), ...(w.powod_anulowania ? { powodAnul: w.powod_anulowania } : {}), alerty: [],
    waz: (by[w.id] || []).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).map((z) => ({ id: z.app_id || z.id, rodzaj: z.rodzaj, w: +z.masa, ts: Date.parse(z.created_at), kto: z.utworzyl,
      ...(z.rodzaj !== "tara" ? { matId: appIdByMatId[z.towar_id] || z.towar_id, n: z.nazwa, g: grupaByMatId[z.towar_id] || "FE", price: +z.cena, ...(z.cena_cennik != null ? { cennik: +z.cena_cennik } : {}) } : {}),
      ...(+z.tara_pojemnika > 0 ? { taraPoj: +z.tara_pojemnika } : {}), ...(z.z_brutto ? { zBrutto: true } : {}), ...(z.powod_ceny ? { powod: z.powod_ceny } : {}),
      ...(z.zdjecie ? { foto: "s:" + z.zdjecie } : {}), ...(z.korekta_powod ? { korekty: [{ powod: z.korekta_powod, kto: z.korygowal, ts: Date.parse(z.korygowano_at) }] } : {}) })) }));
};
export const rowToDisp = (r, appIdByMatId) => ({ id: r.app_id || r.id, ...(r.punkt_id ? { punkt: r.punkt_id } : {}), matId: appIdByMatId[r.towar_id] || r.towar_id, w: +r.masa, price: r.cena != null ? +r.cena : undefined, contractor: r.odbiorca || "", dateKey: r.data, ts: Date.parse(r.created_at || r.data), _dbId: r.id });

// ── odczyt wszystkiego (stronicowany, bo PostgREST zwraca max 1000 wierszy naraz) ──
async function all(q) { const out = []; for (let from = 0; ; from += 1000) { const { data, error } = await q().range(from, from + 999); if (error) throw error; out.push(...data); if (data.length < 1000) return out; } }
export async function loadAll(sb) {
  const [cennik, klienci, tx, poz, wyd] = await Promise.all([
    all(() => sb.from("cennik").select("*").order("nazwa")),
    all(() => sb.from("klienci").select("*")),
    all(() => sb.from("transakcje").select("*").order("created_at", { ascending: false })),
    all(() => sb.from("pozycje").select("*")),
    all(() => sb.from("wydania").select("*")),
  ]);
  // ceny sprzedaży są w osobnej tabeli widocznej tylko dla właściciela/księgowej (RLS); reszta dostaje pustą listę
  let ceny = [];
  try { ceny = await all(() => sb.from("ceny_prywatne").select("id,cena")); } catch (e) { ceny = []; }
  const cenaById = {}; ceny.forEach((c) => { cenaById[c.id] = +c.cena; });
  const appIdByMatId = {}, grupaByMatId = {}; cennik.forEach((c) => { appIdByMatId[c.id] = c.app_id || c.id; grupaByMatId[c.id] = c.grupa; });
  const cennikP = cennik.map((c) => (cenaById[c.id] != null ? { ...c, cena_sprzedaz: cenaById[c.id] } : c));
  const wydP = wyd.map((r) => (cenaById[r.id] != null ? { ...r, cena: cenaById[r.id] } : r));
  let wiz = [], waz = [];
  if (V0010) { try { const p = await loadPlac(sb, appIdByMatId, grupaByMatId); wiz = p.rows; waz = p.list; } catch (e) { console.error("SkupOS odczyt placu:", e); } }
  const wizAppById = {}; wiz.forEach((w) => { wizAppById[w.id] = w.app_id || w.id; });
  return { materials: cennikP.filter((c) => c.aktywny !== false).map(rowToMat), tx: rowsToTx(tx, poz, klienci, appIdByMatId, grupaByMatId, wizAppById), dispatch: wydP.map((r) => rowToDisp(r, appIdByMatId)), ...(V0010 ? { plac: waz } : {}) };
}
// auta na placu + wizyty z 60 dni (historia tar po tablicy)
export async function loadPlac(sb, appIdByMatId, grupaByMatId) {
  if (!appIdByMatId) { const c = await all(() => sb.from("cennik").select("id,app_id,grupa")); appIdByMatId = {}; grupaByMatId = {}; c.forEach((r) => { appIdByMatId[r.id] = r.app_id || r.id; grupaByMatId[r.id] = r.grupa; }); }
  const od = new Date(Date.now() - 60 * 86400000).toISOString();
  const rows = await all(() => sb.from("wizyty").select("*").or(`status.in.(otwarta,do_wyplaty),created_at.gte.${od}`).order("created_at", { ascending: false }));
  const ids = rows.map((w) => w.id); let wz = [];
  for (let i = 0; i < ids.length; i += 200) wz = wz.concat(await all(() => sb.from("wazenia").select("*").in("wizyta_id", ids.slice(i, i + 200))));
  return { rows, list: alertyPlacu(rowsToWiz(rows, wz, appIdByMatId, grupaByMatId)) };
}
// alerty karty odtwarzane z danych (baza trzyma fakty: powód ceny, korektę, tary) — progi jak w aplikacji
const kgPL = (n) => `${new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 }).format(n)} kg`;
export function alertyPlacu(list, taraOdch = 50) {
  const norm = (s) => String(s || "").replace(/\s/g, "").toUpperCase();
  return list.map((w) => {
    const al = [];
    (w.waz || []).forEach((z) => {
      if (z.powod) al.push({ typ: "cena", ts: z.ts, kto: z.kto, txt: `${z.n}: ${(+z.price).toFixed(2).replace(".", ",")} zł/kg przy cenniku ${(+(z.cennik || 0)).toFixed(2).replace(".", ",")} — ${z.powod}` });
      (z.korekty || []).forEach((k) => al.push({ typ: "korekta", ts: k.ts, kto: k.kto, txt: `Korekta karty ${w.no}: ${kgPL(z.w)} — ${k.powod}` }));
      if (z.rodzaj === "tara" && w.plate) {
        const prev = list.filter((x) => x.id !== w.id && norm(x.plate) === norm(w.plate) && x.ts < w.ts).sort((a, b) => b.ts - a.ts).map((x) => (x.waz || []).find((q) => q.rodzaj === "tara")).filter(Boolean).slice(0, 5);
        if (prev.length) { const avg = Math.round(prev.reduce((a, q) => a + q.w, 0) / prev.length); const d = Math.round(z.w - avg); if (Math.abs(d) > taraOdch) al.push({ typ: "tara", ts: z.ts, kto: z.kto, txt: `${w.plate}: tara zwykle ${kgPL(avg)}, dziś ${kgPL(z.w)} (${d > 0 ? "+" : "\u2212"}${kgPL(Math.abs(d))})` }); }
      }
    });
    return { ...w, alerty: al };
  });
}

// ── zdjęcie dowodu → prywatny Storage „dowody/<firma>/<przyjęcie>/…”, wpis w tabeli zdjecia ──
export async function zapiszZdjecie(sb, firma_id, transakcja_id, dataUrl) {
  const m = dataUrl.match(/^data:(image\/[\w.+-]+);base64,(.+)$/); if (!m) return;
  const bin = atob(m[2]); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const ext = m[1] === "image/png" ? "png" : m[1] === "image/webp" ? "webp" : "jpg";
  const sciezka = `${firma_id}/${transakcja_id}/dowod.${ext}`;
  const { error } = await sb.storage.from("dowody").upload(sciezka, new Blob([buf], { type: m[1] }), { contentType: m[1], upsert: false }); if (error) throw error;
  const { error: e2 } = await sb.from("zdjecia").insert({ firma_id, transakcja_id, typ: "dowod", sciezka }); if (e2) throw e2;
}

// ── zapis: różnica między poprzednią a nową wartością klucza → tylko zmienione wiersze ──
async function matMap(sb) { const { data, error } = await sb.from("cennik").select("id,app_id"); if (error) throw error; const m = {}; data.forEach((r) => { if (r.app_id) m[r.app_id] = r.id; }); return m; }
async function klientId(sb, firma_id, t) {
  const row = klientToRow(t, firma_id);
  const { data, error } = await sb.from("klienci").upsert(row, { onConflict: "firma_id,app_id" }).select("id").single();
  if (error) throw error; return data.id;
}
export async function saveKey(sb, firma_id, key, next, prev, opt = {}) {
  next = next || []; prev = prev || [];
  const pIds = new Map(prev.map((x) => [x.id, x])), nIds = new Set(next.map((x) => x.id));
  if (key === "sk_mat_v2") {
    const changed = next.filter((m) => { const o = pIds.get(m.id); return !o || o.buy !== m.buy || o.sell !== m.sell || o.n !== m.n || o.g !== m.g || (o.pub !== false) !== (m.pub !== false) || (o.wariantOd || "") !== (m.wariantOd || ""); });
    if (changed.length) { const { error } = await sb.from("cennik").upsert(changed.map((m) => matToRow(m, firma_id)), { onConflict: "firma_id,app_id" }); if (error) throw error; }
    const gone = prev.filter((m) => !nIds.has(m.id));
    if (gone.length) { const { error } = await sb.from("cennik").update({ aktywny: false }).in("app_id", gone.map((m) => m.id)); if (error) throw error; }
    return;
  }
  if (key === "sk_tx_v2") {
    const mm = await matMap(sb);
    const wizApp = V0010 ? next.filter((t) => !pIds.has(t.id) && t.wizyta).map((t) => t.wizyta) : [];
    const wm = wizApp.length ? await wizMap(sb, wizApp) : {};
    for (const t of next.filter((t) => !pIds.has(t.id))) {
      const kid = await klientId(sb, firma_id, t);
      const { tx, pozycje } = txToRows(t, firma_id, kid, mm, wm);
      const { data, error } = await sb.from("transakcje").insert(tx).select("id,nr").single(); if (error) throw error;
      if (pozycje.length) { const { error: e2 } = await sb.from("pozycje").insert(pozycje.map((p) => ({ ...p, transakcja_id: data.id }))); if (e2) throw e2; }
      if (typeof t.photo === "string" && t.photo.startsWith("data:image/")) { try { await zapiszZdjecie(sb, firma_id, data.id, t.photo); } catch (e) { console.error("SkupOS zdjęcie dowodu:", e); } }
    }
    // usunięcie w aplikacji = anulowanie w bazie (przyjęć się nie kasuje)
    for (const t of prev.filter((t) => !nIds.has(t.id))) {
      const { error } = await sb.from("transakcje").update({ anulowana: true, anulowano_at: new Date().toISOString(), powod_anulowania: "Usunięto w aplikacji" }).eq("app_id", t.id); if (error) throw error;
    }
    return;
  }
  if (key === "sk_plac_v1") { if (V0010) await savePlac(sb, firma_id, next, prev, opt); return; }
  if (key === "sk_disp_v2") {
    const mm = await matMap(sb);
    const added = next.filter((d) => !pIds.has(d.id));
    if (added.length) { const { error } = await sb.from("wydania").insert(added.map((d) => dispToRow(d, firma_id, mm))); if (error) throw error; }
    const gone = prev.filter((d) => !nIds.has(d.id));
    if (gone.length) { const { error } = await sb.from("wydania").delete().in("app_id", gone.map((d) => d.id)); if (error) throw error; }
  }
}
async function wizMap(sb, appIds) { const { data, error } = await sb.from("wizyty").select("id,app_id").in("app_id", appIds); if (error) throw error; const m = {}; data.forEach((r) => { m[r.app_id] = r.id; }); return m; }
// Plac: nowe karty, zmiany statusu, nowe ważenia (zdjęcie najpierw do Storage), „Cofnij”, korekty. Wypłaconą kartę zamyka baza (wyzwalacz przyjęcia).
export async function savePlac(sb, firma_id, next, prev, opt = {}) {
  const pById = new Map(prev.map((w) => [w.id, w]));
  const added = next.filter((w) => !pById.has(w.id));
  if (added.length) { const { error } = await sb.from("wizyty").insert(added.map((w) => wizToRow(w, firma_id))); if (error) throw error; }
  const dotkniete = next.filter((w) => { const o = pById.get(w.id); return !o || o.status !== w.status || o.typ !== w.typ || (o.plate || "") !== (w.plate || "") || JSON.stringify(o.waz || []) !== JSON.stringify(w.waz || []); });
  if (!dotkniete.length) return;
  const wm = await wizMap(sb, dotkniete.map((w) => w.id));
  let mm = null;
  for (const w of dotkniete) {
    const id = wm[w.id]; if (!id) continue;
    const o = pById.get(w.id) || { waz: [], status: "otwarta" };
    const oz = new Map((o.waz || []).map((z) => [z.id, z])), nz = new Set((w.waz || []).map((z) => z.id));
    for (const z of (o.waz || []).filter((z) => !nz.has(z.id))) { const { error } = await sb.from("wazenia").delete().eq("app_id", z.id); if (error) throw error; } // „Cofnij”
    for (const z of (w.waz || []).filter((z) => !oz.has(z.id))) {
      if (!mm) mm = await matMap(sb);
      let sciezka = null;
      if (z.foto && typeof z.foto === "string" && z.foto.startsWith("s:")) sciezka = z.foto.slice(2);
      else if (z.foto && opt.foto) { const d = z.foto.startsWith && z.foto.startsWith("data:") ? z.foto : await opt.foto(z.id); if (d) sciezka = await zapiszFotoPlac(sb, firma_id, w.id, z.id, d); }
      const { error } = await sb.from("wazenia").insert(wazToRow(z, firma_id, id, mm, sciezka)); if (error) throw error;
    }
    for (const z of (w.waz || []).filter((z) => oz.has(z.id) && (z.korekty || []).length > (oz.get(z.id).korekty || []).length)) {
      const k = z.korekty[z.korekty.length - 1];
      const { error } = await sb.from("wazenia").update({ masa: r1(z.w), korekta_powod: k.powod }).eq("app_id", z.id); if (error) throw error;
    }
    if (o.status !== w.status && (w.status === "do_wyplaty" || w.status === "otwarta" || w.status === "anulowana")) {
      const { error } = await sb.from("wizyty").update({ status: w.status, ...(w.status === "anulowana" ? { powod_anulowania: w.powodAnul || "" } : {}) }).eq("id", id); if (error) throw error;
    }
    if (o.typ !== w.typ || (o.plate || "") !== (w.plate || "")) { const { error } = await sb.from("wizyty").update({ typ: w.typ, tablica: w.plate || null }).eq("id", id); if (error) throw error; }
  }
}
async function zapiszFotoPlac(sb, firma_id, wizApp, wazApp, dataUrl) {
  const m = String(dataUrl).match(/^data:(image\/[\w.+-]+);base64,(.+)$/); if (!m) return null;
  const bin = atob(m[2]); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  const ext = m[1] === "image/png" ? "png" : m[1] === "image/webp" ? "webp" : "jpg";
  const sciezka = `${firma_id}/plac/${wizApp}/${wazApp}.${ext}`;
  const { error } = await sb.storage.from("dowody").upload(sciezka, new Blob([buf], { type: m[1] }), { contentType: m[1], upsert: true }); if (error) throw error;
  return sciezka;
}
export const TABLE_KEYS = ["sk_mat_v2", "sk_tx_v2", "sk_disp_v2"];

// ── import pliku kopii (Szef → Eksport → Pobierz pełną kopię) do nowej bazy ──
export async function importBackup(sb, firma_id, backup, onProgress = () => {}) {
  const get = (k) => { try { return JSON.parse(backup.data[k] || "null") || []; } catch (e) { return []; } };
  const mats = get("sk_mat_v2"), txs = get("sk_tx_v2").slice().sort((a, b) => a.ts - b.ts), disp = get("sk_disp_v2");
  onProgress(`Cennik: ${mats.length}`);
  if (mats.length) { const { error } = await sb.from("cennik").upsert(mats.map((m) => matToRow(m, firma_id)), { onConflict: "firma_id,app_id" }); if (error) throw error; }
  const mm = await matMap(sb);
  const klienci = new Map(); txs.forEach((t) => { const r = klientToRow(t, firma_id); const o = klienci.get(r.app_id); if (o) { if (t.plate && !o.rejestracje.includes(t.plate)) o.rejestracje.push(t.plate); } else klienci.set(r.app_id, r); });
  const kl = [...klienci.values()];
  for (let i = 0; i < kl.length; i += 500) { const { error } = await sb.from("klienci").upsert(kl.slice(i, i + 500), { onConflict: "firma_id,app_id" }); if (error) throw error; }
  const { data: kRows, error: ke } = await sb.from("klienci").select("id,app_id"); if (ke) throw ke;
  const kId = {}; kRows.forEach((r) => { kId[r.app_id] = r.id; });
  for (let i = 0; i < txs.length; i += 200) {
    const part = txs.slice(i, i + 200).map((t) => txToRows(t, firma_id, kId[klientKey(t)], mm));
    const { data, error } = await sb.from("transakcje").upsert(part.map((p) => p.tx), { onConflict: "firma_id,app_id" }).select("id,app_id"); if (error) throw error;
    const idOf = {}; data.forEach((r) => { idOf[r.app_id] = r.id; });
    const poz = []; part.forEach((p) => p.pozycje.forEach((q) => poz.push({ ...q, transakcja_id: idOf[p.tx.app_id] })));
    if (poz.length) { const { error: e2 } = await sb.from("pozycje").insert(poz); if (e2) throw e2; }
    onProgress(`Przyjęcia: ${Math.min(i + 200, txs.length)}/${txs.length}`);
  }
  if (disp.length) { const { error } = await sb.from("wydania").upsert(disp.map((d) => dispToRow(d, firma_id, mm)), { onConflict: "firma_id,app_id" }); if (error) throw error; }
  const { error: ne } = await sb.rpc("ustaw_numeracje"); if (ne) throw ne;
  onProgress(`Gotowe: ${mats.length} towarów, ${kl.length} klientów, ${txs.length} przyjęć, ${disp.length} wydań.`);
  return { cennik: mats.length, klienci: kl.length, przyjecia: txs.length, wydania: disp.length };
}
