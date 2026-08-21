/**
 * Zones & levels: Fair Value Gaps, Supply/Demand, Pivot Points, VWAP,
 * Volume Profile. All take chronologically-ordered candles.
 */
import { trueRange } from "./indicators";

/**
 * Fair Value Gap — 3-candle imbalance. A bullish FVG is a gap between
 * candle[i-2].high and candle[i].low; bearish is the mirror. Only the
 * most recent gap that the current price is still trading inside/near
 * is considered "active".
 */
export function detectFVG(candles) {
  const n = candles.length;
  const lastClose = candles[n - 1].close;
  const scanFrom = Math.max(2, n - 40);

  let lastBullish = null;
  let lastBearish = null;

  for (let i = scanFrom; i < n; i++) {
    const a = candles[i - 2];
    const c = candles[i];
    if (a.high < c.low) lastBullish = { low: a.high, high: c.low, index: i };
    if (a.low > c.high) lastBearish = { low: c.high, high: a.low, index: i };
  }

  const candidates = [lastBullish && { ...lastBullish, dir: "BUY" }, lastBearish && { ...lastBearish, dir: "SELL" }]
    .filter(Boolean)
    .sort((a, b) => b.index - a.index);

  for (const gap of candidates) {
    if (lastClose >= gap.low && lastClose <= gap.high) return gap.dir;
  }
  return null;
}

/**
 * Supply & Demand — a consolidation base followed by an impulsive move
 * (>= impulseThreshold, default 0.3%) marks the base as a demand zone
 * (impulse up) or supply zone (impulse down). Signal fires when price
 * returns into the most recent still-relevant zone.
 */
export function detectSupplyDemand(candles, lookback = 50, impulseThreshold = 0.003) {
  const n = candles.length;
  const start = Math.max(1, n - lookback);
  const lastClose = candles[n - 1].close;

  let demandZone = null;
  let supplyZone = null;

  for (let i = start; i < n - 1; i++) {
    const base = candles[i];
    const next = candles[i + 1];
    const move = (next.close - base.close) / base.close;
    if (move >= impulseThreshold) {
      demandZone = { low: Math.min(base.low, base.open), high: Math.max(base.high, base.close), index: i };
    } else if (move <= -impulseThreshold) {
      supplyZone = { low: Math.min(base.low, base.close), high: Math.max(base.high, base.open), index: i };
    }
  }

  const candidates = [demandZone && { ...demandZone, dir: "BUY" }, supplyZone && { ...supplyZone, dir: "SELL" }]
    .filter(Boolean)
    .sort((a, b) => b.index - a.index);

  for (const zone of candidates) {
    if (lastClose >= zone.low && lastClose <= zone.high) return zone.dir;
  }
  return null;
}

/**
 * Classic floor pivot points (PP, R1-R3, S1-S3), computed from the
 * last fully-closed candle preceding the current one as the reference
 * period (this app fetches a single intraday series rather than a
 * separate prior-session dataset, so the immediately preceding candle
 * stands in for "previous period").
 */
export function calculatePivotPoints(candles) {
  const n = candles.length;
  if (n < 2) return null;
  const ref = candles[n - 2];
  const { high: H, low: L, close: C } = ref;
  const PP = (H + L + C) / 3;
  const R1 = 2 * PP - L;
  const S1 = 2 * PP - H;
  const R2 = PP + (H - L);
  const S2 = PP - (H - L);
  const R3 = H + 2 * (PP - L);
  const S3 = L - 2 * (H - PP);
  return { PP, R1, R2, R3, S1, S2, S3 };
}

export function pivotSignal(candles, nearPct = 0.001) {
  const pivots = calculatePivotPoints(candles);
  if (!pivots) return null;
  const price = candles[candles.length - 1].close;
  const { PP, R1, R2, R3, S1, S2, S3 } = pivots;

  const supports = [S1, S2, S3];
  const resistances = [R1, R2, R3];
  const nearSupport = supports.some((s) => Math.abs(price - s) / price <= nearPct);
  const nearResistance = resistances.some((r) => Math.abs(price - r) / price <= nearPct);

  if (nearSupport) return "BUY";
  if (nearResistance) return "SELL";
  return price > PP ? "BUY" : "SELL";
}

/**
 * VWAP. Uses real volume (cumulative over the fetched window) when
 * Twelve Data provides it. When it doesn't (the common case for spot
 * forex), falls back to a true-range-weighted average of the typical
 * price as a volume proxy — candles with more range stand in for
 * candles with more activity. If your original bot's exact proxy
 * formula differs, swap the weighting below to match it.
 */
export function calculateVWAP(candles) {
  const hasVolume = candles.some((c) => c.volume != null && c.volume > 0);
  const typicalPrices = candles.map((c) => (c.high + c.low + c.close) / 3);

  if (hasVolume) {
    let cumPV = 0,
      cumV = 0;
    for (let i = 0; i < candles.length; i++) {
      const vol = candles[i].volume || 0;
      cumPV += typicalPrices[i] * vol;
      cumV += vol;
    }
    return { vwap: cumV > 0 ? cumPV / cumV : null, source: "volume" };
  }

  const tr = trueRange(candles);
  let cumPT = 0,
    cumT = 0;
  for (let i = 0; i < candles.length; i++) {
    const weight = tr[i] || 0;
    cumPT += typicalPrices[i] * weight;
    cumT += weight;
  }
  return { vwap: cumT > 0 ? cumPT / cumT : null, source: "atr_proxy" };
}

export function vwapSignal(candles) {
  const { vwap } = calculateVWAP(candles);
  if (vwap == null) return null;
  const price = candles[candles.length - 1].close;
  return price > vwap ? "BUY" : "SELL";
}

/**
 * Volume Profile POC (point of control) — only meaningful with real
 * volume data. Bins the traded range and finds the price bin with the
 * most cumulative volume.
 */
export function calculateVolumeProfile(candles, bins = 24) {
  const hasVolume = candles.some((c) => c.volume != null && c.volume > 0);
  if (!hasVolume) return null;

  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const max = Math.max(...highs);
  const min = Math.min(...lows);
  if (max === min) return null;

  const binSize = (max - min) / bins;
  const volumeByBin = new Array(bins).fill(0);

  for (const c of candles) {
    const typical = (c.high + c.low + c.close) / 3;
    let bin = Math.floor((typical - min) / binSize);
    if (bin < 0) bin = 0;
    if (bin >= bins) bin = bins - 1;
    volumeByBin[bin] += c.volume || 0;
  }

  let maxBin = 0;
  for (let i = 1; i < bins; i++) if (volumeByBin[i] > volumeByBin[maxBin]) maxBin = i;
  const poc = min + binSize * (maxBin + 0.5);
  return { poc };
}

export function volumeProfileSignal(candles) {
  const profile = calculateVolumeProfile(candles);
  if (!profile) return null;
  const price = candles[candles.length - 1].close;
  return price > profile.poc ? "BUY" : "SELL";
}
