/** Ported directly from DONSXD TRADE V5 (patterns.js) — candlestick pattern reading on the last 3 candles. */

function body(c) {
  return Math.abs(c.close - c.open);
}
function range(c) {
  return c.high - c.low || 1e-9;
}
function upperWick(c) {
  return c.high - Math.max(c.open, c.close);
}
function lowerWick(c) {
  return Math.min(c.open, c.close) - c.low;
}
function isBull(c) {
  return c.close > c.open;
}
function isBear(c) {
  return c.close < c.open;
}

export function detectCandlestick(candles) {
  const n = candles.length;
  if (n < 3) return null;
  const c0 = candles[n - 3];
  const c1 = candles[n - 2];
  const c2 = candles[n - 1]; // dernière bougie clôturée

  if (body(c2) / range(c2) < 0.1) return { name: "Doji", bias: "neutre" };

  if (lowerWick(c2) > body(c2) * 2 && upperWick(c2) < body(c2) * 0.6 && body(c2) / range(c2) < 0.4) {
    return { name: "Marteau", bias: "haussier" };
  }

  if (upperWick(c2) > body(c2) * 2 && lowerWick(c2) < body(c2) * 0.6 && body(c2) / range(c2) < 0.4) {
    return { name: "Étoile filante", bias: "baissier" };
  }

  if (isBear(c1) && isBull(c2) && c2.open <= c1.close && c2.close >= c1.open && body(c2) > body(c1)) {
    return { name: "Avalement haussier", bias: "haussier" };
  }

  if (isBull(c1) && isBear(c2) && c2.open >= c1.close && c2.close <= c1.open && body(c2) > body(c1)) {
    return { name: "Avalement baissier", bias: "baissier" };
  }

  if (
    isBear(c0) &&
    body(c0) / range(c0) > 0.5 &&
    body(c1) / range(c1) < 0.35 &&
    isBull(c2) &&
    c2.close > (c0.open + c0.close) / 2
  ) {
    return { name: "Étoile du matin", bias: "haussier" };
  }

  if (
    isBull(c0) &&
    body(c0) / range(c0) > 0.5 &&
    body(c1) / range(c1) < 0.35 &&
    isBear(c2) &&
    c2.close < (c0.open + c0.close) / 2
  ) {
    return { name: "Étoile du soir", bias: "baissier" };
  }

  if (isBear(c1) && isBull(c2) && c2.open > c1.close && c2.close < c1.open) {
    return { name: "Harami haussier", bias: "haussier" };
  }
  if (isBull(c1) && isBear(c2) && c2.open < c1.close && c2.close > c1.open) {
    return { name: "Harami baissier", bias: "baissier" };
  }

  return { name: "Aucune figure nette", bias: "neutre" };
}
