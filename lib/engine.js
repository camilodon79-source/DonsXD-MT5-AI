/**
 * DONSXD MT5 AI -- analysis engine.
 * ---------------------------------------------------------------
 * Faithful port of the DONSXD TRADE V5 scoring system (scoring.js from
 * the old static site). This REPLACES the earlier SMC-weighted-vote
 * engine that used to live here -- per explicit request, the actual
 * real bot logic from the V5 project takes priority over that earlier
 * spec-based build. lib/smc.js and lib/zones.js (BOS/CHoCH/Order
 * Blocks/FVG/Supply-Demand/VWAP/Volume Profile) are no longer used by
 * this file but were left in place rather than deleted.
 *
 * Barème (sur 100 points, 7 criteres) :
 *   Tendance EMA (9/21/50/200 + ADX)   20
 *   RSI(14)                             15
 *   MACD(12,26,9)                       15
 *   Support / Resistance (clusterise)   15
 *   Chandelier + figure graphique       15
 *   Volatilite (ATR)                    10
 *   Multi-timeframe (EMA50/200 sur UT+) 10
 * Score > 80 ET >= 5 criteres "ok"  -> tier "fort"
 * Score 60-79 ET >= 4 criteres "ok" -> tier "moyen"
 * Sinon                              -> tier "aucun" (NO TRADE)
 *
 * Gemini (lib/gemini.js) reste une couche de validation appliquee
 * APRES ce moteur technique -- inchange dans son role, juste nourri
 * avec les nouvelles donnees (score/tier/breakdown) a la place de
 * l'ancien score_buy/score_sell.
 */
import { ema, rsi, macd, bollingerBands, atr, adx, stochastic } from "./indicators";
import { detectCandlestick } from "./candlePatterns";
import { detectChartPattern } from "./chartPatterns";
import { supportResistance, breakout, volumeAnalysis, fibonacci, pivotPoints } from "./levels";

const MIN_CANDLES = 60;

