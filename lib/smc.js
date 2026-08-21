/**
 * Smart Money Concepts (SMC).
 * All detectors take chronologically-ordered candles and return
 * "BUY" | "SELL" | null. Swing detection uses a lookback of 5 candles
 * on each side, as specified.
 */
import { findSwings } from "./priceAction";
import { ema } from "./indicators";

const SWING_LOOKBACK = 5;

/** Simple structure read from the last two swing highs/lows at the SMC lookback. */
function readTrend(candles) {
  const { highs, lows } = findSwings(candles, SWING_LOOKBACK);
  if (highs.length < 2 || lows.length < 2) return { trend: "range", highs, lows };
  const h = highs.slice(-2);
  const l = lows.slice(-2);
  if (h[1].price > h[0].price && l[1].price > l[0].price) return { trend: "uptrend", highs, lows };
  if (h[1].price < h[0].price && l[1].price < l[0].price) return { trend: "downtrend", highs, lows };
  return { trend: "range", highs, lows };
}

/**
 * Break of Structure — continuation signal: price breaks the most
 * recent swing high while already in an uptrend (bullish BOS), or the
 * most recent swing low while already in a downtrend (bearish BOS).
 */
export function detectBOS(candles) {
  const { trend, highs, lows } = readTrend(candles);
  const lastClose = candles[candles.length - 1].close;

  if (trend === "uptrend" && highs.length) {
    const lastSwingHigh = highs[highs.length - 1];
    if (lastClose > lastSwingHigh.price) return "BUY";
  }
  if (trend === "downtrend" && lows.length) {
    const lastSwingLow = lows[lows.length - 1];
    if (lastClose < lastSwingLow.price) return "SELL";
  }
  return null;
}

/**
 * Change of Character — a break AGAINST the local trend (EMA20 vs
 * EMA50, per spec). Bullish CHoCH (break up against a bearish local
 * trend) -> BUY. Bearish CHoCH (break down against a bullish local
 * trend) -> SELL.
 */
export function detectCHoCH(candles) {
  const closes = candles.map((c) => c.close);
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const last20 = e20[e20.length - 1];
  const last50 = e50[e50.length - 1];
  if (last20 == null || last50 == null) return null;

  const localTrend = last20 > last50 ? "BUY" : "SELL";
  const { highs, lows } = findSwings(candles, SWING_LOOKBACK);
  const lastClose = candles[candles.length - 1].close;

  if (localTrend === "SELL" && highs.length) {
    const lastSwingHigh = highs[highs.length - 1];
    if (lastClose > lastSwingHigh.price) return "BUY"; // bullish CHoCH against a bearish trend
  }
  if (localTrend === "BUY" && lows.length) {
    const lastSwingLow = lows[lows.length - 1];
    if (lastClose < lastSwingLow.price) return "SELL"; // bearish CHoCH against a bullish trend
  }
  return null;
}

/**
 * Order Blocks — last opposite-direction candle immediately before 3
 * impulsive candles in the new direction. If the current price sits
 * back inside that candle's range, it's treated as an active OB.
 */
export function detectOrderBlocks(candles, atrVal) {
  if (!atrVal) return null;
  const n = candles.length;
  const lastClose = candles[n - 1].close;
  const scanFrom = Math.max(1, n - 60); // only look at recent, still-relevant blocks

  let bullishOB = null;
  let bearishOB = null;

  for (let i = scanFrom; i < n - 3; i++) {
    const base = candles[i];
    const c1 = candles[i + 1],
      c2 = candles[i + 2],
      c3 = candles[i + 3];
    const isImpulsive = (c) => Math.abs(c.close - c.open) > atrVal * 0.5;
    const allBull = [c1, c2, c3].every((c) => c.close > c.open && isImpulsive(c));
    const allBear = [c1, c2, c3].every((c) => c.close < c.open && isImpulsive(c));

    if (base.close < base.open && allBull) {
      bullishOB = { low: base.low, high: base.high, index: i };
    }
    if (base.close > base.open && allBear) {
      bearishOB = { low: base.low, high: base.high, index: i };
    }
  }

  // Most recent block wins if price is currently back inside its zone.
  const candidates = [bullishOB && { ...bullishOB, dir: "BUY" }, bearishOB && { ...bearishOB, dir: "SELL" }].filter(
    Boolean
  );
  candidates.sort((a, b) => b.index - a.index);

  for (const ob of candidates) {
    if (lastClose >= ob.low && lastClose <= ob.high) return ob.dir;
  }
  return null;
}

/**
 * Liquidity Sweep — a swing low/high is pierced (stop-hunt) and price
 * closes back on the other side within the next couple of candles.
 */
export function detectLiquiditySweep(candles) {
  const { highs, lows } = findSwings(candles, SWING_LOOKBACK);
  const n = candles.length;
  const recent = candles.slice(Math.max(0, n - 3), n);

  if (lows.length) {
    const lastLow = lows[lows.length - 1];
    const swept = recent.some((c) => c.low < lastLow.price);
    const reclaimed = candles[n - 1].close > lastLow.price;
    if (swept && reclaimed) return "BUY";
  }
  if (highs.length) {
    const lastHigh = highs[highs.length - 1];
    const swept = recent.some((c) => c.high > lastHigh.price);
    const reclaimed = candles[n - 1].close < lastHigh.price;
    if (swept && reclaimed) return "SELL";
  }
  return null;
}
