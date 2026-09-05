/**
 * Gemini integration — SHARED by both features of this site:
 *   1) the SIGNAL AI validation layer (callGeminiValidation, spec section 11
 *      of the original DONSXD TRADE BOT port)
 *   2) the CHART ANALYZER (callGeminiChartAnalysis)
 * Both go through the same low-level callGeminiRaw() below — same client,
 * same auth, same error/timeout handling. Do not create a second, separate
 * Gemini integration for the Chart Analyzer.
 *
 * AUTH — August 2026: Google is migrating Gemini API keys from the old
 * "Standard" format (AIza...) to the new "Auth key" format (AQ...), bound
 * to a service account. Unrestricted Standard keys already stopped
 * working in June 2026, and ALL Standard keys are cut off in September
 * 2026. There is NO validation anywhere in this file (or anywhere else
 * in this project) that requires an "AIza" prefix — an AQ. key is not
 * rejected by our own code.
 *
 * A hand-rolled fetch() call against the raw REST endpoint was tried
 * first here and kept failing (401, then 404) specifically with AQ.
 * keys, matching a wave of reports from other developers hitting the
 * exact same thing in August 2026 on the raw endpoint. Google's own
 * current guidance is to use their official SDK and let it handle
 * auth, so that's what this file does now — @google/genai, which is
 * actively maintained by Google (new releases weekly) and is far more
 * likely to track whatever the AQ. key format actually expects than a
 * manually-built request. If this still fails after switching, the
 * `reason` string returned below (and the raw error logged server-side)
 * will contain whatever Google actually returned — check the Vercel
 * function logs for the full message when troubleshooting further.
 *
 * Model is configurable via GEMINI_MODEL — check
 * https://ai.google.dev/gemini-api/docs/models if the default below
 * ever starts 404ing. (Deliberately NOT using the "gemini-flash-latest"
 * floating alias: Google can hot-swap what it points to.)
 */
import { GoogleGenAI } from "@google/genai";

const DEFAULT_MODEL = "gemini-3.6-flash";
const DEFAULT_TIMEOUT_MS = 8000;

let cachedClient = null;
let cachedKey = null;

function getClient(apiKey) {
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

/**
 * Shared low-level call. `parts` is a Gemini "parts" array (text and/or
 * inlineData). Returns { ok:true, data:<parsedJSON> } on success, or
 * { ok:false, reason:<string> } on any failure — never throws.
 */
async function callGeminiRaw(parts, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ok: false, reason: "GEMINI_API_KEY not configured" };

  const ai = getClient(apiKey);
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;

  let timeoutHandle;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => reject(new Error("Gemini timeout")), timeoutMs);
  });

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: { temperature: 0, responseMimeType: "application/json" },
      }),
      timeoutPromise,
    ]);

    const raw = response?.text;
    if (!raw) return { ok: false, reason: "Empty Gemini response" };

    try {
      return { ok: true, data: JSON.parse(raw) };
    } catch {
      return { ok: false, reason: "Unparseable Gemini response" };
    }
  } catch (err) {
    const status = err?.status ?? err?.code ?? err?.response?.status ?? null;
    console.warn("Gemini call failed:", status ?? "", err.message, err?.stack ? "" : err);
    return { ok: false, reason: status ? `Gemini error ${status}: ${err.message}` : err.message };
  } finally {
    clearTimeout(timeoutHandle);
  }
}

// ---------------------------------------------------------------------
// 1) SIGNAL AI — validation layer (spec section 11)
// ---------------------------------------------------------------------
function buildValidationPrompt(context) {
  const { market, timeframe, price, candidateDirection, tier, score, okCount, breakdown } = context;
  const breakdownLines = (breakdown || [])
    .map((b) => `- ${b.label} : ${b.points}/${b.max} (${b.detail})`)
    .join("\n");

  return `Tu es une couche de validation pour un moteur de trading algorithmique déjà calculé.
Le moteur technique a déjà pris sa décision ci-dessous à partir d'un barème sur 100 points
(tendance EMA, RSI, MACD, support/résistance, chandelier, volatilité, multi-timeframe).
Ton rôle n'est PAS de recalculer un signal depuis zéro, mais de juger si ce signal technique
est cohérent et raisonnable.

Marché : ${market}
Timeframe : ${timeframe}
Prix actuel : ${price}
Direction candidate du moteur technique : ${candidateDirection}
Niveau du signal : ${tier} (score ${score}/100, ${okCount}/7 critères confirmés)

Détail du score :
${breakdownLines || "aucun détail disponible"}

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
étiquettes de symbole/timeframe/prix si affichées, structure du marché,
tendance, supports/résistances, zones de demande/offre, momentum, cassures,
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
  "market": "symbole détecté si visible sur l'image, sinon null",
  "timeframeDetected": "timeframe détecté si visible sur l'image (ex: M1, M5, M15, M30, H1, H4, D1), sinon null",
  "priceInfo": "prix actuel ou autre info de prix utile réellement visible sur l'image, sinon null",
  "trend": "courte description de la tendance (ex: haussière, baissière, range)",
  "recommendedTimeframe": "M5" | "M15" | "M30" | "H1",
  "signal": "BUY" | "SELL" | "NO_TRADE",
  "confidence": 0,
  "reasons": ["raison courte 1", "raison courte 2", "raison courte 3"]
}

Règles strictes :
- "timeframeDetected" est UNIQUEMENT ce que tu vois écrit/affiché sur l'image (ex: l'étiquette
  "M15" dans l'interface MT5). Ne le déduis JAMAIS de "recommendedTimeframe". Si aucun timeframe
  n'est lisible sur l'image, renvoie null — n'invente jamais une valeur par défaut.
- "market" et "priceInfo" suivent la même règle : uniquement ce qui est réellement lisible sur
  l'image, sinon null. Ne jamais deviner ou inventer une valeur plausible.
- "recommendedTimeframe" est indépendant de "timeframeDetected" : c'est ta recommandation du
  MEILLEUR timeframe pour agir sur ce signal, déduite de ton analyse (structure, volatilité,
  clarté du setup) — pas une valeur par défaut. Choisis M5, M15, M30 ou H1 selon ce qui est
  réellement le plus adapté ; ne mets pas systématiquement M15 par habitude.
- Si "imageQuality" est "insufficient", mets "signal" à "NO_TRADE", "confidence" à 0,
  "reasons" à un tableau vide, et explique brièvement dans "qualityMessage" ce qui manque
  (flou, trop coupé, pas assez de bougies visibles, etc.).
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
    priceInfo: d.priceInfo || null,
    trend: d.trend || null,
    recommendedTimeframe: d.recommendedTimeframe || null,
    signal: d.imageQuality === "insufficient" ? "NO_TRADE" : d.signal,
    confidence: typeof d.confidence === "number" ? Math.max(0, Math.min(100, Math.round(d.confidence))) : null,
    reasons: Array.isArray(d.reasons) ? d.reasons.slice(0, 4) : [],
  };
}
