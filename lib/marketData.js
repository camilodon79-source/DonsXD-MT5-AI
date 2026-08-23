/**
 * Routeur de données de marché : essaie Exness/MT5 d'abord (les vraies
 * données de ton broker), et si ça échoue pour une raison quelconque
 * (VPS éteint, MT5 déconnecté, pas encore configuré...), retombe
 * automatiquement sur Twelve Data pour que le site continue à
 * fonctionner. Retourne aussi `source` pour que l'API et l'interface
 * puissent afficher d'où viennent les données de chaque analyse.
 *
 * Pour désactiver complètement le repli Twelve Data une fois Exness
 * validé et stable : mets ALLOW_TWELVE_DATA_FALLBACK à false ci-dessous.
 */
import { fetchExnessCandles } from "./exnessBridge";
import { fetchTimeSeries as fetchTwelveDataCandles } from "./twelvedata";

const ALLOW_TWELVE_DATA_FALLBACK = true;

export async function fetchCandles(symbol, interval, outputsize = 250) {
  const bridgeConfigured = !!(process.env.EXNESS_BRIDGE_URL && process.env.EXNESS_BRIDGE_API_KEY);

  if (bridgeConfigured) {
    try {
      const candles = await fetchExnessCandles(symbol, interval, outputsize);
      return { candles, source: "exness" };
    } catch (err) {
      console.warn(`Exness bridge failed for ${symbol} ${interval}, falling back:`, err.message);
      if (!ALLOW_TWELVE_DATA_FALLBACK) throw err;
    }
  }

  const candles = await fetchTwelveDataCandles(symbol, interval, outputsize);
  return { candles, source: "twelvedata" };
}
