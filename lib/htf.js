import { ema, lastValid } from "./indicators";

/** Higher-timeframe correspondence, exactly as specified. */
export const HTF_MAP = {
  "1min": "15min",
  "5min": "1h",
  "15min": "1h",
  "30min": "1h",
  "1h": "1h",
};

/** HTF trend via EMA50 vs EMA200 — BUY if EMA50 > EMA200, SELL otherwise. */
export function computeHtfDirection(htfCandles) {
  if (!htfCandles || htfCandles.length < 60) return null;
  const closes = htfCandles.map((c) => c.close);
  const e50 = lastValid(ema(closes, 50));
  const e200 = lastValid(ema(closes, Math.min(200, closes.length - 1)));
  if (e50 == null || e200 == null) return null;
  return e50 > e200 ? "BUY" : "SELL";
}
