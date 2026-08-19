import { MT5_COMMON_SYMBOLS } from "./mt5Symbols";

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

                                                        export async function fetchForexPairs() {
                                                          const json = await requestJson("/forex_pairs");
                                                            const list = Array.isArray(json) ? json : json.data || json.result || [];

                                                              const bySymbol = new Map();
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

                                                                                                                          const filtered = MT5_COMMON_SYMBOLS
                                                                                                                              .map((symbol) => bySymbol.get(symbol))
                                                                                                                                  .filter(Boolean);

                                                                                                                                    return filtered.length ? filtered : Array.from(bySymbol.values()).sort((a, b) => a.symbol.localeCompare(b.symbol));
                                                                                                                                    }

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
                                                                                                                                                                  candles.sort((a, b) => a.time - b.time);
                                                                                                                                                                    return candles;
                                                                                                                                                                    }

                                                                                                                                                                    export async function fetchLatestPrice(symbol) {
                                                                                                                                                                      const json = await requestJson("/price", { symbol });
                                                                                                                                                                        const price = parseFloat(json.price);
                                                                                                                                                                          if (Number.isNaN(price)) throw new Error("Could not read a valid price from Twelve Data.");
                                                                                                                                                                            return price;
                                                                                                                                                                            }