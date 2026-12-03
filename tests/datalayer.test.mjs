// Test mapowania aplikacja ↔ tabele (bez bazy): dane demo → wiersze → z powrotem = to samo
import assert from "node:assert/strict";
import { matToRow, rowToMat, txToRows, rowsToTx, klientToRow, klientKey, dispToRow, rowToDisp, setV0009, setV0010, TABLE_KEYS, wizToRow, wazToRow, rowsToWiz, alertyPlacu, savePlac } from "../datalayer.js";
const F = "f1";
const mats = [{ id: "m_cu1", n: "Miedź 1A", g: "CU", buy: 30.5, sell: 33 }, { id: "m_fe1", n: "Stal", g: "FE", buy: 1.2, sell: 1.45 }];
const matRows = mats.map((m, i) => ({ ...matToRow(m, F), id: "db" + i }));
const mm = { m_cu1: "db0", m_fe1: "db1" }, back = { db0: "m_cu1", db1: "m_fe1" };
assert.deepEqual(matRows.map(rowToMat).map(({ id, n, buy, sell }) => ({ id, n, buy, sell })), mats.map(({ id, n, buy, sell }) => ({ id, n, buy, sell })));
const txs = [
  { id: "t1", no: "FPO/2026/11/0001", ts: Date.parse("2026-11-20T10:00:00Z"), kind: "FPO", payment: "gotowka", plate: "SK 12345", osoba: { imie: "Jan", nazwisko: "Kowalski", adres: "ul. Polna 1", dowod: "ABC123456" }, pos: [{ matId: "m_cu1", n: "Miedź 1A", w: 12.5, price: 30.5 }] },
  { id: "t2", no: "KPO/2026/11/0001", ts: Date.parse("2026-11-21T09:00:00Z"), kind: "KPO", payment: "przelew", plate: "WZ 1A", firma: { nazwa: "MetalTech", nip: "954-22-33-444" }, pos: [{ matId: "m_fe1", n: "Stal", w: 1500, price: 1.2 }, { matId: "m_cu1", n: "Miedź 1A", w: 3, price: 30 }] },
];
const kl = txs.map((t, i) => ({ ...klientToRow(t, F), id: "k" + i }));
assert.equal(klientKey(txs[1]), "F:9542233444");
const txRows = [], poz = [];
txs.forEach((t, i) => { const r = txToRows(t, F, "k" + i, mm); txRows.push({ ...r.tx, id: "x" + i }); r.pozycje.forEach((p) => poz.push({ ...p, transakcja_id: "x" + i })); });
assert.equal(txRows[1].suma, 1890); assert.equal(txRows[1].masa, 1503);
const round = rowsToTx(txRows, poz, kl, back);
const strip = (t) => ({ id: t.id, no: t.no, ts: t.ts, kind: t.kind, payment: t.payment, plate: t.plate, osoba: t.osoba, firma: t.firma, pos: t.pos.map(({ matId, n, w, price }) => ({ matId, n, w, price })) });
assert.deepEqual(round.map(strip).sort((a, b) => a.ts - b.ts), txs.map(strip));
// grupa towaru wraca z cennika (bez niej dokument FPO nie zna kodu odpadu); pola FPO produkt/uwagi przechodzą w obie strony
const t3 = { id: "t3", no: "FPO/2026/11/0002", ts: Date.parse("2026-11-22T08:00:00Z"), kind: "FPO", payment: "gotowka", plate: "", produkt: "Rury i rynny", uwagi: "mokre", osoba: { imie: "A", nazwisko: "B", adres: "C", dowod: "D1" }, pos: [{ matId: "m_cu1", n: "Miedź 1A", w: 2, price: 30 }] };
const r3 = txToRows(t3, F, "k9", mm); assert.equal(r3.tx.produkt, "Rury i rynny");
const back3 = rowsToTx([{ ...r3.tx, id: "x9" }], r3.pozycje.map((p) => ({ ...p, transakcja_id: "x9" })), [{ id: "k9", typ: "osoba" }], back, { db0: "CU", db1: "FE" })[0];
assert.equal(back3.pos[0].g, "CU"); assert.equal(back3.produkt, "Rury i rynny"); assert.equal(back3.uwagi, "mokre");
const d = { id: "d1", matId: "m_fe1", w: 900, contractor: "Cognor", dateKey: "2026-11-22", ts: Date.parse("2026-11-22T12:00:00Z") };
const dr = rowToDisp({ ...dispToRow(d, F, mm), id: "w1", created_at: "2026-11-22T12:00:00Z" }, back);
assert.deepEqual({ id: dr.id, matId: dr.matId, w: dr.w, contractor: dr.contractor, dateKey: dr.dateKey }, { id: "d1", matId: "m_fe1", w: 900, contractor: "Cognor", dateKey: "2026-11-22" });

