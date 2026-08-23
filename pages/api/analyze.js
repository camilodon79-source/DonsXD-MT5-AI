import { fetchCandles } from "../../lib/marketData";
import { analyzeMarket } from "../../lib/engine";
import { HTF_MAP, computeHtfDirection } from "../../lib/htf";
import { callGeminiValidation } from "../../lib/gemini";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { symbol, interval } = req.body || {};
  if (!symbol || !interval) return res.status(400).json({ error: "symbol and interval are required" });

  try {
    // 1-2-3-4-5-6-7: candles -> indicators -> SMC -> zones -> scoring -> ADX filter -> min score
    const { candles, source } = await fetchCandles(symbol, interval, 250);
    const technical = analyzeMarket(candles);

    let signal = technical.preFilterSignal; // "BUY" | "SELL" | "NO_TRADE"
    let reason = technical.reason;
    let htfDirection = null;
    let gemini = { decision: null, reason: "Not evaluated" };

    // 8: multi-timeframe filter (only relevant if a technical candidate survived the filters above)
    if (signal === "BUY" || signal === "SELL") {
      const higherInterval = HTF_MAP[interval];
      if (higherInterval) {
        try {
          // H1 -> H1: no need to re-fetch identical data.
          const htfCandles =
            higherInterval === interval ? candles : (await fetchCandles(symbol, higherInterval, 250)).candles;
          htfDirection = computeHtfDirection(htfCandles);
        } catch (e) {
          console.warn("HTF fetch failed, skipping HTF filter for this analysis:", e.message);
        }
      }
      if (htfDirection && htfDirection !== signal) {
        signal = "NO_TRADE";
        reason = "Contradiction avec la tendance HTF";
      }
    }

    // 9: Gemini validation layer (spec section 11) — only called if a candidate is still alive.
    if (signal === "BUY" || signal === "SELL") {
      gemini = await callGeminiValidation({
        market: symbol,
        timeframe: interval,
        price: technical.entryPrice,
        scoreBuy: technical.scoreBuy,
        scoreSell: technical.scoreSell,
        candidateDirection: signal,
        adx: technical.adx,
        htfDirection,
        confirmations: technical.confirmations,
      });

      if (gemini.decision == null) {
        // Gemini unavailable/erroring: keep the technical result, per spec.
      } else if (gemini.decision === signal) {
        // Gemini agrees — keep it.
      } else {
        // Gemini disagreed (opposite direction) or said NO_TRADE — block the trade.
        signal = "NO_TRADE";
        reason = gemini.decision === "NO_TRADE" ? "Gemini: NO_TRADE" : "Gemini en désaccord avec le moteur technique";
      }
    }

    const displaySignal = signal === "NO_TRADE" ? "NO TRADE" : signal; // spec section 14: BUY / SELL / NO TRADE only

    return res.status(200).json({
      market: symbol,
      timeframe: interval,
      signal: displaySignal,
      reason: displaySignal === "NO TRADE" ? reason : null,
      entryPrice: technical.entryPrice,
      dataSource: source, // "exness" | "twelvedata"
      scoreBuy: technical.scoreBuy,
      scoreSell: technical.scoreSell,
      maxScore: Math.max(technical.scoreBuy, technical.scoreSell),
      confirmationsCount: technical.confirmations.length,
      confirmations: technical.confirmations,
      adx: technical.adx,
      htfDirection,
      gemini: { decision: gemini.decision, reason: gemini.reason },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("analyze error:", err);
    return res.status(500).json({ error: err.message || "Analysis failed." });
  }
}
