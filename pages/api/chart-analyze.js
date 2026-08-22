import { callGeminiChartAnalysis } from "../../lib/gemini";

// Screenshots can comfortably exceed the default 1mb Next.js body limit
// once base64-encoded (~33% larger than the raw file).
export const config = {
  api: {
    bodyParser: { sizeLimit: "8mb" },
  },
};

const ALLOWED_MIME = ["image/png", "image/jpeg", "image/webp"];

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { image } = req.body || {};
  if (!image || typeof image !== "string") {
    return res.status(400).json({ error: "No image provided." });
  }

  // Expect a data URL: "data:image/png;base64,AAAA..."
  const match = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: "Invalid image format." });
  }
  const [, mimeType, base64Image] = match;
  if (!ALLOWED_MIME.includes(mimeType)) {
    return res.status(400).json({ error: "Unsupported image type. Use PNG, JPEG or WebP." });
  }

  try {
    const result = await callGeminiChartAnalysis({ base64Image, mimeType });

    if (!result.ok) {
      return res.status(502).json({ error: "Analyse indisponible pour le moment. Réessaie dans un instant." });
    }

    if (result.imageQuality === "insufficient") {
      return res.status(200).json({
        imageQuality: "insufficient",
        qualityMessage: result.qualityMessage || "Image trop peu lisible pour une analyse fiable.",
      });
    }

    return res.status(200).json({
      imageQuality: "ok",
      market: result.market,
      timeframeDetected: result.timeframeDetected,
      priceInfo: result.priceInfo,
      trend: result.trend,
      recommendedTimeframe: result.recommendedTimeframe,
      signal: result.signal,
      confidence: result.confidence,
      reasons: result.reasons,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("chart-analyze error:", err);
    return res.status(500).json({ error: err.message || "Chart analysis failed." });
  }
}