// 0009: baza bez nowych kolumn → nic nowego nie idzie (inaczej PostgREST odrzuci zapis); z kolumnami → wariant, widoczność i migawka w obie strony
const wariant = { id: "m_zel_j", n: "Żeliwo — jakość", g: "FE", buy: 1.2, sell: 0, pub: false, wariantOd: "m_zel" };
setV0009(false);
assert.ok(!("publiczny" in matToRow(wariant, F)) && !("wariant_od" in matToRow(wariant, F)), "bez 0009: brak nowych kolumn w cenniku");
const txW = { id: "t9", no: "FPO/2026/12/0001", ts: Date.parse("2026-12-02T10:00:00Z"), kind: "FPO", payment: "gotowka", plate: "", osoba: { imie: "Jan", nazwisko: "K", adres: "x", dowod: "ABC" }, pos: [{ matId: "m_zel_j", n: "Żeliwo — jakość", g: "FE", w: 100, price: 1.25, ukryty: true, bazowa: 1.1, cennik: 1.2 }] };
assert.ok(!("wariant_ukryty" in txToRows(txW, F, "k1", { m_zel_j: "db9" }).pozycje[0]), "bez 0009: brak nowych kolumn w pozycjach");
setV0009(true);
const wr = matToRow(wariant, F);
assert.equal(wr.publiczny, false); assert.equal(wr.wariant_od, "m_zel");
const wb = rowToMat({ ...wr, id: "db9" });
assert.equal(wb.pub, false); assert.equal(wb.wariantOd, "m_zel");
assert.equal(rowToMat({ ...matToRow(mats[0], F), id: "db0" }).pub, undefined, "pozycja publiczna nie dostaje pub:false");
const { tx: txRow, pozycje: pz } = txToRows(txW, F, "k1", { m_zel_j: "db9" });
assert.equal(pz[0].wariant_ukryty, true); assert.equal(pz[0].cena_bazowa, 1.1); assert.equal(pz[0].cena_cennik, 1.2);
const backW = rowsToTx([{ ...txRow, id: "tx9", created_at: "2026-12-02T10:00:00Z", utworzyl: "u-ania" }], [{ ...pz[0], transakcja_id: "tx9" }], [{ id: "k1", imie: "Jan", nazwisko: "K", adres: "x", dowod_nr: "ABC" }], { db9: "m_zel_j" });
assert.equal(backW[0].kto, "u-ania", "autor przyjęcia z bazy");
assert.equal(backW[0].pos[0].ukryty, true); assert.equal(backW[0].pos[0].bazowa, 1.1); assert.equal(backW[0].pos[0].cennik, 1.2);
setV0009(false);
{
// 0010 (Plac): przed migracją karty nie są kluczem tabelowym, przyjęcie bez wizyta_id i bez brutto/tara
const tW = { id: "tw", no: "FPO/2026/12/0001", ts: Date.now(), kind: "FPO", payment: "gotowka", plate: "GD 1", wizyta: "w_app1", osoba: { imie: "A", nazwisko: "B", adres: "C" }, pos: [{ matId: "m_fe1", n: "Stal", w: 1454, price: 1.2, brutto: 3200, tara: 1700, zAuta: 46 }, { matId: "m_cu1", n: "Mosiądz", w: 46, price: 18, brutto: 70, taraPoj: 24 }] };
assert.ok(!TABLE_KEYS.includes("sk_plac_v1"));
{ const r = txToRows(tW, F, "k1", mm, { w_app1: "wdb1" }); assert.equal(r.tx.wizyta_id, undefined); assert.equal(r.pozycje[0].brutto, undefined); }
setV0010(true);
assert.ok(TABLE_KEYS.includes("sk_plac_v1"));
{ const r = txToRows(tW, F, "k1", mm, { w_app1: "wdb1" }); assert.equal(r.tx.wizyta_id, "wdb1"); assert.equal(r.pozycje[0].brutto, 3200); assert.equal(r.pozycje[0].tara, 1700); assert.equal(r.pozycje[1].tara_pojemnika, 24);
  const b = rowsToTx([{ ...r.tx, id: "xw", created_at: new Date().toISOString() }], r.pozycje.map((p) => ({ ...p, transakcja_id: "xw" })), [{ id: "k1" }], back, {}, { wdb1: "w_app1" })[0];
  assert.equal(b.wizyta, "w_app1"); assert.equal(b.pos[0].brutto, 3200); assert.equal(b.pos[1].taraPoj, 24); }
// karta i ważenia: tara bez towaru i ceny; kolor z pojemnikiem; w obie strony
const W = { id: "w_app1", no: 14, kolor: 5, plate: "GD12345", typ: "oba", status: "otwarta", punkt: "pk1", ts: Date.parse("2026-12-03T08:00:00Z"), kto: "u1",
  waz: [{ id: "z1", rodzaj: "brutto", matId: "m_fe1", n: "Stal", w: 3200, price: 1.2, ts: Date.parse("2026-12-03T08:01:00Z"), kto: "u1", foto: "idb" },
        { id: "z2", rodzaj: "kolor", matId: "m_cu1", n: "Mosiądz", w: 70, taraPoj: 24, zBrutto: true, price: 18.5, powod: "Stały klient", ts: Date.parse("2026-12-03T08:03:00Z"), kto: "u1", foto: "idb" },
        { id: "z3", rodzaj: "tara", w: 1700, ts: Date.parse("2026-12-03T08:10:00Z"), kto: "u1", foto: "idb" }] };
const wr = { ...wizToRow(W, F), id: "wdb1", status: "otwarta", created_at: "2026-12-03T08:00:00Z", utworzyl: "u1" };
assert.equal(wr.numer, 14); assert.equal(wr.punkt_id, "pk1"); assert.equal(wr.typ, "oba");
const zr = W.waz.map((z, i) => ({ ...wazToRow(z, F, "wdb1", mm, "f1/plac/w_app1/" + z.id + ".jpg"), id: "zdb" + i, created_at: new Date(z.ts).toISOString(), utworzyl: "u1", cena_cennik: z.rodzaj === "kolor" ? 18 : z.rodzaj === "brutto" ? 1.2 : null }));
assert.equal(zr[2].towar_id, null); assert.equal(zr[2].cena, null); assert.equal(zr[1].tara_pojemnika, 24); assert.equal(zr[1].z_brutto, true); assert.equal(zr[0].tara_pojemnika, 0);
const wb = rowsToWiz([wr], zr, back, { db0: "CU", db1: "FE" })[0];
assert.equal(wb.id, "w_app1"); assert.equal(wb.no, 14); assert.equal(wb.waz.length, 3); assert.equal(wb.waz[1].taraPoj, 24); assert.equal(wb.waz[1].zBrutto, true); assert.equal(wb.waz[1].cennik, 18); assert.equal(wb.waz[2].matId, undefined);
assert.ok(wb.waz.every((z) => z.foto && z.foto.startsWith("s:f1/plac/")));
// alerty z danych: powód ceny → „cena”; tara inna niż średnia z poprzednich wizyt o > 50 kg → „tara”
const hist = { ...wb, id: "w_old", ts: wb.ts - 86400000, status: "wyplacona", waz: [{ id: "h", rodzaj: "tara", w: 1840, ts: wb.ts - 86400000 }] };
const al = alertyPlacu([wb, hist]).find((x) => x.id === "w_app1").alerty;
assert.ok(al.some((a) => a.typ === "cena" && /Stały klient/.test(a.txt))); assert.ok(al.some((a) => a.typ === "tara" && /zwykle 1840 kg, dziś 1700 kg \(\u2212140 kg\)/.test(a.txt)), JSON.stringify(al));
// savePlac: nowa karta → insert; nowe ważenie → zdjęcie do Storage, potem insert z ścieżką; „Cofnij” → delete; do kasy → update statusu PO ważeniach
const calls = [];
const q = (tab) => { const o = { _t: tab, insert: (r) => { calls.push(["insert", tab, r]); return Promise.resolve({ error: null }); }, delete: () => ({ eq: (k, v) => { calls.push(["delete", tab, v]); return Promise.resolve({ error: null }); } }),
  update: (r) => ({ eq: (k, v) => { calls.push(["update", tab, r, v]); return Promise.resolve({ error: null }); } }),
  select: () => ({ in: (k, ids) => Promise.resolve({ data: ids.map((a) => ({ id: "db_" + a, app_id: a })), error: null }), then: (f) => Promise.resolve({ data: [{ id: "db0", app_id: "m_cu1" }, { id: "db1", app_id: "m_fe1" }], error: null }).then(f) }) }; return o; };
const sbF = { from: q, storage: { from: () => ({ upload: (p) => { calls.push(["upload", p]); return Promise.resolve({ error: null }); } }) } };
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const w0 = { ...W, waz: [W.waz[0], W.waz[1]] }, w1 = { ...W, status: "do_wyplaty", waz: [W.waz[0], W.waz[2]] };
await savePlac(sbF, F, [w1], [w0], { foto: async () => PNG });
const ix = (t) => calls.findIndex((c) => c[0] === t[0] && c[1] === t[1]);
assert.deepEqual(calls.filter((c) => c[0] === "delete").map((c) => c[2]), ["z2"], "Cofnij = delete");
const ins = calls.find((c) => c[0] === "insert" && c[1] === "wazenia"); assert.equal(ins[2].app_id, "z3"); assert.equal(ins[2].zdjecie, "f1/plac/w_app1/z3.png"); assert.equal(ins[2].wizyta_id, "db_w_app1");
assert.ok(calls.findIndex((c) => c[0] === "upload") < ix(["insert", "wazenia"]), "zdjęcie przed ważeniem");
const up = calls.find((c) => c[0] === "update" && c[1] === "wizyty"); assert.equal(up[2].status, "do_wyplaty"); assert.ok(calls.indexOf(up) > ix(["insert", "wazenia"]), "status po ważeniach");
calls.length = 0; await savePlac(sbF, F, [{ id: "w_new", no: 3, kolor: 2, plate: "", typ: "kolor", status: "otwarta", waz: [] }], [], {});
assert.equal(calls[0][0], "insert"); assert.equal(calls[0][1], "wizyty"); assert.equal(calls[0][2][0].app_id, "w_new");
setV0010(false); assert.ok(!TABLE_KEYS.includes("sk_plac_v1"));
}
console.log("datalayer: mapowanie w obie strony OK (cennik, klienci, przyjęcia z pozycjami, grupa towaru, produkt/uwagi FPO, wydania, 0009: warianty / widoczność / migawka / autor, 0010: karty, ważenia, alerty, kolejność zapisu Placu)");
