// SkupOS v2 — realistyczne dane pokazowe: Złom-Met Kościerzyna
// Deterministyczne (stałe ziarno), żeby zrzuty i testy wyglądały zawsze tak samo.

export const COMPANY = { name: "Złom-Met Kościerzyna", city: "Kościerzyna", bdo: "000123456" };

export const METALS = {
  cu: { id: "cu", label: "Miedź", color: "#B87333" },
  brass: { id: "brass", label: "Mosiądz", color: "#C9A227" },
  al: { id: "al", label: "Aluminium", color: "#A8B2BD" },
  fe: { id: "fe", label: "Stal", color: "#5B6770" },
  pb: { id: "pb", label: "Ołów", color: "#6E7B8B" },
  ss: { id: "ss", label: "Nierdzewka", color: "#D6DCE1" },
};

// Cennik skupu (zł/kg) — pracownik widzi TYLKO buy
export const MATERIALS = [
  { id: "cu1", metal: "cu", name: "Miedź błyszcząca", buy: 30.5 },
  { id: "cu2", metal: "cu", name: "Miedź mix", buy: 27.0 },
  { id: "cu3", metal: "cu", name: "Kabel miedziany", buy: 14.5 },
  { id: "br1", metal: "brass", name: "Mosiądz", buy: 18.0 },
  { id: "br2", metal: "brass", name: "Chłodnice Cu-Al", buy: 12.0 },
  { id: "al1", metal: "al", name: "Aluminium profil", buy: 7.0 },
  { id: "al2", metal: "al", name: "Aluminium puszka", buy: 4.2 },
  { id: "al3", metal: "al", name: "Felgi aluminiowe", buy: 7.6 },
  { id: "fe1", metal: "fe", name: "Stal ciężka", buy: 1.05 },
  { id: "fe2", metal: "fe", name: "Złom stalowy mix", buy: 0.85 },
  { id: "fe3", metal: "fe", name: "Blacha", buy: 0.7 },
  { id: "pb1", metal: "pb", name: "Ołów", buy: 5.4 },
  { id: "pb2", metal: "pb", name: "Akumulatory", buy: 2.6 },
  { id: "ss1", metal: "ss", name: "Nierdzewka 18/10", buy: 5.2 },
];

// Odbiorcy i ich ceny (zł/kg) — tylko właściciel. Zysk liczony per odbiorca.
export const BUYERS = [
  { id: "b1", name: "Stena Recycling Gdańsk", short: "Stena", prices: { cu1: 33.2, cu2: 29.6, cu3: 16.4, br1: 20.4, br2: 13.6, al1: 8.3, al2: 5.0, al3: 8.9, fe1: 1.28, fe2: 1.04, fe3: 0.86, pb1: 6.3, pb2: 3.05, ss1: 6.1 } },
  { id: "b2", name: "Huta Recykling Bydgoszcz", short: "Huta Bydgoszcz", prices: { cu1: 32.6, cu2: 29.9, cu3: 16.0, br1: 20.9, br2: 13.1, al1: 8.6, al2: 5.2, al3: 9.2, fe1: 1.34, fe2: 1.09, fe3: 0.9, pb1: 6.0, pb2: 2.9, ss1: 6.4 } },
  { id: "b3", name: "Scrap-Trans Słupsk", short: "Scrap-Trans", prices: { cu1: 33.6, cu2: 29.1, cu3: 16.9, br1: 20.1, br2: 13.9, al1: 8.1, al2: 4.9, al3: 8.7, fe1: 1.22, fe2: 1.0, fe3: 0.83, pb1: 6.5, pb2: 3.2, ss1: 6.0 } },
];

export const CLIENTS = [
  { id: "k1", name: "Jan Formela", kind: "osoba", plate: "GKS 4F21", visits: 41 },
  { id: "k2", name: "Kaszub-Bud Sp. z o.o.", kind: "firma", nip: "591-12-34-567", plate: "GKS 77KB", visits: 18 },
  { id: "k3", name: "Tomasz Labuda", kind: "osoba", plate: "GKS 2L09", visits: 26 },
  { id: "k4", name: "PHU Metal-Kreft", kind: "firma", nip: "591-98-76-543", plate: "GKS 51MK", visits: 33 },
  { id: "k5", name: "Marek Szulc", kind: "osoba", plate: "GKS 8S33", visits: 12 },
  { id: "k6", name: "Instal-Pomorze s.c.", kind: "firma", nip: "591-45-67-890", plate: "GKS 30IP", visits: 21 },
  { id: "k7", name: "Grzegorz Kreft", kind: "osoba", plate: "GKS 6K72", visits: 9 },
  { id: "k8", name: "Andrzej Brzeziński", kind: "osoba", plate: "GKS 1B58", visits: 15 },
  { id: "k9", name: "Elektro-Kaszuby Sp. j.", kind: "firma", nip: "591-23-45-678", plate: "GKS 90EK", visits: 7 },
  { id: "k10", name: "Piotr Stoltmann", kind: "osoba", plate: "GKS 3P14", visits: 19 },
];

