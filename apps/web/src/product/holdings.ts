// Holdings layer: lets a user bring their real portfolio (broker CSV or a quick
// paste) so the briefing can rank news by how much of THEIR money it touches.
// Everything stays in the browser; nothing about holdings is sent to the server.

export interface Holding {
  symbol: string;
  qty: number;
  avgPrice: number;
}

const KEY = "finn-holdings-v1";
const DEMO_KEY = "finn-demo-mode";
const ONBOARD_KEY = "finn-onboarded-v1";

const safeGet = (k: string) => {
  try { return localStorage.getItem(k); } catch { return null; }
};
const safeSet = (k: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ }
};

export const SAMPLE_HOLDINGS: Holding[] = [
  { symbol: "RELIANCE", qty: 35, avgPrice: 2700 },
  { symbol: "INFY", qty: 40, avgPrice: 1650 },
  { symbol: "HDFCBANK", qty: 40, avgPrice: 1600 },
  { symbol: "ITC", qty: 150, avgPrice: 440 },
  { symbol: "HCLTECH", qty: 30, avgPrice: 1500 },
  { symbol: "TCS", qty: 12, avgPrice: 3900 },
  { symbol: "ICICIBANK", qty: 35, avgPrice: 1100 },
  { symbol: "MARUTI", qty: 3, avgPrice: 11000 },
];

export function loadHoldings(): Holding[] {
  const raw = safeGet(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHoldings(h: Holding[]) {
  safeSet(KEY, JSON.stringify(h));
  window.dispatchEvent(new Event("finn-holdings-changed"));
}

export const isDemoMode = () => safeGet(DEMO_KEY) === "1" || new URLSearchParams(window.location.search).has("demo");
export const setDemoMode = (on: boolean) => {
  safeSet(DEMO_KEY, on ? "1" : null);
  window.dispatchEvent(new Event("finn-holdings-changed"));
};
export const isOnboarded = () => safeGet(ONBOARD_KEY) === "1";
export const setOnboarded = (on: boolean) => safeSet(ONBOARD_KEY, on ? "1" : null);

const clean = (s: string) => s.trim().replace(/^"|"$/g, "").replace(/\.(NS|BO)$/i, "").replace(/-EQ$/i, "").toUpperCase();
const num = (s: string | undefined) => {
  if (!s) return NaN;
  return Number(s.replace(/[₹,\s"]/g, ""));
};

/**
 * Accepts:
 *  - Zerodha Console holdings CSV (Instrument, Qty., Avg. cost, ...)
 *  - Groww / generic CSV with Symbol|Stock|Instrument + Quantity|Qty + Avg|Average columns
 *  - A quick paste, one per line: "INFY 40 1650" or "INFY, 40" or just "INFY"
 */
export function parseHoldings(text: string): Holding[] {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const split = (l: string) => l.includes(",") ? l.split(",") : l.includes("\t") ? l.split("\t") : l.split(/\s+/);

  const header = split(lines[0]).map(h => h.trim().replace(/"/g, "").toLowerCase());
  const symIdx = header.findIndex(h => /^(instrument|symbol|stock|stock name|tradingsymbol|scrip)/.test(h));
  const out: Holding[] = [];

  if (symIdx >= 0) {
    const qtyIdx = header.findIndex(h => /^(qty|quantity)/.test(h));
    const avgIdx = header.findIndex(h => /(avg|average)/.test(h));
    for (const line of lines.slice(1)) {
      const cells = split(line);
      const symbol = clean(cells[symIdx] || "");
      if (!symbol || !/^[A-Z0-9&-]{2,20}$/.test(symbol)) continue;
      out.push({ symbol, qty: num(cells[qtyIdx]) || 0, avgPrice: num(cells[avgIdx]) || 0 });
    }
  } else {
    for (const line of lines) {
      const cells = split(line).filter(Boolean);
      const symbol = clean(cells[0] || "");
      if (!symbol || !/^[A-Z0-9&-]{2,20}$/.test(symbol)) continue;
      out.push({ symbol, qty: num(cells[1]) || 0, avgPrice: num(cells[2]) || 0 });
    }
  }

  // merge duplicates
  const merged = new Map<string, Holding>();
  for (const h of out) {
    const prev = merged.get(h.symbol);
    if (!prev) merged.set(h.symbol, { ...h });
    else {
      const qty = prev.qty + h.qty;
      const avgPrice = qty ? (prev.qty * prev.avgPrice + h.qty * h.avgPrice) / qty : 0;
      merged.set(h.symbol, { symbol: h.symbol, qty, avgPrice });
    }
  }
  return [...merged.values()];
}

export const holdingValue = (h: Holding) => h.qty * h.avgPrice;

/** Share of portfolio (0-1) by invested value. Equal weight if values unknown. */
export function weights(holdings: Holding[]): Record<string, number> {
  const total = holdings.reduce((s, h) => s + holdingValue(h), 0);
  const w: Record<string, number> = {};
  for (const h of holdings) w[h.symbol] = total > 0 ? holdingValue(h) / total : 1 / holdings.length;
  return w;
}

export const formatINR = (n: number) => {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
};
