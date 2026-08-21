/**
 * Gemini integration — SHARED by both features of this site:
 *   1) the SIGNAL AI validation layer (callGeminiValidation, spec section 11
 *      of the original DONSXD TRADE BOT port)
 *   2) the CHART ANALYZER (callGeminiChartAnalysis)
 * Both go through the same low-level callGeminiRaw() below — same auth,
 * same endpoint construction, same error/timeout handling. Do not create
 * a second, separate Gemini integration for the Chart Analyzer.
 *
 * AUTH — August 2026: Google is migrating Gemini API keys from the old
 * "Standard" format (AIza..., historically passed as a ?key= query
 * param) to the new "Auth key" format (AQ..., bound to a service
 * account). Unrestricted Standard keys already stopped working in June
 * 2026, and ALL Standard keys are cut off in September 2026. Auth keys
 * are sent via the `x-goog-api-key` header — that's what every current
 * official example (ai.google.dev/api, ai.google.dev/gemini-api/docs)
 * uses now, and it also sidesteps any risk of an Auth key's characters
 * getting mangled if interpolated straight into a URL query string.
 * Do not go back to a ?key= URL param — that was the actual bug behind
 * "Gemini indisponible" showing up on every signal.
 *
 * Model is configurable via GEMINI_MODEL because Google's Gemini
 * model line-up changes/deprecates fairly often — check
 * https://ai.google.dev/gemini-api/docs/models if this default ever
 * starts returning 404s. (Deliberately NOT using the "gemini-flash-latest"
 * floating alias: Google can and does hot-swap what it points to,
 * which is exactly the kind of silent behavior change this app
 * shouldn't be exposed to. gemini-2.5-flash is multimodal — same model
 * works for both the text-only validation call and the chart image
 * analysis call below.)
 */

const DEFAULT_MODEL = "gemini-2.5-flash";
const DEFAULT_TIMEOUT_MS = 8000;

/**
 * Shared low-level call. `parts` is a Gemini "parts" array (text and/or
 * inlineData). Returns { ok:true, data:<parsedJSON> } on success, or
 * { ok:false, reason:<string> } on any failure — never throws.
 */
async function callGeminiRaw(parts, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ok: false, reason: "GEMINI_API_KEY not configured" };

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn("Gemini HTTP error:", res.status, errText.slice(0, 300));
      return { ok: false, reason: `Gemini HTTP ${res.status}` };
    }

    const json = await res.json();
    const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return { ok: false, reason: "Empty Gemini response" };

    try {
      return { ok: true, data: JSON.parse(raw) };
    } catch {
      return { ok: false, reason: "Unparseable Gemini response" };
    }
  } catch (err) {
    console.warn("Gemini call failed:", err.message);
    return { ok: false, reason: err.name === "AbortError" ? "Gemini timeout" : err.message };
  } finally {
    clearTimeout(timeout);
  }
}

// ---------------------------------------------------------------------
// 1) SIGNAL AI — validation layer (spec section 11)
// ---------------------------------------------------------------------
function buildValidationPrompt(context) {
  const { market, timeframe, price, scoreBuy, scoreSell, candidateDirection, adx, htfDirection, confirmations } =
    context;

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
  const result = await callGeminiRaw([{ text: buildValidationPrompt(context) }]);
  if (!result.ok) return { decision: null, reason: result.reason };

  const decision = result.data?.decision;
  if (decision !== "BUY" && decision !== "SELL" && decision !== "NO_TRADE") {
    return { decision: null, reason: "Invalid Gemini decision value" };
  }
  return { decision, reason: result.data.reason || null };
}

// ---------------------------------------------------------------------
// 2) CHART ANALYZER — visual analysis of an uploaded MT5 screenshot
// ---------------------------------------------------------------------
const CHART_ANALYSIS_PROMPT = `Tu es un analyste technique expert en trading (Forex/métaux), spécialisé en
lecture de graphiques et en Smart Money Concepts. On te fournit une capture
d'écran d'un graphique MetaTrader 5 (MT5).

Étudie uniquement ce qui est réellement visible sur l'image : bougies,
étiquettes de symbole/timeframe si affichées, structure du marché, tendance,
supports/résistances, zones de demande/offre, momentum, cassures,
retournements, Order Blocks, Fair Value Gaps, Liquidity Sweeps, BOS, CHoCH,
et toute autre configuration technique pertinente que tu identifies. Utilise
ton expertise pour repérer la meilleure configuration visible, sans te
limiter à une liste figée d'indicateurs.

D'abord, évalue la qualité de l'image : est-elle assez nette, assez cadrée,
avec assez de bougies visibles pour une analyse fiable ?

Réponds UNIQUEMENT avec un JSON de cette forme exacte, sans aucun texte
autour :

{
  "imageQuality": "ok" | "insufficient",
  "qualityMessage": "courte explication si insufficient, sinon chaîne vide",
  "market": "symbole détecté si visible, sinon null",
  "timeframeDetected": "timeframe détecté si visible sur l'image, sinon null",
  "trend": "courte description de la tendance (ex: haussière, baissière, range)",
  "recommendedTimeframe": "M15" | "M30" | "H1",
  "signal": "BUY" | "SELL" | "NO_TRADE",
  "confidence": 0,
  "reasons": ["raison courte 1", "raison courte 2", "raison courte 3"]
}

Règles :
- Si "imageQuality" est "insufficient", mets "signal" à "NO_TRADE", "confidence" à 0,
  "reasons" à un tableau vide, et explique brièvement dans "qualityMessage" ce qui manque
  (flou, trop coupé, pas assez de bougies visibles, etc.).
- "recommendedTimeframe" est ta recommandation pour de meilleures analyses futures
  (M15 par défaut, mais recommande M30 ou H1 si la situation du graphique s'y prête mieux) —
  ce n'est pas nécessairement le timeframe détecté sur l'image.
- "reasons" doit contenir au maximum 4 raisons, chacune courte et précise (pas de phrases longues).
- "confidence" est un entier de 0 à 100 représentant la force des confirmations visuelles,
  pas une promesse de résultat.`;

export async function callGeminiChartAnalysis({ base64Image, mimeType }) {
  const parts = [{ text: CHART_ANALYSIS_PROMPT }, { inlineData: { mimeType, data: base64Image } }];
  const result = await callGeminiRaw(parts, { timeoutMs: 20000 }); // vision calls run slower than text-only
  if (!result.ok) return { ok: false, reason: result.reason };

  const d = result.data || {};
  if (d.imageQuality !== "ok" && d.imageQuality !== "insufficient") {
    return { ok: false, reason: "Invalid Gemini chart-analysis response" };
  }
  if (d.imageQuality === "ok" && d.signal !== "BUY" && d.signal !== "SELL" && d.signal !== "NO_TRADE") {
    return { ok: false, reason: "Invalid Gemini signal value" };
  }

  return {
    ok: true,
    imageQuality: d.imageQuality,
    qualityMessage: d.qualityMessage || null,
    market: d.market || null,
    timeframeDetected: d.timeframeDetected || null,
    trend: d.trend || null,
    recommendedTimeframe: d.recommendedTimeframe || "M15",
    signal: d.imageQuality === "insufficient" ? "NO_TRADE" : d.signal,
    confidence: typeof d.confidence === "number" ? Math.max(0, Math.min(100, Math.round(d.confidence))) : null,
    reasons: Array.isArray(d.reasons) ? d.reasons.slice(0, 4) : [],
  };
}
