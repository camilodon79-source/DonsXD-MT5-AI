/**
 * Candlestick / market-structure pattern detection.
 * All functions take chronologically-ordered candles: {time,open,high,low,close}.
 */

export function findSwings(candles, lookback = 2) {
  const highs = [];
  const lows = [];
  for (let i = lookback; i < candles.length - lookback; i++) {
    const windowSlice = candles.slice(i - lookback, i + lookback + 1);
    const h = candles[i].high;
    const l = candles[i].low;
    if (windowSlice.every((c) => c.high <= h)) highs.push({ index: i, price: h });
    if (windowSlice.every((c) => c.low >= l)) lows.push({ index: i, price: l });
  }
  return { highs, lows };
}

/** Returns 'uptrend' (HH+HL), 'downtrend' (LH+LL) or 'range'. */
export function detectStructure(candles) {
  const { highs, lows } = findSwings(candles, 2);
  if (highs.length < 2 || lows.length < 2) return "range";
  const lastHighs = highs.slice(-2);
  const lastLows = lows.slice(-2);
  const higherHigh = lastHighs[1].price > lastHighs[0].price;
  const higherLow = lastLows[1].price > lastLows[0].price;
  const lowerHigh = lastHighs[1].price < lastHighs[0].price;
  const lowerLow = lastLows[1].price < lastLows[0].price;
  if (higherHigh && higherLow) return "uptrend";
  if (lowerHigh && lowerLow) return "downtrend";
  return "range";
}

export function detectEngulfing(candles, i) {
  if (i < 1) return null;
  const prev = candles[i - 1],
    cur = candles[i];
  const prevBull = prev.close > prev.open;
  const curBull = cur.close > cur.open;
  const prevBody = Math.abs(prev.close - prev.open);
  const curBody = Math.abs(cur.close - cur.open);
  if (!prevBull && curBull && cur.close >= prev.open && cur.open <= prev.close && curBody > prevBody)
    return "bullish";
  if (prevBull && !curBull && cur.open >= prev.close && cur.close <= prev.open && curBody > prevBody)
    return "bearish";
  return null;
}

export function detectPinBar(candles, i) {
  const c = candles[i];
  const body = Math.abs(c.close - c.open);
  const range = c.high - c.low;
  if (range === 0) return null;
  const upperWick = c.high - Math.max(c.close, c.open);
  const lowerWick = Math.min(c.close, c.open) - c.low;
  if (body / range < 0.35) {
    if (lowerWick > body * 2 && lowerWick > upperWick * 2) return "bullish";
    if (upperWick > body * 2 && upperWick > lowerWick * 2) return "bearish";
  }
  return null;
}

export function detectImpulse(candles, i, atrVal) {
  if (!atrVal) return null;
  const c = candles[i];
  const body = Math.abs(c.close - c.open);
  if (body > atrVal * 1.4) return c.close > c.open ? "bullish" : "bearish";
  return null;
}
