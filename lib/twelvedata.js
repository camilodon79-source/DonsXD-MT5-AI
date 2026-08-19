/**
 * Thin wrapper around the Twelve Data REST API.
 * This file runs SERVER-SIDE ONLY (called from pages/api/*).
 * The API key is read from process.env.TWELVE_DATA_API_KEY and is
 * never sent to the browser.
 */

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

  // Twelve Data returns { status: "error", code, message } on failure.
  if (json && (json.status === "error" || (json.code && json.code >= 400))) {
    throw new Error(json.message || `Twelve Data error (${json.code || res.status})`);
  }
  if (!res.ok) {
    throw new Error(`Twelve Data request failed (${res.status})`);
  }
  return json;
}

/**
 * Returns the list of forex pairs Twelve Data actually supports.
 * Defensive against both possible response shapes: a raw array, or
 * an object with a `data` field containing the array.
 */
export async function fetchForexPairs() {
  const json = await requestJson("/forex_pairs");
  const list = Array.isArray(json) ? json : json.data || json.result || [];
  return list
    .filter((p) => p && p.symbol)
    .map((p) => ({
      symbol: p.symbol,
      base: p.currency_base,
      quote: p.currency_quote,
      group: p.currency_group,
    }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
}

/**
 * Fetches OHLC candles for a symbol/interval and returns them in
 * chronological (oldest -> newest) order, which is what every
 * indicator function in lib/indicators.js expects.
 */
export async function fetchTimeSeries(symbol, interval, outputsize = 200) {
  const json = await requestJson("/time_series", { symbol, interval, outputsize });
  const values = json.values || [];
  const candles = values.map((v) => ({
    time: new Date(v.datetime.replace(" ", "T")).getTime(),
    open: parseFloat(v.open),
    high: parseFloat(v.high),
    low: parseFloat(v.low),
    close: parseFloat(v.close),
  }));
  candles.sort((a, b) => a.time - b.time); // Twelve Data returns newest-first by default
  return candles;
}

/** Lightweight real-time price lookup, used by the result-verification step. */
export async function fetchLatestPrice(symbol) {
  const json = await requestJson("/price", { symbol });
  const price = parseFloat(json.price);
  if (Number.isNaN(price)) throw new Error("Could not read a valid price from Twelve Data.");
  return price;
}
