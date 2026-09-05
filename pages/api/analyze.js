import { fetchCandles } from "../../lib/marketData";
import { analyzeMarket } from "../../lib/engine";
import { HTF_MAP } from "../../lib/htf";
import { callGeminiValidation } from "../../lib/gemini";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { symbol, interval } = req.body || {};
  if (!symbol || !interval) return res.status(400).json({ error: "symbol and interval are required" });

  try {
    // V5 needs the higher-timeframe candles DURING scoring itself (criterion 7
    // is part of the base 100-point score, not a filter applied after), so
    // both series are fetched up front.
    const { candles, source } = await fetchCandles(symbol, interval, 250);

    let htfCandles = null;
    const higherInterval = HTF_MAP[interval];
    if (higherInterval) {
      try {
        htfCandles = higherInterval === interval ? candles : (await fetchCandles(symbol, higherInterval, 250)).candles;
      } catch (e) {
        console.warn("HTF fetch failed, multi-timeframe criterion will score 0 for this analysis:", e.message);
      }
    }

    const technical = analyzeMarket(candles, htfCandles);

    let signal = technical.direction ? technical.direction : "NO_TRADE"; // "BUY" | "SELL" | "NO_TRADE"
    let reason = technical.reason;
    let gemini = { decision: null, reason: "Not evaluated" };

    // Validation Gemini -- inchangee dans son role : appelee seulement si le
    // moteur technique (V5) a produit un signal, jamais un remplacement.
    if (signal === "BUY" || signal === "SELL") {
      gemini = await callGeminiValidation({
        market: symbol,
        timeframe: interval,
        price: technical.entryPrice,
        candidateDirection: signal,
        tier: technical.tier,
        score: technical.score,
        okCount: technical.okCount,
        breakdown: technical.breakdown,
      });

      if (gemini.decision == null) {
        // Gemini indisponible/erreur : on garde le signal technique tel quel.
      } else if (gemini.decision === signal) {
        // Gemini d'accord -- on garde.
      } else {
        signal = "NO_TRADE";
        reason = gemini.decision === "NO_TRADE" ? "Gemini: NO_TRADE" : "Gemini en desaccord avec le moteur technique";
      }
    }

    const displaySignal = signal === "NO_TRADE" ? "NO TRADE" : signal;

    return res.status(200).json({
      market: symbol,
      timeframe: interval,
      signal: displaySignal,
      reason: displaySignal === "NO TRADE" ? reason : null,
      entryPrice: technical.entryPrice,
      dataSource: source, // "exness" | "twelvedata"
      tier: technical.tier, // "fort" | "moyen" | "aucun"
      score: technical.score, // sur 100
      okCount: technical.okCount, // criteres confirmes / 7
      breakdown: technical.breakdown,
      indicators: technical.indicators,
      gemini: { decision: gemini.decision, reason: gemini.reason },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("analyze error:", err);
    return res.status(500).json({ error: err.message || "Analysis failed." });
  }
}
