/** Ported directly from DONSXD TRADE V5 (patterns.js) — simplified chart-pattern detection on recent swing points. */

export function detectChartPattern(highs, lows, closes, lookback = 60) {
  const start = Math.max(0, highs.length - lookback);
  const h = highs.slice(start);
  const l = lows.slice(start);

  const swingHighsIdx = [];
  const swingLowsIdx = [];
  const w = 2;
  for (let i = w; i < h.length - w; i++) {
    let isHigh = true,
      isLow = true;
    for (let k = 1; k <= w; k++) {
      if (h[i] < h[i - k] || h[i] < h[i + k]) isHigh = false;
      if (l[i] > l[i - k] || l[i] > l[i + k]) isLow = false;
    }
    if (isHigh) swingHighsIdx.push(i);
    if (isLow) swingLowsIdx.push(i);
  }

  const lastHighs = swingHighsIdx.slice(-2).map((i) => h[i]);
  const lastLows = swingLowsIdx.slice(-2).map((i) => l[i]);
  const closeEnough = (a, b) => Math.abs(a - b) / ((a + b) / 2) < 0.0025;

  if (lastHighs.length === 2 && closeEnough(lastHighs[0], lastHighs[1])) {
    return { name: "Double sommet", bias: "baissier" };
  }
  if (lastLows.length === 2 && closeEnough(lastLows[0], lastLows[1])) {
    return { name: "Double creux", bias: "haussier" };
  }

  if (swingHighsIdx.length >= 3) {
    const [i1, i2, i3] = swingHighsIdx.slice(-3);
    const [v1, v2, v3] = [h[i1], h[i2], h[i3]];
    if (v2 > v1 && v2 > v3 && closeEnough(v1, v3)) return { name: "Tête-épaules", bias: "baissier" };
  }
  if (swingLowsIdx.length >= 3) {
    const [i1, i2, i3] = swingLowsIdx.slice(-3);
    const [v1, v2, v3] = [l[i1], l[i2], l[i3]];
    if (v2 < v1 && v2 < v3 && closeEnough(v1, v3)) return { name: "Tête-épaules inversé", bias: "haussier" };
  }

  if (swingHighsIdx.length >= 2 && swingLowsIdx.length >= 2) {
    const highsVals = swingHighsIdx.map((i) => h[i]);
    const lowsVals = swingLowsIdx.map((i) => l[i]);
    const highsDown = highsVals[highsVals.length - 1] < highsVals[0];
    const lowsUp = lowsVals[lowsVals.length - 1] > lowsVals[0];
    if (highsDown && lowsUp) return { name: "Triangle symétrique", bias: "neutre" };
    if (highsDown && !lowsUp) return { name: "Triangle descendant", bias: "baissier" };
    if (!highsDown && lowsUp) return { name: "Triangle ascendant", bias: "haussier" };
  }

  const last10 = closes.slice(-10);
  const prev10 = closes.slice(-20, -10);
  if (prev10.length === 10 && last10.length === 10) {
    const impulse = prev10[prev10.length - 1] - prev10[0];
    const rangeRecent = Math.max(...last10) - Math.min(...last10);
    const impulseAbs = Math.abs(impulse);
    if (impulseAbs > 0 && rangeRecent / impulseAbs < 0.4 && impulseAbs / prev10[0] > 0.003) {
      return { name: "Drapeau (flag)", bias: impulse > 0 ? "haussier" : "baissier" };
    }
  }

  return { name: "Aucune figure nette", bias: "neutre" };
}
