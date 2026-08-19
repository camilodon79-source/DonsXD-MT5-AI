import { fetchLatestPrice } from "../../lib/twelvedata";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { symbol, direction, entryPrice } = req.body || {};
  if (!symbol || !direction || entryPrice == null) {
    return res.status(400).json({ error: "symbol, direction and entryPrice are required" });
  }

  try {
    const exitPrice = await fetchLatestPrice(symbol);
    let result;
    if (exitPrice === entryPrice) result = "EVEN";
    else if (direction === "BUY") result = exitPrice > entryPrice ? "WIN" : "LOSS";
    else result = exitPrice < entryPrice ? "WIN" : "LOSS";

    return res.status(200).json({ result, exitPrice });
  } catch (err) {
    console.error("verify error:", err);
    return res.status(500).json({ error: err.message || "Result verification failed." });
  }
}
