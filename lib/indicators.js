/**
 * Pure, dependency-free technical indicator functions.
 * Every function takes chronologically-ordered data (oldest -> newest)
 * and returns an array of the same length, using `null` for the
 * warm-up period where there isn't enough history yet.
 */

export function lastValid(arr) {
  if (!arr) return null;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i] !== null && arr[i] !== undefined && !Number.isNaN(arr[i])) return arr[i];
  }
  return null;
}

export function sma(values, period) {
  const result = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) result[i] = sum / period;
  }
  return result;
}

export function ema(values, period) {
  const result = new Array(values.length).fill(null);
  if (values.length < period) return result;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  result[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    result[i] = prev;
  }
  return result;
}

export function rsi(closes, period = 14) {
  const result = new Array(closes.length).fill(null);
  if (closes.length < period + 1) return result;
  let gains = 0,
    losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return result;
}

export function macd(closes, fast = 12, slow = 26, signalPeriod = 9) {
  const emaFast = ema(closes, fast);
  const emaSlow = ema(closes, slow);
  const macdLine = closes.map((_, i) =>
    emaFast[i] != null && emaSlow[i] != null ? emaFast[i] - emaSlow[i] : null
  );
  const macdValues = macdLine.filter((v) => v != null);
  const signalRaw = ema(macdValues, signalPeriod);
  const signalLine = new Array(closes.length).fill(null);
  const offset = closes.length - macdValues.length;
  for (let i = 0; i < macdValues.length; i++) signalLine[offset + i] = signalRaw[i];
  const histogram = closes.map((_, i) =>
    macdLine[i] != null && signalLine[i] != null ? macdLine[i] - signalLine[i] : null
  );
  return { macdLine, signalLine, histogram };
}

/**
 * Stochastic RSI: applies the %K/%D stochastic formula to RSI values
 * instead of price. Distinct from plain stochastic() below, which uses
 * price highs/lows.
 */
export function stochasticRsi(closes, rsiPeriod = 14, kPeriod = 3, dPeriod = 3) {
  const rsiValues = rsi(closes, rsiPeriod);
  const len = rsiValues.length;
  const kArr = new Array(len).fill(null);

  for (let i = 0; i < len; i++) {
    if (rsiValues[i] == null) continue;
    const windowStart = Math.max(0, i - rsiPeriod + 1);
    const windowVals = rsiValues.slice(windowStart, i + 1).filter((v) => v != null);
    if (windowVals.length < rsiPeriod) continue;
    const highest = Math.max(...windowVals);
    const lowest = Math.min(...windowVals);
    kArr[i] = highest === lowest ? 50 : ((rsiValues[i] - lowest) / (highest - lowest)) * 100;
  }

  const kValues = kArr.filter((v) => v != null);
  const dRaw = sma(kValues, dPeriod);
  const dArr = new Array(len).fill(null);
  const offset = len - kValues.length;
  for (let i = 0; i < kValues.length; i++) dArr[offset + i] = dRaw[i];

  return { k: kArr, d: dArr };
}

export function stochastic(candles, kPeriod = 14, dPeriod = 3) {
  const kArr = new Array(candles.length).fill(null);
  for (let i = kPeriod - 1; i < candles.length; i++) {
    const slice = candles.slice(i - kPeriod + 1, i + 1);
    const highest = Math.max(...slice.map((c) => c.high));
    const lowest = Math.min(...slice.map((c) => c.low));
    const close = candles[i].close;
    kArr[i] = highest === lowest ? 50 : ((close - lowest) / (highest - lowest)) * 100;
  }
  const kValues = kArr.filter((v) => v != null);
  const dRaw = sma(kValues, dPeriod);
  const dArr = new Array(candles.length).fill(null);
  const offset = candles.length - kValues.length;
  for (let i = 0; i < kValues.length; i++) dArr[offset + i] = dRaw[i];
  return { k: kArr, d: dArr };
}

export function trueRange(candles) {
  const tr = new Array(candles.length).fill(null);
  for (let i = 0; i < candles.length; i++) {
    if (i === 0) {
      tr[i] = candles[i].high - candles[i].low;
      continue;
    }
    const highLow = candles[i].high - candles[i].low;
    const highClose = Math.abs(candles[i].high - candles[i - 1].close);
    const lowClose = Math.abs(candles[i].low - candles[i - 1].close);
    tr[i] = Math.max(highLow, highClose, lowClose);
  }
  return tr;
}

export function atr(candles, period = 14) {
  const tr = trueRange(candles);
  const result = new Array(candles.length).fill(null);
  if (candles.length < period) return result;
  let prev = tr.slice(0, period).reduce((a, b) => a + b, 0) / period;
  result[period - 1] = prev;
  for (let i = period; i < candles.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    result[i] = prev;
  }
  return result;
}

export function bollingerBands(closes, period = 20, mult = 2) {
  const middle = sma(closes, period);
  const upper = new Array(closes.length).fill(null);
  const lower = new Array(closes.length).fill(null);
  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = middle[i];
    const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
    const sd = Math.sqrt(variance);
    upper[i] = mean + mult * sd;
    lower[i] = mean - mult * sd;
  }
  return { upper, middle, lower };
}

/** Wilder's ADX / +DI / -DI. */
export function adx(candles, period = 14) {
  const len = candles.length;
  const plusDM = new Array(len).fill(0);
  const minusDM = new Array(len).fill(0);
  const tr = trueRange(candles);

  for (let i = 1; i < len; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    plusDM[i] = upMove > downMove && upMove > 0 ? upMove : 0;
    minusDM[i] = downMove > upMove && downMove > 0 ? downMove : 0;
  }

  const wilderSmooth = (arr) => {
    const res = new Array(len).fill(null);
    if (len <= period) return res;
    let sum = arr.slice(1, period + 1).reduce((a, b) => a + b, 0);
    res[period] = sum;
    for (let i = period + 1; i < len; i++) {
      sum = res[i - 1] - res[i - 1] / period + arr[i];
      res[i] = sum;
    }
    return res;
  };

  const trSmooth = wilderSmooth(tr);
  const plusDMSmooth = wilderSmooth(plusDM);
  const minusDMSmooth = wilderSmooth(minusDM);

  const plusDI = new Array(len).fill(null);
  const minusDI = new Array(len).fill(null);
  const dx = new Array(len).fill(null);

  for (let i = period; i < len; i++) {
    if (trSmooth[i]) {
      plusDI[i] = 100 * (plusDMSmooth[i] / trSmooth[i]);
      minusDI[i] = 100 * (minusDMSmooth[i] / trSmooth[i]);
      const diSum = plusDI[i] + minusDI[i];
      dx[i] = diSum === 0 ? 0 : (100 * Math.abs(plusDI[i] - minusDI[i])) / diSum;
    }
  }

  const adxArr = new Array(len).fill(null);
  const dxValues = [];
  const dxIndexes = [];
  for (let i = period; i < len; i++) {
    if (dx[i] != null) {
      dxValues.push(dx[i]);
      dxIndexes.push(i);
    }
  }
  if (dxValues.length >= period) {
    let firstAdx = dxValues.slice(0, period).reduce((a, b) => a + b, 0) / period;
    adxArr[dxIndexes[period - 1]] = firstAdx;
    let prev = firstAdx;
    for (let i = period; i < dxValues.length; i++) {
      prev = (prev * (period - 1) + dxValues[i]) / period;
      adxArr[dxIndexes[i]] = prev;
    }
  }

  return { adx: adxArr, plusDI, minusDI };
}
