/** Basic support/resistance detection via swing-point clustering. */
import { findSwings } from "./priceAction";

export function findLevels(candles, lookback = 3, tolerancePct = 0.0015) {
  const { highs, lows } = findSwings(candles, lookback);
  const points = [
    ...highs.map((h) => ({ price: h.price, type: "resistance" })),
    ...lows.map((l) => ({ price: l.price, type: "support" })),
  ].sort((a, b) => a.price - b.price);

  const clusters = [];
  for (const p of points) {
    const cluster = clusters.find((c) => Math.abs(c.price - p.price) / p.price <= tolerancePct);
    if (cluster) {
      cluster.touches += 1;
      cluster.price = (cluster.price * (cluster.touches - 1) + p.price) / cluster.touches;
    } else {
      clusters.push({ price: p.price, touches: 1, type: p.type });
    }
  }
  return clusters.sort((a, b) => b.touches - a.touches);
}

export function nearestLevel(levels, price, maxDistancePct = 0.0025) {
  let nearest = null;
  let minDist = Infinity;
  for (const lvl of levels) {
    const dist = Math.abs(lvl.price - price) / price;
    if (dist < minDist) {
      minDist = dist;
      nearest = lvl;
    }
  }
  return nearest && minDist <= maxDistancePct ? nearest : null;
}
