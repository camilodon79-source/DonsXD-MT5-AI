/**
 * DONSXD MT5 AI — analysis engine.
 * ---------------------------------------------------------------
 * Faithful port of the DONSXD TRADE BOT scoring logic (Telegram bot)
 * into this site. Every indicator, weight and threshold below is
 * taken directly from that bot's spec — nothing here is a new
 * strategy, and nothing should be added to it (no RSI7, no EMA9/21,
 * no extra indicators) without an explicit request.
 *
 * Pipeline (see pages/api/analyze.js for the parts that need async
 * I/O — HTF candles and Gemini — which can't live in this sync module):
 *   indicators (classic, weight 1) + SMC (weight 2) + zones (weight 1)
 *   -> score_buy / score_sell -> ADX filter (>=18) -> minimum score (>=3)
 *   -> [HTF filter + Gemini happen in analyze.js] -> BUY / SELL / NO TRADE
 *
 * This is a rules-based technical-analysis heuristic. It will not be
 * right every time and carries no guarantee of results.
 */
import { ema, rsi, macd, stochasticRsi, bollingerBands, adx, atr, lastValid } from "./indicators";
import { detectBOS, detectCHoCH, detectOrderBlocks, detectLiquiditySweep } from "./smc";
import { detectFVG, detectSupplyDemand, pivotSignal, vwapSignal, volumeProfileSignal } from "./zones";

const MIN_CANDLES = 60; // hard floor to compute anything at all
const ADX_MIN = 18;
const MIN_SCORE = 3;
const SR_LOOKBACK = 30;

function supportResistanceSignal(candles) {
  const n = candles.length;
  if (n < SR_LOOKBACK + 1) return null;
  const window = candles.slice(n - 1 - SR_LOOKBACK, n - 1); // last 30 candles BEFORE the current one
  const resistance = Math.max(...window.map((c) => c.high));
  const support = Math.min(...window.map((c) => c.low));
  const price = candles[n - 1].close;
  if (price > resistance) return "BUY"; // breakout above resistance
  if (price < support) return "SELL"; // breakdown below support
  return null;
}

export function analyzeMarket(candles) {
  if (!candles || candles.length < MIN_CANDLES) {
    return {
      preFilterSignal: "NO_TRADE",
      reason: "Données insuffisantes",
      candidateDirection: null,
      scoreBuy: 0,
      scoreSell: 0,
      adx: null,
      entryPrice: candles && candles.length ? candles[candles.length - 1].close : null,
      confirmations: [],
      breakdown: {},
    };
  }

  const closes = candles.map((c) => c.close);
  const entryPrice = candles[candles.length - 1].close;
  const atrVal = lastValid(atr(candles, 14));
  const adxVal = lastValid(adx(candles, 14).adx);

  const votes = [];
  const vote = (name, weight, direction) => {
    if (direction === "BUY" || direction === "SELL") votes.push({ name, weight, direction });
  };

  // ---------------- Classic indicators — weight 1 each ----------------
  const e50 = lastValid(ema(closes, 50));
  const e200 = lastValid(ema(closes, Math.min(200, closes.length - 1)));
  if (e50 != null && e200 != null) vote("EMA 50/200", 1, e50 > e200 ? "BUY" : "SELL");

  const rsiVal = lastValid(rsi(closes, 14));
  if (rsiVal != null) {
    if (rsiVal < 35) vote("RSI 14", 1, "BUY");
    else if (rsiVal > 65) vote("RSI 14", 1, "SELL");
  }

  const { histogram } = macd(closes, 12, 26, 9);
  const macdHist = lastValid(histogram);
  if (macdHist != null) vote("MACD 12/26/9", 1, macdHist > 0 ? "BUY" : "SELL");

  const bb = bollingerBands(closes, 20, 2);
  const bbUpper = lastValid(bb.upper);
  const bbLower = lastValid(bb.lower);
  if (bbUpper != null && bbLower != null) {
    if (entryPrice <= bbLower) vote("Bollinger 20/2", 1, "BUY");
    else if (entryPrice >= bbUpper) vote("Bollinger 20/2", 1, "SELL");
  }

  const stochRsi = stochasticRsi(closes, 14, 3, 3);
  const kVal = lastValid(stochRsi.k);
  const dVal = lastValid(stochRsi.d);
  if (kVal != null && dVal != null) {
    if (kVal < 20 && kVal > dVal) vote("Stochastic RSI", 1, "BUY");
    else if (kVal > 80 && kVal < dVal) vote("Stochastic RSI", 1, "SELL");
  }

  vote("Support/Résistance", 1, supportResistanceSignal(candles));

  // ---------------- Smart Money Concepts — weight 2 each ----------------
  vote("BOS", 2, detectBOS(candles));
  vote("CHoCH", 2, detectCHoCH(candles));
  vote("Order Block", 2, detectOrderBlocks(candles, atrVal));
  vote("Liquidity Sweep", 2, detectLiquiditySweep(candles));

  // ---------------- Zones & levels — weight 1 each ----------------
  vote("FVG", 1, detectFVG(candles));
  vote("Supply/Demand", 1, detectSupplyDemand(candles, 50, 0.003));
  vote("Pivot Points", 1, pivotSignal(candles));
  vote("VWAP", 1, vwapSignal(candles));
  vote("Volume Profile", 1, volumeProfileSignal(candles)); // null (no vote) if no volume data

  // ---------------- Scoring (spec section 7) ----------------
  const scoreBuy = votes.filter((v) => v.direction === "BUY").reduce((s, v) => s + v.weight, 0);
  const scoreSell = votes.filter((v) => v.direction === "SELL").reduce((s, v) => s + v.weight, 0);

  let candidateDirection = null;
  if (scoreBuy > scoreSell) candidateDirection = "BUY";
  else if (scoreSell > scoreBuy) candidateDirection = "SELL";

  const confirmations = votes.map((v) => `${v.name} (${v.direction}, +${v.weight})`);

  const base = {
    scoreBuy,
    scoreSell,
    candidateDirection,
    adx: adxVal,
    entryPrice,
    confirmations,
    breakdown: { votes, atr: atrVal },
  };

  // ---------------- Filters (spec sections 8 & 9) ----------------
  if (candidateDirection == null) {
    return { ...base, preFilterSignal: "NO_TRADE", reason: "Scores égaux (aucune direction dominante)" };
  }
  if (adxVal == null || adxVal < ADX_MIN) {
    return { ...base, preFilterSignal: "NO_TRADE", reason: "Marché sans tendance claire (ADX faible)" };
  }
  const winningScore = candidateDirection === "BUY" ? scoreBuy : scoreSell;
  if (winningScore < MIN_SCORE) {
    return { ...base, preFilterSignal: "NO_TRADE", reason: "Score de confirmation insuffisant" };
  }

  return { ...base, preFilterSignal: candidateDirection, reason: null };
}
