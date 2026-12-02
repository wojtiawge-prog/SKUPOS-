// SkupOS — test schematu: punkty skupu + numeracja FPO/KPO (wspólna / osobna w punkcie). Etap 5555.
// Cały łańcuch migracji z supabase/migrations na czystym Postgresie w pamięci (PGlite) — bez dotykania SKUPOS-prod.
// Uruchom: node supabase/test_punkty.mjs
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");
let failed = 0, passed = 0;
const ok = (name, cond, info = "") => { if (cond) { passed++; console.log("  ✓", name); } else { failed++; console.log("  ✗", name, info); } };
const throws = async (fn) => { try { await fn(); return false; } catch (e) { return e.message || true; } };

const db = new PGlite();
await db.exec(`create schema auth; create table auth.users(id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$;
create schema storage; create table storage.buckets(id text primary key, name text, public bool, file_size_limit int, allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
create or replace function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n,'/') $$;
create role authenticated; create role anon; grant usage on schema public to authenticated, anon;`);

console.log("SkupOS — punkty i numeracja (PGlite)");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
let chainOk = true, fPre = null;
const ymPre = (() => { const d = new Date(); return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`; })();
for (const f of files) {
  if (f.startsWith("0007")) { // stan jak na SKUPOS-prod 2.12: przyjęcia z numerami nadanymi przez aplikację (0008, 0009)
    const uPre = "66666666-6666-6666-6666-666666666666";
    await db.exec(`insert into auth.users values ('${uPre}'); set test.uid='${uPre}';`);
    fPre = (await db.query(`select public.zaloz_firme('Przed 0007','1111111111','Ktoś') as f`)).rows[0].f;
    await db.query(`insert into public.transakcje(firma_id,rodzaj,utworzyl,nr) values ($1,'FPO',$2,$3),($1,'FPO',$2,$4)`, [fPre, uPre, `FPO/${ymPre}/0008`, `FPO/${ymPre}/0009`]);
    await db.exec(`reset test.uid;`);
  }
  if (f.startsWith("0008")) // stan uprawnień jak na SKUPOS-prod 2.12: punkty bez SELECT/INSERT/UPDATE, TRUNCATE dla anon i zalogowanych
    await db.exec(`revoke all on public.punkty from authenticated; grant truncate on public.punkty to anon; grant truncate on all tables in schema public to authenticated;`);
  try { await db.exec(fs.readFileSync(path.join(dir, f), "utf8")); } catch (e) { chainOk = false; console.log("   błąd w", f, e.message.slice(0, 160)); break; }
}
ok(`łańcuch ${files.length} migracji (0001 → ${files[files.length - 1].slice(0, 4)}) stosuje się na czystej bazie`, chainOk);
if (!chainOk) process.exit(1);
{ await db.exec(`set test.uid='66666666-6666-6666-6666-666666666666';`); const r = (await db.query(`insert into public.transakcje(firma_id,rodzaj,utworzyl) values ($1,'FPO','66666666-6666-6666-6666-666666666666') returning nr`, [fPre])).rows[0].nr; await db.exec(`reset test.uid;`);
  ok("po 0007 licznik startuje ZA istniejącymi numerami (0009 → 0010, bez duplikatu)", r === `FPO/${ymPre}/0010`, r); }
ok("migracja 0007 bez DROP i bez DELETE", !/^\s*(drop|delete)\b/im.test(fs.readFileSync(path.join(dir, "0007_numeracja_punkty.sql"), "utf8")));

ok("migracja 0008 bez DROP i bez DELETE", !/^\s*(drop|delete)\b/im.test(fs.readFileSync(path.join(dir, "0008_uprawnienia_punkty_truncate.sql"), "utf8")));
const priv = async (role, t, p) => (await db.query(`select has_table_privilege($1, $2, $3) as v`, [role, t, p])).rows[0].v;
ok("0008: zalogowani mają SELECT/INSERT/UPDATE na punkty (RLS pilnuje firmy)", (await priv("authenticated", "public.punkty", "SELECT")) && (await priv("authenticated", "public.punkty", "INSERT")) && (await priv("authenticated", "public.punkty", "UPDATE")));
ok("0008: zalogowani nie kasują punktów (DELETE) — tylko archiwizacja", !(await priv("authenticated", "public.punkty", "DELETE")));
ok("0008: anon bez żadnych praw do punktów", !(await priv("anon", "public.punkty", "SELECT")) && !(await priv("anon", "public.punkty", "TRUNCATE")));
{ const t = (await db.query(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'`)).rows.map((r) => r.relname);
  const zle = []; for (const x of t) for (const r of ["anon", "authenticated"]) if (await priv(r, "public." + x, "TRUNCATE")) zle.push(r + ":" + x);
  ok("0008: TRUNCATE (omija RLS i zakaz kasowania przyjęć) zabrany na wszystkich tabelach", zle.length === 0, zle.join(", ")); }