export function analyzeMarket(candles, htfCandles) {
  const n = candles ? candles.length : 0;
  if (!candles || n < MIN_CANDLES) {
    return {
      entryPrice: candles && n ? candles[n - 1].close : null,
      direction: null,
      tier: "aucun",
      reason: "Donnees insuffisantes",
      score: 0,
      okCount: 0,
      breakdown: [],
    };
  }

  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const last = candles[n - 1];
  const li = n - 1;

  const ema9 = ema(closes, 9);
  const ema21 = ema(closes, 21);
  const ema50v = ema(closes, 50);
  const ema200v = ema(closes, Math.min(200, Math.max(20, n - 2)));
  const rsiArr = rsi(closes, 14);
  const macdRes = macd(closes, 12, 26, 9);
  const boll = bollingerBands(closes, 20, 2);
  const atrArr = atr(candles, 14);
  const adxRes = adx(candles, 14);
  const stochRes = stochastic(candles, 14, 3);
  const sr = supportResistance(candles, 60, 3);
  const brk = breakout(candles, sr);
  const vol = volumeAnalysis(candles, 20);
  const candlePattern = detectCandlestick(candles);
  const chartPattern = detectChartPattern(highs, lows, closes, 60);

  const prevCandle = candles[n - 2];
  const pivots = pivotPoints(prevCandle.high, prevCandle.low, prevCandle.close);

  const fibSlice = candles.slice(Math.max(0, n - 60));
  const swingHigh = Math.max(...fibSlice.map((c) => c.high));
  const swingLow = Math.min(...fibSlice.map((c) => c.low));
  const fib = fibonacci(swingHigh, swingLow);

  const price = last.close;

  // ---- Tendance generale (EMA50/200) + direction candidate (EMA9/21/50) ----
  const trendUp = ema50v[li] != null && ema200v[li] != null && ema50v[li] > ema200v[li] && price > ema50v[li];
  const trendDown = ema50v[li] != null && ema200v[li] != null && ema50v[li] < ema200v[li] && price < ema50v[li];
  let generalTrend = "neutre";
  if (trendUp) generalTrend = "haussiere";
  else if (trendDown) generalTrend = "baissiere";

  const emaAlignedUp = ema9[li] != null && ema21[li] != null && ema50v[li] != null && ema9[li] > ema21[li] && ema21[li] > ema50v[li];
  const emaAlignedDown = ema9[li] != null && ema21[li] != null && ema50v[li] != null && ema9[li] < ema21[li] && ema21[li] < ema50v[li];
  let direction = null;
  if (emaAlignedUp && !trendDown) direction = "ACHAT";
  else if (emaAlignedDown && !trendUp) direction = "VENTE";
  else if (trendUp) direction = "ACHAT";
  else if (trendDown) direction = "VENTE";

  const breakdown = [];
  let score = 0;

  // ---- 1) Tendance EMA (+20) ----
  const adxVal = adxRes.adx[li];
  const strongTrend = adxVal != null && adxVal > 20;
  let emaPoints = 0;
  if (direction === "ACHAT" && emaAlignedUp && strongTrend) emaPoints = 20;
  else if (direction === "VENTE" && emaAlignedDown && strongTrend) emaPoints = 20;
  else if ((direction === "ACHAT" && emaAlignedUp) || (direction === "VENTE" && emaAlignedDown)) emaPoints = 12;
  score += emaPoints;
  breakdown.push({
    label: "Tendance EMA (9/21/50/200)",
    points: emaPoints,
    max: 20,
    detail: `Tendance generale ${generalTrend}, ADX ${adxVal != null ? adxVal.toFixed(1) : "n/a"}`,
    ok: emaPoints >= 12,
  });

  // ---- 2) RSI valide (+15) ----
  const rsiVal = rsiArr[li];
  let rsiPoints = 0;
  let rsiDetail = `RSI(14) = ${rsiVal != null ? rsiVal.toFixed(1) : "n/a"}`;
  if (rsiVal != null) {
    if (direction === "ACHAT" && rsiVal > 45 && rsiVal < 70) rsiPoints = 15;
    else if (direction === "VENTE" && rsiVal < 55 && rsiVal > 30) rsiPoints = 15;
    else if (direction === "ACHAT" && rsiVal <= 45 && rsiVal > 30) rsiPoints = 8;
    else if (direction === "VENTE" && rsiVal >= 55 && rsiVal < 70) rsiPoints = 8;
    if (rsiVal > 75 && direction === "ACHAT") {
      rsiPoints = 4;
      rsiDetail += " (zone de surachat, prudence)";
    }
    if (rsiVal < 25 && direction === "VENTE") {
      rsiPoints = 4;
      rsiDetail += " (zone de survente, prudence)";
    }
  }
  score += rsiPoints;
  breakdown.push({ label: "RSI", points: rsiPoints, max: 15, detail: rsiDetail, ok: rsiPoints >= 8 });

  // ---- 3) MACD valide (+15) ----
  const macdVal = macdRes.macdLine[li];
  const macdSig = macdRes.signalLine[li];
  const macdHistPrev = macdRes.histogram[li - 1];
  const macdHist = macdRes.histogram[li];
  let macdPoints = 0;
  let macdDetail = "MACD indisponible";
  if (macdVal != null && macdSig != null && macdHist != null) {
    const bullishCross = macdHistPrev != null && macdHistPrev <= 0 && macdHist > 0;
    const bearishCross = macdHistPrev != null && macdHistPrev >= 0 && macdHist < 0;
    macdDetail = `Histogramme = ${macdHist.toFixed(5)}`;
    if (direction === "ACHAT" && bullishCross) {
      macdPoints = 15;
      macdDetail += " (croisement haussier recent)";
    } else if (direction === "VENTE" && bearishCross) {
      macdPoints = 15;
      macdDetail += " (croisement baissier recent)";
    } else if (direction === "ACHAT" && macdHist > 0) macdPoints = 10;
    else if (direction === "VENTE" && macdHist < 0) macdPoints = 10;
  }
  score += macdPoints;
  breakdown.push({ label: "MACD", points: macdPoints, max: 15, detail: macdDetail, ok: macdPoints >= 10 });

  // ---- 4) Support / Resistance (+15) ----
  let srPoints = 0;
  let srDetail = "Pas de niveau proche detecte";
  const nearestRes = sr.resistances.find((r) => r > price);
  const nearestSup = [...sr.supports].reverse().find((s) => s < price);
  if (brk.breakoutUp && direction === "ACHAT") {
    srPoints = 15;
    srDetail = "Cassure haussiere confirmee d'une resistance";
  } else if (brk.breakoutDown && direction === "VENTE") {
    srPoints = 15;
    srDetail = "Cassure baissiere confirmee d'un support";
  } else if (brk.falseBreakout) {
    srPoints = 3;
    srDetail = "Faux breakout detecte -- prudence";
  } else if (direction === "ACHAT" && nearestSup && (price - nearestSup) / price < 0.003) {
    srPoints = 11;
    srDetail = `Rebond potentiel sur support ${nearestSup.toFixed(5)}`;
  } else if (direction === "VENTE" && nearestRes && (nearestRes - price) / price < 0.003) {
    srPoints = 11;
    srDetail = `Rejet potentiel sur resistance ${nearestRes.toFixed(5)}`;
  } else if (nearestRes || nearestSup) {
    srPoints = 6;
    srDetail = "Niveaux identifies mais prix pas encore en zone de decision";
  }
  score += srPoints;
  breakdown.push({ label: "Support / Resistance", points: srPoints, max: 15, detail: srDetail, ok: srPoints >= 11 });

  // ---- 5) Chandelier de confirmation (+15) ----
  let candlePoints = 0;
  let candleDetail = candlePattern ? candlePattern.name : "n/a";
  if (candlePattern) {
    if (direction === "ACHAT" && candlePattern.bias === "haussier") candlePoints = 15;
    else if (direction === "VENTE" && candlePattern.bias === "baissier") candlePoints = 15;
    else if (candlePattern.bias === "neutre") candlePoints = 5;
  }
  if (chartPattern && chartPattern.bias !== "neutre") {
    candleDetail += ` - Figure graphique : ${chartPattern.name}`;
    if (
      (direction === "ACHAT" && chartPattern.bias === "haussier") ||
      (direction === "VENTE" && chartPattern.bias === "baissier")
    ) {
      candlePoints = Math.min(15, candlePoints + 3);
    }
  }
  score += candlePoints;
  breakdown.push({
    label: "Chandelier de confirmation",
    points: candlePoints,
    max: 15,
    detail: candleDetail,
    ok: candlePoints >= 10,
  });

  // ---- 6) Volatilite correcte -- ATR (+10) ----
  const atrVal = atrArr[li];
  const atrPct = atrVal != null ? (atrVal / price) * 100 : null;
  let volPoints = 0;
  let volDetail = atrPct != null ? `ATR = ${atrPct.toFixed(3)}% du prix` : "n/a";
  if (atrPct != null) {
    if (atrPct > 0.03 && atrPct < 1.2) volPoints = 10;
    else if (atrPct >= 1.2 && atrPct < 2) {
      volPoints = 5;
      volDetail += " (volatilite elevee)";
    } else {
      volPoints = 0;
      volDetail += atrPct <= 0.03 ? " (marche trop calme)" : " (marche trop instable)";
    }
  }
  score += volPoints;
  breakdown.push({ label: "Filtre de volatilite (ATR)", points: volPoints, max: 10, detail: volDetail, ok: volPoints >= 5 });

  // ---- 7) Analyse multi-timeframe (+10) ----
  let mtfPoints = 0;
  let mtfDetail = "Timeframe superieur indisponible";
  if (htfCandles && htfCandles.length > 55) {
    const hCloses = htfCandles.map((c) => c.close);
    const hEma50 = ema(hCloses, 50);
    const hEma200 = ema(hCloses, Math.min(200, hCloses.length - 2));
    const hi = hCloses.length - 1;
    const htfUp = hEma50[hi] != null && hEma200[hi] != null && hEma50[hi] > hEma200[hi];
    const htfDown = hEma50[hi] != null && hEma200[hi] != null && hEma50[hi] < hEma200[hi];
    mtfDetail = `Tendance UT superieure : ${htfUp ? "haussiere" : htfDown ? "baissiere" : "neutre"}`;
    if ((direction === "ACHAT" && htfUp) || (direction === "VENTE" && htfDown)) mtfPoints = 10;
    else if (!htfUp && !htfDown) mtfPoints = 4;
  }
  score += mtfPoints;
  breakdown.push({ label: "Analyse multi-timeframe", points: mtfPoints, max: 10, detail: mtfDetail, ok: mtfPoints >= 7 });

  // ---- Decision finale (barème V5 exact) ----
  const okCount = breakdown.filter((b) => b.ok).length;
  score = Math.round(score);

  let tier = "aucun";
  if (score > 80 && okCount >= 5) tier = "fort";
  else if (score >= 60 && okCount >= 4) tier = "moyen";
  if (!direction) tier = "aucun";

  const signalDirection = tier === "aucun" ? null : direction === "ACHAT" ? "BUY" : "SELL";

  return {
    entryPrice: price,
    direction: signalDirection,
    tier,
    reason: tier === "aucun" ? (score < 60 ? "Score de confirmation insuffisant" : "Pas assez de criteres confirmes") : null,
    score,
    okCount,
    breakdown,
    generalTrend,
    indicators: {
      ema9: ema9[li],
      ema21: ema21[li],
      ema50: ema50v[li],
      ema200: ema200v[li],
      rsi: rsiVal,
      macd: macdVal,
      macdSignal: macdSig,
      macdHist,
      bollUpper: boll.upper[li],
      bollMiddle: boll.middle[li],
      bollLower: boll.lower[li],
      atr: atrVal,
      atrPct,
      adx: adxVal,
      plusDI: adxRes.plusDI[li],
      minusDI: adxRes.minusDI[li],
      stochK: stochRes.k[li],
      stochD: stochRes.d[li],
    },
    levels: { sr, pivots, fib, swingHigh, swingLow },
    breakoutInfo: brk,
    volume: vol,
    candlePattern,
    chartPattern,
  };
}
