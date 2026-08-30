/**
 * Client HTTP vers le petit serveur Python (exness-bridge/) qui tourne
 * sur le VPS Windows et lit les bougies directement depuis Exness/MT5.
 *
 * Convertit sa réponse dans le même format que fetchTimeSeries() de
 * lib/twelvedata.js (tableau chronologique de {time, open, high, low,
 * close, volume}), pour que lib/marketData.js puisse basculer entre
 * les deux sources sans que le reste du moteur (engine.js, smc.js,
 * zones.js, htf.js) ait besoin de le savoir.
 */

// MT5/Exness utilise des symboles sans slash ("EURUSD"), parfois avec un
// petit suffixe selon le type de compte ("EURUSDm", "EURUSD.a"...).
// Ajuste EXNESS_SYMBOL_OVERRIDES ci-dessous si tes symboles Exness ont un
// suffixe particulier — sinon on retire juste le "/".
const EXNESS_SYMBOL_OVERRIDES = {
  // "XAU/USD": "XAUUSDm",
};

function toExnessSymbol(canonicalSymbol) {
  return EXNESS_SYMBOL_OVERRIDES[canonicalSymbol] || canonicalSymbol.replace("/", "");
}

export async function fetchExnessCandles(symbol, interval, outputsize = 250) {
  const baseUrl = process.env.EXNESS_BRIDGE_URL;
  const apiKey = process.env.EXNESS_BRIDGE_API_KEY;
  if (!baseUrl || !apiKey) {
    throw new Error("Exness bridge not configured (EXNESS_BRIDGE_URL / EXNESS_BRIDGE_API_KEY missing)");
  }

  const exnessSymbol = toExnessSymbol(symbol);
  // Nos timeframes internes ("1min", "15min", "1h"...) -> format attendu
  // par exness_service.py ("M1", "M15", "H1"...).
  const TF_MAP = { "1min": "M1", "5min": "M5", "15min": "M15", "30min": "M30", "1h": "H1" };
  const exnessTf = TF_MAP[interval];
  if (!exnessTf) throw new Error(`Unsupported timeframe for Exness bridge: ${interval}`);

  const url = new URL("/api/candles", baseUrl);
  url.searchParams.set("symbol", exnessSymbol);
  url.searchParams.set("timeframe", exnessTf);
  url.searchParams.set("count", outputsize);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url.toString(), {
      headers: { "X-Api-Key": apiKey },
      signal: controller.signal,
    });
    const json = await res.json();

    if (!res.ok || json.status !== "success") {
      throw new Error(json.message || `Exness bridge HTTP ${res.status}`);
    }

    const candles = json.data.map((c) => ({
      time: new Date(c.time).getTime(),
      open: parseFloat(c.open),
      high: parseFloat(c.high),
      low: parseFloat(c.low),
      close: parseFloat(c.close),
      volume: c.volume != null ? parseFloat(c.volume) : null,
    }));
    candles.sort((a, b) => a.time - b.time);

    // MT5 can silently return fewer bars than requested when the terminal
    // hasn't cached enough history for a symbol/timeframe yet (see
    // exness-bridge/README.md). Too few bars makes EMA200/BOS/Order Block
    // unreliable, so treat this as a failure -> marketData.js falls back
    // to Twelve Data automatically instead of scoring on thin data.
    const MIN_RELIABLE_CANDLES = 210;
    if (candles.length < MIN_RELIABLE_CANDLES) {
      throw new Error(
        `Exness returned only ${candles.length} candles (need >= ${MIN_RELIABLE_CANDLES}) — likely missing history in the MT5 terminal for ${symbol}`
      );
    }

    return candles;
  } finally {
    clearTimeout(timeout);
  }
}