const U = { o: "11111111-1111-1111-1111-111111111111", a: "22222222-2222-2222-2222-222222222222", b: "33333333-3333-3333-3333-333333333333", k: "44444444-4444-4444-4444-444444444444", o2: "55555555-5555-5555-5555-555555555555", c: "77777777-7777-7777-7777-777777777777" };
await db.exec(`insert into auth.users values ${Object.values(U).map((u) => `('${u}')`).join(",")};`);
const as = async (u, role = "authenticated") => { await db.exec(`reset role; set test.uid='${u}'; ${role ? `set role ${role};` : ""}`); };
const q1 = async (sql, p = []) => (await db.query(sql, p)).rows[0];
const ym = (() => { const d = new Date(); return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`; })();

// firma 1: właściciel, 2 punkty, pracownik A (Kościerzyna), pracownik B (bez punktu), kierowca
await as(U.o, null);
const f = (await q1(`select public.zaloz_firme('Złom-Met','1234567890','Wojtek') as f`)).f;
const p1 = (await q1(`insert into public.punkty(firma_id,nazwa) values ($1,'Kościerzyna') returning id`, [f])).id;
const p2 = (await q1(`insert into public.punkty(firma_id,nazwa,prefix) values ($1,'Kartuzy','KAR') returning id`, [f])).id;
for (const [u, rola, imie] of [[U.a, "pracownik", "Ania"], [U.b, "pracownik", "Bartek"], [U.k, "kierowca", "Kuba"], [U.c, "client", "Klient Jan"]]) {
  await as(U.o, null); const k = (await q1(`select public.utworz_zaproszenie('${rola}') k`)).k;
  await as(u, null); await db.query(`select public.przyjmij_zaproszenie($1,$2)`, [k, imie]);
}
await as(U.o, null); await db.query(`update public.profile set punkt_id=$1 where id=$2`, [p1, U.a]);
// firma 2 (obca)
await as(U.o2, null);
const f2 = (await q1(`select public.zaloz_firme('Obcy Skup','9999999999','Obcy') as f`)).f;
const pObcy = (await q1(`insert into public.punkty(firma_id,nazwa) values ($1,'Obcy punkt') returning id`, [f2])).id;

const rez = async (u, rodzaj, punkt = null) => { await as(u); return (await q1(`select public.rezerwuj_numer($1,$2) n`, [rodzaj, punkt])).n; };
const insTx = async (u, rodzaj = "FPO", punkt = null) => { await as(u); return (await q1(`insert into public.transakcje(firma_id,rodzaj,utworzyl,punkt_id) values ($1,$2,$3,$4) returning nr, punkt_id`, [f, rodzaj, u, punkt])); };

// ── numeracja wspólna (domyślna)
ok("domyślnie numeracja wspólna dla firmy", (await (async () => { await as(U.o, null); return (await q1(`select numeracja_per_punkt v from public.firmy where id=$1`, [f])).v; })()) === false);
const n1 = await rez(U.o, "FPO"), n2 = await rez(U.a, "FPO"), t3 = await insTx(U.b);
ok("wspólna: kolejne numery 0001, 0002, 0003 niezależnie od punktu i osoby", n1 === `FPO/${ym}/0001` && n2 === `FPO/${ym}/0002` && t3.nr === `FPO/${ym}/0003`, `${n1} ${n2} ${t3.nr}`);
const t4 = await insTx(U.a);
ok("pracownik przypisany: przyjęcie dostaje jego punkt i kolejny wspólny numer", t4.punkt_id === p1 && t4.nr === `FPO/${ym}/0004`, JSON.stringify(t4));
ok("KPO ma osobny licznik", (await rez(U.o, "KPO")) === `KPO/${ym}/0001`);
await as(U.a); const keep = (await q1(`insert into public.transakcje(firma_id,rodzaj,utworzyl,nr) values ($1,'FPO',$2,'FPO/2026/11/0042') returning nr`, [f, U.a])).nr;
ok("numer zarezerwowany / z importu zostaje bez zmian", keep === "FPO/2026/11/0042");

// ── przełączenie na numerację osobną w punkcie
await as(U.a);
ok("pracownik NIE może przełączyć numeracji (RLS)", ((await db.query(`update public.firmy set numeracja_per_punkt=true where id=$1 returning id`, [f])).rows.length) === 0);
await as(U.o);
ok("właściciel przełącza na „osobna w punkcie”", ((await db.query(`update public.firmy set numeracja_per_punkt=true where id=$1 returning id`, [f])).rows.length) === 1);
const a1 = await rez(U.a, "FPO"), a2 = await rez(U.a, "FPO", p2);
ok("osobna: pracownik Kościerzyny dostaje KOS/0001, potem KOS/0002 — nawet gdy poda inny punkt", a1 === `FPO/KOS/${ym}/0001` && a2 === `FPO/KOS/${ym}/0002`, `${a1} ${a2}`);
const k1 = await rez(U.o, "FPO", p2);
ok("osobna: właściciel w Kartuzach — własny prefiks KAR i licznik od 0001", k1 === `FPO/KAR/${ym}/0001`, k1);
const c5 = await rez(U.b, "FPO");
ok("osobna: osoba bez punktu dalej w numeracji wspólnej (kolejny numer)", c5 === `FPO/${ym}/0005`, c5);
const t5 = await insTx(U.a);
ok("osobna: przyjęcie bez numeru (offline) → numer punktu z bazy przy synchronizacji", t5.nr === `FPO/KOS/${ym}/0003` && t5.punkt_id === p1, JSON.stringify(t5));
ok("osobna: KPO w punkcie ma własny licznik", (await rez(U.a, "KPO")) === `KPO/KOS/${ym}/0001`);

// ── zabezpieczenia
ok("kierowca nie nadaje numerów", !!(await throws(() => rez(U.k, "FPO"))));
ok("aplikacja nie zawoła wewnętrznego licznika _kolejny_numer", !!(await throws(async () => { await as(U.a); await db.query(`select public._kolejny_numer($1,'FPO',null)`, [f]); })));
ok("nieznany rodzaj dokumentu odrzucony", !!(await throws(() => rez(U.o, "XYZ"))));
ok("punkt z obcej firmy w rezerwacji jest ignorowany (numer wspólny, nie obcy)", (await rez(U.o, "FPO", pObcy)) === `FPO/${ym}/0006`);
ok("przyjęcie z punktem obcej firmy odrzucone", !!(await throws(() => insTx(U.o, "FPO", pObcy))));
ok("przypisanie pracownika do punktu obcej firmy odrzucone", !!(await throws(async () => { await as(U.o, null); await db.query(`update public.profile set punkt_id=$1 where id=$2`, [pObcy, U.b]); })));
ok("prefiks musi być 1–5 wielkich liter/cyfr", !!(await throws(async () => { await as(U.o, null); await db.query(`update public.punkty set prefix='ko s' where id=$1`, [p1]); })));
ok("prefiks unikalny w firmie", !!(await throws(async () => { await as(U.o, null); await db.query(`update public.punkty set prefix='KAR' where id=$1`, [p1]); })));
const tK = await insTx(U.o, "FPO", p2); // przyjęcie w Kartuzach — Ania (Kościerzyna) nie może go widzieć
await as(U.o);
ok("kontrola: właściciel widzi przyjęcie z Kartuz", (await db.query(`select count(*)::int n from public.transakcje where punkt_id = $1`, [p2])).rows[0].n === 1 && tK.nr === `FPO/KAR/${ym}/0002`, JSON.stringify(tK));
await as(U.a);
ok("pracownik punktu widzi tylko swój punkt i stare przyjęcia bez punktu (RLS)", (await db.query(`select count(*)::int n from public.transakcje where punkt_id is not null and punkt_id <> $1`, [p1])).rows[0].n === 0);
await as(U.a);
ok("pracownik nie widzi liczników numeracji", !!(await throws(() => db.query(`select * from public.numeracja_punkty`))));
await as(U.o);
ok("właściciel (zalogowany, nie superużytkownik) dodaje punkt w aplikacji", !(await throws(async () => { await db.query(`insert into public.punkty(firma_id,nazwa) values ($1,'Chojnice')`, [f]); })));
ok("właściciel widzi swoje punkty (SELECT)", (await db.query(`select id from public.punkty`)).rows.length >= 3);
await as(U.a);
ok("pracownik nie doda punktu (RLS: tylko właściciel)", !!(await throws(async () => { await db.query(`insert into public.punkty(firma_id,nazwa) values ($1,'Lewy punkt')`, [f]); })));
ok("pracownik nie wykona TRUNCATE przyjęć", !!(await throws(async () => { await db.query(`truncate public.transakcje cascade`); })));
await as(U.o, null);

// ── 0009: cennik — warianty, widoczność dla klientów, migawka ceny specjalnej ──
ok("migracja 0009 bez kasowania danych (DROP tylko reguły odczytu)", !/^\s*(delete|truncate|drop\s+(table|column))\b/im.test(fs.readFileSync(path.join(dir, "0009_cennik_warianty.sql"), "utf8")));
await as(U.o, null);
await db.query(`insert into public.cennik(firma_id,app_id,nazwa,grupa,cena_skup) values ($1,'m_zel','Żeliwo','FE',1.10)`, [f]);
await db.query(`insert into public.cennik(firma_id,app_id,nazwa,grupa,cena_skup,publiczny,wariant_od) values ($1,'m_zel_j','Żeliwo — jakość','FE',1.20,false,'m_zel')`, [f]);
const def = await q1(`select publiczny from public.cennik where app_id='m_zel'`);
ok("0009: nowa pozycja domyślnie publiczna", def.publiczny === true);
await as(U.a);
const prac = (await db.query(`select app_id from public.cennik where app_id like 'm_zel%' order by app_id`)).rows.map((r) => r.app_id).join(",");
ok("0009: pracownik widzi wariant ukryty (przyjmuje po nim)", prac === "m_zel,m_zel_j", prac);
await as(U.c);
const kl = (await db.query(`select app_id from public.cennik where app_id like 'm_zel%' order by app_id`)).rows.map((r) => r.app_id).join(",");
ok("0009: klient NIE widzi wariantu ukrytego (tylko publiczne)", kl === "m_zel", kl);
await as(U.o, null);
const tz = await insTx(U.a, "FPO", p1);
await as(U.a);
const txId = (await q1(`select id from public.transakcje where nr=$1`, [tz.nr])).id;
await db.query(`insert into public.pozycje(firma_id,transakcja_id,nazwa,masa,cena,wariant_ukryty,cena_bazowa,cena_cennik) values ($1,$2,'Żeliwo — jakość',100,1.25,true,1.10,1.20)`, [f, txId]);
const poz = await q1(`select wariant_ukryty, cena_bazowa::float8 cb, cena_cennik::float8 cc from public.pozycje where transakcja_id=$1`, [txId]);
ok("0009: pozycja zapamiętuje cenę specjalną (migawka), cenę bazową i cenę z cennika", poz.wariant_ukryty === true && poz.cb === 1.1 && poz.cc === 1.2, JSON.stringify(poz));
const autor = await q1(`select utworzyl from public.transakcje where id=$1`, [txId]);
ok("0009: autor przyjęcia zapisany przez bazę (kto użył ceny specjalnej)", autor.utworzyl === U.a);
await as(U.o, null);

// ── 0010: „Plac” — karta wizyty, ważenia przypięte do karty, jedna wypłata ──
ok("migracja 0010 bez DROP i bez kasowania danych", !/^\s*(drop|delete|truncate)\b/im.test(fs.readFileSync(path.join(dir, "0010_plac_wizyty.sql"), "utf8")));
await as(U.o, null);
const opr = "88888888-8888-8888-8888-888888888888";
await db.exec(`insert into auth.users values ('${opr}')`);
{ const k = (await q1(`select public.utworz_zaproszenie('operator') k`)).k; await as(opr, null); await db.query(`select public.przyjmij_zaproszenie($1,$2)`, [k, "Kierownik Olek"]); }
await as(U.o, null);
const stal = (await q1(`insert into public.cennik(firma_id,app_id,nazwa,grupa,cena_skup) values ($1,'m_st','Złom stalowy','FE',1.00) returning id`, [f])).id;
const mos = (await q1(`insert into public.cennik(firma_id,app_id,nazwa,grupa,cena_skup) values ($1,'m_mos','Mosiądz','CU',18.00) returning id`, [f])).id;
const kosz = (await q1(`insert into public.tary_pojemnikow(firma_id,nazwa,tara) values ($1,'Kosz 3',24) returning id`, [f])).id;
const foto = `${f}/plac/x.jpg`;
const otworz = async (u, typ = "oba", tablica = "GD 12345") => { await as(u); return q1(`insert into public.wizyty(firma_id,typ,tablica,app_id) values ($1,$2,$3,$4) returning id, numer, punkt_id, tablica`, [f, typ, tablica, "w" + Math.random()]); };
const waz = async (u, w, rodzaj, masa, extra = {}) => { await as(u); const e = { towar_id: null, cena: null, tara_pojemnika: 0, pojemnik_id: null, z_brutto: false, powod_ceny: null, zdjecie: foto, ...extra };
  return q1(`insert into public.wazenia(firma_id,wizyta_id,rodzaj,masa,towar_id,cena,pojemnik_id,z_brutto,powod_ceny,zdjecie,app_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id, tara_pojemnika::float8 tp, cena_cennik::float8 cc`,
    [f, w, rodzaj, masa, e.towar_id, e.cena, e.pojemnik_id, e.z_brutto, e.powod_ceny, e.zdjecie, "z" + Math.random()]); };
const W1 = await otworz(U.a);
ok("0010: karta dostaje najniższy wolny numer, punkt pracownika i znormalizowaną tablicę", W1.numer === 1 && W1.punkt_id === p1 && W1.tablica === "GD12345", JSON.stringify(W1));
const W2 = await otworz(U.a, "kolor", "GKS 1");
ok("0010: drugie auto na placu w tym punkcie = numer 2", W2.numer === 2);
{ await as(U.a); const r = await q1(`insert into public.wizyty(firma_id,typ,numer,app_id) values ($1,'stal',1,'wdup') returning numer`, [f]);
  ok("0010: zajęty numer (dwa telefony naraz) → baza daje następny wolny, bez duplikatu", r.numer === 3, r.numer); }
ok("0010: ważenie bez karty odrzucone", !!(await throws(async () => { await as(U.a); await db.query(`insert into public.wazenia(firma_id,rodzaj,masa,zdjecie) values ($1,'kolor',10,$2)`, [f, foto]); })));
ok("0010: brutto bez zdjęcia kabiny odrzucone (domyślne ustawienie)", !!(await throws(() => waz(U.a, W1.id, "brutto", 3450, { towar_id: stal, cena: 1.0, zdjecie: null }))));
await waz(U.a, W1.id, "brutto", 3450, { towar_id: stal, cena: 1.0 });
const kol = await waz(U.a, W1.id, "kolor", 70, { towar_id: mos, cena: 18.0, pojemnik_id: kosz, z_brutto: true });
ok("0010: tara pojemnika z biblioteki (Kosz 3 = 24 kg) i cena z cennika ustawia baza", kol.tp === 24 && kol.cc === 18, JSON.stringify(kol));
ok("0010: kolor bez zdjęcia odrzucony (domyślnie „kolory zawsze”)", !!(await throws(() => waz(U.a, W1.id, "kolor", 30, { towar_id: mos, cena: 18, zdjecie: null }))));
ok("0010: cena ponad cennik o > 3% bez powodu odrzucona", !!(await throws(() => waz(U.a, W1.id, "kolor", 30, { towar_id: mos, cena: 18.6 }))));
ok("0010: cena ponad cennik o > 3% z powodem przyjęta", !(await throws(() => waz(U.a, W1.id, "kolor", 30, { towar_id: mos, cena: 18.6, powod_ceny: "stały klient, czysty materiał" }))));
ok("0010: cena w limicie 3% bez powodu przyjęta", !(await throws(() => waz(U.a, W1.id, "kolor", 20, { towar_id: mos, cena: 18.5 }))));
await waz(U.a, W1.id, "tara", 1840);
{ await as(U.a); const z = await q1(`select id from public.wazenia where wizyta_id=$1 and rodzaj='tara'`, [W1.id]);
  const n = (await db.query(`update public.wazenia set masa=1500 where id=$1 returning id`, [z.id])).rows.length;
  ok("0010: pracownik NIE zmieni zapisanej wagi", n === 0 || !!(await throws(() => db.query(`update public.wazenia set masa=1500, korekta_powod='x' where id=$1`, [z.id]))));
  ok("0010: pracownik cofa swoje ważenie zaraz po zapisie", !(await throws(() => db.query(`delete from public.wazenia where id=$1`, [z.id])))); }
await waz(U.a, W1.id, "tara", 1840);
{ await as(U.o, null); await db.exec(`set session_replication_role = replica`); await db.query(`update public.wazenia set created_at = now() - interval '2 minutes' where wizyta_id=$1 and rodzaj='tara'`, [W1.id]); await db.exec(`set session_replication_role = origin`);
  await as(U.a); const z = await q1(`select id from public.wazenia where wizyta_id=$1 and rodzaj='tara'`, [W1.id]);
  ok("0010: po czasie „Cofnij” niemożliwe — tylko korekta u kierownika", !!(await throws(() => db.query(`delete from public.wazenia where id=$1`, [z.id]))) || (await db.query(`select 1 from public.wazenia where id=$1`, [z.id])).rows.length === 1);
  await as(opr); ok("0010: korekta kierownika bez powodu odrzucona", !!(await throws(() => db.query(`update public.wazenia set masa=1850 where id=$1`, [z.id]))));
  const r = await q1(`update public.wazenia set masa=1850, korekta_powod='źle odczytana tara' where id=$1 returning korygowal`, [z.id]);
  ok("0010: korekta kierownika z powodem — zapisany kto korygował", r && r.korygowal === opr);
  await as(U.o, null); const dz = await q1(`select count(*)::int n from public.dziennik where tabela='wazenia' and rekord_id=$1 and akcja='UPDATE'`, [z.id]);
  ok("0010: korekta w dzienniku zmian", dz.n === 1); }
ok("0010: pracownik nie ustawi „wypłacona” bez wypłaty", !!(await throws(async () => { await as(U.a); await db.query(`update public.wizyty set status='wyplacona' where id=$1`, [W1.id]); })));
{ await as(U.a); await db.query(`update public.wizyty set status='do_wyplaty' where id=$1`, [W1.id]); }
const wyplac = async (u, w) => { await as(u); return q1(`insert into public.transakcje(firma_id,rodzaj,utworzyl,wizyta_id) values ($1,'FPO',$2,$3) returning id, nr`, [f, u, w]); };
const T1 = await wyplac(U.a, W1.id);
{ await as(U.a); const w = await q1(`select status, transakcja_id from public.wizyty where id=$1`, [W1.id]);
  ok("0010: wypłata (jedno FPO) zamyka kartę: status „wypłacona” + numer dokumentu", w.status === "wyplacona" && w.transakcja_id === T1.id, JSON.stringify(w)); }
ok("0010: DRUGA wypłata tej samej karty odrzucona", !!(await throws(() => wyplac(U.o, W1.id))));
ok("0010: ważenie do wypłaconej karty odrzucone", !!(await throws(() => waz(U.a, W1.id, "kolor", 10, { towar_id: mos, cena: 18 }))));
const W4 = await otworz(U.a, "stal", "GD 99");
ok("0010: po wypłacie numer 1 wraca do puli", W4.numer === 1, W4.numer);
ok("0010: obca firma nie doda ważenia do mojej karty", !!(await throws(async () => { await as(U.o2); await db.query(`insert into public.wazenia(firma_id,wizyta_id,rodzaj,masa,zdjecie) values ($1,$2,'tara',100,$3)`, [f2, W4.id, foto]); })));
{ await as(U.o2); ok("0010: obca firma nie widzi moich kart (RLS)", (await db.query(`select id from public.wizyty`)).rows.length === 0); }
{ await as(U.k); ok("0010: kierowca nie widzi placu", (await db.query(`select id from public.wizyty`)).rows.length === 0); }
{ await as(U.o); const p2w = await q1(`insert into public.wizyty(firma_id,typ,punkt_id,app_id) values ($1,'kolor',$2,'wk') returning id, numer`, [f, p2]);
  ok("0010: numeracja kart osobna w każdym punkcie (Kartuzy od 1)", p2w.numer === 1);
  await as(U.a); ok("0010: pracownik Kościerzyny nie widzi kart z Kartuz", (await db.query(`select id from public.wizyty where id=$1`, [p2w.id])).rows.length === 0); }
await as(U.o); await db.query(`update public.firmy set plac_ustawienia='{"zdjecia":"nigdy","kabina":false}' where id=$1`, [f]);
ok("0010: właściciel wyłącza zdjęcia → ważenie bez zdjęcia przyjęte", !(await throws(() => waz(U.a, W4.id, "brutto", 2000, { towar_id: stal, cena: 1, zdjecie: null }))));
await as(U.o, null);

console.log(`\n${passed} ✓  ${failed} ✗`);
process.exit(failed ? 1 : 0);
