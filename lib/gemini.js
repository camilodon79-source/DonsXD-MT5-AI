/**
 * Gemini validation layer — see spec section 11.
 *
 * Gemini NEVER replaces the technical engine: analyzeMarket() in
 * engine.js always runs first and produces its own BUY/SELL/NO TRADE
 * candidate. This module only asks Gemini to confirm or veto that
 * candidate. If Gemini is unavailable, errors, times out, or returns
 * something unparseable, callGeminiValidation() returns null, and the
 * caller (pages/api/analyze.js) is responsible for keeping the
 * technical result in that case rather than blocking it.
 *
 * Model is configurable via GEMINI_MODEL because Google's Gemini
 * model line-up changes/deprecates fairly often — check
 * https://ai.google.dev/gemini-api/docs/models if this default ever
 * starts returning 404s.
 */

const DEFAULT_MODEL = "gemini-2.5-flash";
const TIMEOUT_MS = 8000;

function buildPrompt(context) {
  const {
    market,
    timeframe,
    price,
    scoreBuy,
    scoreSell,
    candidateDirection,
    adx,
    htfDirection,
    confirmations,
  } = context;

  return `Tu es une couche de validation pour un moteur de trading algorithmique déjà calculé.
Le moteur technique a déjà pris sa décision ci-dessous à partir d'indicateurs classiques,
de Smart Money Concepts et de niveaux techniques. Ton rôle n'est PAS de recalculer un signal
depuis zéro, mais de juger si ce signal technique est cohérent et raisonnable.

Marché : ${market}
Timeframe : ${timeframe}
Prix actuel : ${price}
Score BUY : ${scoreBuy}
Score SELL : ${scoreSell}
Direction candidate du moteur technique : ${candidateDirection}
ADX(14) : ${adx}
Tendance timeframe supérieur : ${htfDirection || "n/a"}
Confirmations techniques déclenchées : ${confirmations.join(", ") || "aucune"}

Réponds uniquement avec un JSON de la forme :
{"decision": "BUY" | "SELL" | "NO_TRADE", "reason": "une phrase courte"}

- Si tu es d'accord avec la direction candidate, renvoie cette même direction.
- Si tu penses que le signal ne devrait pas être pris, renvoie "NO_TRADE".
- Ne renvoie jamais une direction opposée à la candidate sans renvoyer "NO_TRADE" à la place.`;
}

export async function callGeminiValidation(context) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { decision: null, reason: "GEMINI_API_KEY not configured" };

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: buildPrompt(context) }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn("Gemini validation HTTP error:", res.status, errText.slice(0, 300));
      return { decision: null, reason: `Gemini HTTP ${res.status}` };
    }

    const json = await res.json();
    const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return { decision: null, reason: "Empty Gemini response" };

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { decision: null, reason: "Unparseable Gemini response" };
    }

    const decision = parsed?.decision;
    if (decision !== "BUY" && decision !== "SELL" && decision !== "NO_TRADE") {
      return { decision: null, reason: "Invalid Gemini decision value" };
    }

    return { decision, reason: parsed.reason || null };
  } catch (err) {
    console.warn("Gemini validation failed:", err.message);
    return { decision: null, reason: err.name === "AbortError" ? "Gemini timeout" : err.message };
  } finally {
    clearTimeout(timeout);
  }
}
