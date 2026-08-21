import { MT5_COMMON_SYMBOLS, MT5_SYMBOL_FALLBACK } from "./mt5Symbols";

const BASE_URL = "https://api.twelvedata.com";

function getApiKey() {
  const key = process.env.TWELVE_DATA_API_KEY;
  if (!key) {
    throw new Error(
      "TWELVE_DATA_API_KEY is not set. Add it to .env.local (dev) or your Vercel project's Environment Variables (production)."
    );
  }
  return key;
}

async function requestJson(path, params = {}) {
  const url = new URL(BASE_URL + path);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, v);
  });
  url.searchParams.set("apikey", getApiKey());

  const res = await fetch(url.toString());
  const json = await res.json();

  if (json && (json.status === "error" || (json.code && json.code >= 400))) {
    throw new Error(json.message || `Twelve Data error (${json.code || res.status})`);
  }
  if (!res.ok) {
    throw new Error(`Twelve Data request failed (${res.status})`);
  }
  return json;
}

/**
 * Returns the fixed 9-market list (see lib/mt5Symbols.js), enriched with
 * whatever metadata Twelve Data's /forex_pairs provides. Any symbol that
 * /forex_pairs doesn't return (this reliably includes the metals) falls
 * back to MT5_SYMBOL_FALLBACK so the selector always shows all 9 markets.
 */
export async function fetchForexPairs() {
  const bySymbol = new Map();
  try {
    const json = await requestJson("/forex_pairs");
    const list = Array.isArray(json) ? json : json.data || json.result || [];
    list
      .filter((p) => p && p.symbol)
      .forEach((p) => {
        bySymbol.set(p.symbol, {
          symbol: p.symbol,
          base: p.currency_base,
          quote: p.currency_quote,
          group: p.currency_group,
        });
      });
  } catch (e) {
    // If /forex_pairs itself fails, we still return the full fixed list
    // below via the fallback map — the app must not die because of this
    // metadata call.
    console.warn("fetchForexPairs: /forex_pairs lookup failed, using fallback list:", e.message);
  }

  return MT5_COMMON_SYMBOLS.map((symbol) => bySymbol.get(symbol) || MT5_SYMBOL_FALLBACK[symbol]).filter(Boolean);
}

/**
 * Fetches up to `outputsize` candles (default 250, per spec) and returns
 * them in chronological order (oldest -> newest), which every calculation
 * downstream assumes. Volume is included when Twelve Data provides it
 * (rare for spot forex, sometimes present for metals) — lib/zones.js uses
 * it when available and falls back to an ATR-based proxy otherwise.
 */
export async function fetchTimeSeries(symbol, interval, outputsize = 250) {
  const json = await requestJson("/time_series", { symbol, interval, outputsize });
  const values = json.values || [];
  const candles = values.map((v) => ({
    time: new Date(v.datetime.replace(" ", "T")).getTime(),
    open: parseFloat(v.open),
    high: parseFloat(v.high),
    low: parseFloat(v.low),
    close: parseFloat(v.close),
    volume: v.volume !== undefined && v.volume !== null ? parseFloat(v.volume) : null,
  }));
  candles.sort((a, b) => a.time - b.time);
  return candles;
}

export async function fetchLatestPrice(symbol) {
  const json = await requestJson("/price", { symbol });
  const price = parseFloat(json.price);
  if (Number.isNaN(price)) throw new Error("Could not read a valid price from Twelve Data.");
  return price;
}
