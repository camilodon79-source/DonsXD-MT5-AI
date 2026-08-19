/**
 * DONSXD MT5 AI — analysis engine.
 * ---------------------------------------------------------------
 * Combines trend, momentum, volatility, market structure, price
 * action and support/resistance into a single weighted score, so
 * the output is never based on a single indicator.
 *
 * This is a rules-based technical-analysis heuristic, not a
 * statistically validated predictive model: it will not be right
 * every time, and past behaviour of these indicators is no
 * guarantee of future results. Treat the score as "how much
 * classic technical confluence lines up right now", not as a
 * probability of profit.
 */
import { ema, rsi, macd, stochastic, atr, bollingerBands, adx, lastValid } from "./indicators";
import { detectEngulfing, detectPinBar, detectImpulse, detectStructure } from "./priceAction";
import { findLevels, nearestLevel } from "./levels";

const MIN_CANDLES = 60;
const MIN_SCORE = 45; // winning side must clear this to even be considered
const MIN_MARGIN = 12; // and beat the other side by at least this many points

export function analyzeMarket(candles, { higherTfCandles } = {}) {
  if (!candles || candles.length < MIN_CANDLES) {
    return {
      signal: "NO SIGNAL",
      score: 0,
      entryPrice: candles && candles.length ? candles[candles.length - 1].close : null,
      breakdown: { reason: "insufficient_data" },
    };
  }

  const closes = candles.map((c) => c.close);
  const i = candles.length - 1;
  const entryPrice = candles[i].close;

  // ---------- Trend ----------
  const e20 = lastValid(ema(closes, 20));
  const e50 = lastValid(ema(closes, 50));
  const e200 = lastValid(ema(closes, Math.min(200, closes.length - 1)));
  const adxVal = lastValid(adx(candles, 14).adx) || 0;

  let trendBuy = 0,
    trendSell = 0;
  if (e20 != null && e50 != null) (e20 > e50 ? (trendBuy += 12) : (trendSell += 12));
  if (e50 != null && e200 != null) (e50 > e200 ? (trendBuy += 8) : (trendSell += 8));
  if (e20 != null) (entryPrice > e20 ? (trendBuy += 5) : (trendSell += 5));
  const adxMult = adxVal >= 25 ? 1 : adxVal >= 18 ? 0.7 : 0.4;
  trendBuy *= adxMult;
  trendSell *= adxMult;

  // ---------- Momentum ----------
  const rsiVal = lastValid(rsi(closes, 14));
  const { histogram } = macd(closes);
  const macdHist = lastValid(histogram);
  const macdHistPrev = histogram.length > 1 ? histogram[histogram.length - 2] : null;
  const { k, d } = stochastic(candles);
  const kVal = lastValid(k),
    dVal = lastValid(d);

  let momBuy = 0,
    momSell = 0;
  if (rsiVal != null) {
    rsiVal > 50 ? (momBuy += 8) : (momSell += 8);
    if (rsiVal < 30) momBuy += 4;
    if (rsiVal > 70) momSell += 4;
  }
  if (macdHist != null) {
    macdHist > 0 ? (momBuy += 8) : (momSell += 8);
    if (macdHistPrev != null && Math.sign(macdHistPrev) !== Math.sign(macdHist)) {
      macdHist > 0 ? (momBuy += 5) : (momSell += 5);
    }
  }
  if (kVal != null && dVal != null) {
    kVal > dVal ? (momBuy += 5) : (momSell += 5);
    if (kVal < 20) momBuy += 3;
    if (kVal > 80) momSell += 3;
  }

  // ---------- Structure ----------
  const structure = detectStructure(candles);
  let structBuy = 0,
    structSell = 0;
  if (structure === "uptrend") structBuy += 15;
  else if (structure === "downtrend") structSell += 15;

  // ---------- Price action (most recent closed candle) ----------
  const atrVal = lastValid(atr(candles, 14));
  let paBuy = 0,
    paSell = 0;
  const engulf = detectEngulfing(candles, i);
  if (engulf === "bullish") paBuy += 8;
  if (engulf === "bearish") paSell += 8;
  const pin = detectPinBar(candles, i);
  if (pin === "bullish") paBuy += 7;
  if (pin === "bearish") paSell += 7;
  const impulse = detectImpulse(candles, i, atrVal);
  if (impulse === "bullish") paBuy += 4;
  if (impulse === "bearish") paSell += 4;

  // ---------- Support / resistance ----------
  const levels = findLevels(candles);
  const near = nearestLevel(levels, entryPrice);
  let srBuy = 0,
    srSell = 0;
  if (near) (near.price < entryPrice ? (srBuy += 6) : (srSell += 6));

  // ---------- Volatility filter (dampens score, not directional) ----------
  const bb = bollingerBands(closes);
  const bbMid = lastValid(bb.middle);
  let volMult = 1;
  if (atrVal != null && bbMid) {
    const atrPct = atrVal / bbMid;
    if (atrPct < 0.0004) volMult = 0.6; // too quiet, low edge either way
    else if (atrPct > 0.006) volMult = 0.75; // erratic / news-like conditions
  }

  // ---------- Higher-timeframe confirmation (optional bonus) ----------
  let htfBuy = 0,
    htfSell = 0;
  if (higherTfCandles && higherTfCandles.length >= 60) {
    const htfCloses = higherTfCandles.map((c) => c.close);
    const htfEma50 = lastValid(ema(htfCloses, 50));
    const htfLast = htfCloses[htfCloses.length - 1];
    if (htfEma50 != null) (htfLast > htfEma50 ? (htfBuy += 10) : (htfSell += 10));
  }

  const buyTotal = (trendBuy + momBuy + structBuy + paBuy + srBuy + htfBuy) * volMult;
  const sellTotal = (trendSell + momSell + structSell + paSell + srSell + htfSell) * volMult;
  const diff = Math.abs(buyTotal - sellTotal);
  const winner = buyTotal >= sellTotal ? "BUY" : "SELL";
  const winnerScore = Math.max(buyTotal, sellTotal);

  let signal = "NO SIGNAL";
  let score;
  if (winnerScore >= MIN_SCORE && diff >= MIN_MARGIN) {
    signal = winner;
    score = Math.round(Math.min(97, winnerScore));
  } else {
    score = Math.round(Math.min(60, winnerScore));
  }

  return {
    signal,
    score: Math.max(0, score),
    entryPrice,
    breakdown: {
      trend: { buy: trendBuy, sell: trendSell, adx: adxVal, ema20: e20, ema50: e50, ema200: e200 },
      momentum: { buy: momBuy, sell: momSell, rsi: rsiVal, macdHist, stochK: kVal, stochD: dVal },
      structure: { buy: structBuy, sell: structSell, value: structure },
      priceAction: { buy: paBuy, sell: paSell, engulf, pin, impulse },
      supportResistance: { buy: srBuy, sell: srSell, level: near },
      volatilityMultiplier: volMult,
      higherTimeframe: { buy: htfBuy, sell: htfSell },
    },
  };
}
