/**
 * Ported directly from the DONSXD TRADE V5 project (indicators.js) --
 * clustered support/resistance, breakout/false-breakout detection,
 * volume analysis, and Fibonacci retracements. Kept as close as
 * possible to the original implementation.
 */

/** Swing-high/low clustering into support/resistance levels. */
export function supportResistance(candles, lookback = 60, swingWindow = 3) {
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const start = Math.max(0, highs.length - lookback);
  const resistances = [];
  const supports = [];

  for (let i = start + swingWindow; i < highs.length - swingWindow; i++) {
    let isHigh = true,
      isLow = true;
    for (let w = 1; w <= swingWindow; w++) {
      if (highs[i] < highs[i - w] || highs[i] < highs[i + w]) isHigh = false;
      if (lows[i] > lows[i - w] || lows[i] > lows[i + w]) isLow = false;
    }
    if (isHigh) resistances.push(highs[i]);
    if (isLow) supports.push(lows[i]);
  }

  const cluster = (arr) => {
    if (!arr.length) return [];
    arr = [...arr].sort((a, b) => a - b);
    const groups = [];
    let cur = [arr[0]];
    for (let i = 1; i < arr.length; i++) {
      if ((arr[i] - cur[cur.length - 1]) / arr[i] < 0.0015) {
        cur.push(arr[i]);
      } else {
        groups.push(cur);
        cur = [arr[i]];
      }
    }
    groups.push(cur);
    return groups.map((g) => g.reduce((a, b) => a + b, 0) / g.length).sort((a, b) => b - a);
  };

  return { resistances: cluster(resistances), supports: cluster(supports) };
}

/** Breakout / false-breakout against the nearest clustered level. */
export function breakout(candles, sr) {
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2];
  const nearestRes = sr.resistances.find((r) => r > prev.close) || null;
  const nearestSup = [...sr.supports].reverse().find((s) => s < prev.close) || null;

  let breakoutUp = false,
    breakoutDown = false,
    falseBreakout = false;

  if (nearestRes && prev.close < nearestRes && last.close > nearestRes) breakoutUp = true;
  if (nearestSup && prev.close > nearestSup && last.close < nearestSup) breakoutDown = true;
  // Faux breakout : la meche depasse le niveau mais la cloture revient a l'interieur.
  if (nearestRes && last.high > nearestRes && last.close < nearestRes) falseBreakout = true;
  if (nearestSup && last.low < nearestSup && last.close > nearestSup) falseBreakout = true;

  return { breakoutUp, breakoutDown, falseBreakout, nearestRes, nearestSup };
}

/** Ratio of the latest volume vs the recent average -- only meaningful when volume data exists. */
export function volumeAnalysis(candles, period = 20) {
  const volumes = candles.map((c) => c.volume).filter((v) => v !== undefined && v !== null);
  if (volumes.length < period + 1) return { available: false };
  const recent = volumes.slice(-period);
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
  const last = volumes[volumes.length - 1];
  return { available: true, avg, last, ratio: avg ? last / avg : 1, aboveAverage: avg ? last > avg * 1.2 : false };
}

/** Fibonacci retracement levels between a swing high and low -- informational only, not part of scoring. */
export function fibonacci(swingHigh, swingLow) {
  const diff = swingHigh - swingLow;
  return {
    "0%": swingHigh,
    "23.6%": swingHigh - diff * 0.236,
    "38.2%": swingHigh - diff * 0.382,
    "50%": swingHigh - diff * 0.5,
    "61.8%": swingHigh - diff * 0.618,
    "78.6%": swingHigh - diff * 0.786,
    "100%": swingLow,
  };
}

/** Classic floor pivot points from the previous candle. */
export function pivotPoints(prevHigh, prevLow, prevClose) {
  const p = (prevHigh + prevLow + prevClose) / 3;
  const r1 = 2 * p - prevLow;
  const s1 = 2 * p - prevHigh;
  const r2 = p + (prevHigh - prevLow);
  const s2 = p - (prevHigh - prevLow);
  const r3 = prevHigh + 2 * (p - prevLow);
  const s3 = prevLow - 2 * (prevHigh - p);
  return { p, r1, r2, r3, s1, s2, s3 };
}
