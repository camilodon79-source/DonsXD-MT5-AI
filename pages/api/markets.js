import { fetchForexPairs } from "../../lib/twelvedata";

export default async function handler(req, res) {
  try {
    const markets = await fetchForexPairs();
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json({ markets });
  } catch (err) {
    console.error("markets error:", err);
    return res.status(500).json({ error: err.message || "Could not load markets from Twelve Data." });
  }
}
