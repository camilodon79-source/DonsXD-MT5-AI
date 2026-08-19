import { fetchTimeSeries } from "../../lib/twelvedata";
import { analyzeMarket } from "../../lib/engine";

// If the selected timeframe has a natural higher timeframe, fetch it too
// for a multi-timeframe confirmation bonus in the engine.
const HIGHER_TF = {
  "1min": "15min",
  "5min": "1h",
  "15min": "4h",
  "30min": "4h",
  "1h": "1day",
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { symbol, interval } = req.body || {};
  if (!symbol || !interval) return res.status(400).json({ error: "symbol and interval are required" });

  try {
    const candles = await fetchTimeSeries(symbol, interval, 220);

    let higherTfCandles = null;
    const higherInterval = HIGHER_TF[interval];
    if (higherInterval) {
      try {
        higherTfCandles = await fetchTimeSeries(symbol, higherInterval, 120);
      } catch (e) {
        // Optional confirmation signal only — never fail the whole analysis for this.
        console.warn("higher timeframe fetch failed:", e.message);
      }
    }

    const result = analyzeMarket(candles, { higherTfCandles });

    return res.status(200).json({
      market: symbol,
      timeframe: interval,
      signal: result.signal,
      score: result.score,
      entryPrice: result.entryPrice,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("analyze error:", err);
    return res.status(500).json({ error: err.message || "Analysis failed." });
  }
}