export const TEAM = [
  { id: "u1", name: "Wojciech", role: "wlasciciel" },
  { id: "u2", name: "Karolina", role: "pracownik" },
  { id: "u3", name: "Bartek", role: "pracownik" },
];

// ── deterministyczny generator ──
let seed = 20261130;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const matById = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));
export const matOf = (id) => matById[id];

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const lineValue = (l) => r2(l.kg * l.price);
export const txTotal = (t) => r2(t.lines.reduce((a, l) => a + lineValue(l), 0));
export const txKg = (t) => t.lines.reduce((a, l) => a + l.kg, 0);

// najlepsza cena sprzedaży dla materiału + odbiorca
export const bestBuyer = (matId) => BUYERS.reduce((best, b) => (!best || b.prices[matId] > best.prices[matId] ? b : best), null);
// zysk z linii przy sprzedaży do konkretnego odbiorcy
export const lineProfit = (l, buyer) => r2(l.kg * ((buyer ? buyer.prices[l.mat] : bestBuyer(l.mat).prices[l.mat]) - l.price));

function makeTx() {
  const out = [];
  const now = new Date();
  for (let d = 13; d >= 0; d--) {
    const day = new Date(now); day.setDate(now.getDate() - d);
    const dow = day.getDay();
    if (dow === 0) continue; // niedziela zamknięte
    const n = dow === 6 ? 4 + Math.floor(rnd() * 3) : 7 + Math.floor(rnd() * 6);
    const maxHour = d === 0 ? Math.min(now.getHours() + now.getMinutes() / 60, 17) : 17;
    for (let i = 0; i < n; i++) {
      const h = 7 + rnd() * (Math.max(7.2, maxHour) - 7);
      if (d === 0 && h > maxHour) continue;
      const ts = new Date(day); ts.setHours(Math.floor(h), Math.floor((h % 1) * 60), 0, 0);
      const client = pick(CLIENTS);
      const nl = 1 + Math.floor(rnd() * (client.kind === "firma" ? 3 : 2));
      const lines = [];
      for (let j = 0; j < nl; j++) {
        const m = pick(MATERIALS);
        const heavy = m.metal === "fe";
        const kg = Math.round((heavy ? 120 + rnd() * 900 : 4 + rnd() * (m.metal === "al" ? 140 : 60)) * 10) / 10;
        lines.push({ mat: m.id, kg, price: m.buy });
      }
      out.push({ id: `T${day.getMonth() + 1}${String(day.getDate()).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`, ts: ts.getTime(), client: client.id, lines, pay: client.kind === "firma" ? "przelew" : rnd() > 0.15 ? "gotowka" : "blik", by: pick(["u2", "u3", "u1"]) });
    }
  }
  return out.sort((a, b) => b.ts - a.ts);
}
export const TX = makeTx();

// gotówka w kasie: stan poranny + wpłaty z banku − wypłaty gotówkowe dziś
export const CASH_START = 42000;

// Portal klienta (Jan Formela)
export const PORTAL_CLIENT = "k1";

// ── formatowanie po polsku ──
const nf0 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
export const zl = (n) => `${nf0.format(Math.round(n))} zł`;
export const zl2 = (n) => `${nf2.format(n)} zł`;
export const zlShort = (n) => (Math.abs(n) >= 1e6 ? `${nf1.format(n / 1e6)} mln zł` : Math.abs(n) >= 10000 ? `${nf1.format(n / 1000)} tys. zł` : zl(n));
const nfKg = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
export const kgShort = (n) => (n >= 1000 ? `${nf1.format(n / 1000)} t` : `${nfKg.format(Math.round(n * 10) / 10)} kg`);
export const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const timeHM = (ts) => new Date(ts).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
export const ago = (ts) => { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); if (m < 1) return "teraz"; if (m < 60) return `${m} min temu`; const h = Math.round(m / 60); if (h < 24) return `${h} h temu`; const d = Math.round(h / 24); return d === 1 ? "wczoraj" : `${d} dni temu`; };
export const pctChange = (a, b) => (b > 0 ? Math.round((a / b - 1) * 100) : null);
