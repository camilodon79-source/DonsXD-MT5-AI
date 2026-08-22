import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import Header from "../components/Header";
import Logo from "../components/Logo";

const MAX_FILE_BYTES = 6 * 1024 * 1024; // ~6MB raw file, comfortably under the 8mb API body limit once base64-encoded

const ANALYZE_PHASES = [
  "Analyse du graphique…",
  "Détection du marché…",
  "Analyse de la tendance…",
  "Vérification des confirmations…",
  "Finalisation du signal…",
];

function SignalBadge({ signal }) {
  const cls = signal === "BUY" ? "buy" : signal === "SELL" ? "sell" : "none";
  const emoji = signal === "BUY" ? "🟢" : signal === "SELL" ? "🔴" : "⚪";
  return (
    <div className={"signal-badge " + cls}>
      <span>
        {emoji} {signal === "NO_TRADE" ? "NO TRADE" : signal}
      </span>
    </div>
  );
}

function AnalyzingState() {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setPhase((p) => (p + 1) % ANALYZE_PHASES.length), 1400);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="chart-analyzing">
      <div className="chart-scan-logo">
        <Logo size={72} />
        <span className="chart-scan-line" />
      </div>
      <div className="chart-analyzing-text">{ANALYZE_PHASES[phase]}</div>
    </div>
  );
}

export default function ChartAnalyzer() {
  const fileInputRef = useRef(null);
  const [imageDataUrl, setImageDataUrl] = useState(null);
  const [fileName, setFileName] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Format non supporté — utilise une image PNG, JPEG ou WebP.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("Image trop volumineuse (max ~6 Mo).");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(reader.result);
      setFileName(file.name);
    };
    reader.onerror = () => setError("Impossible de lire cette image.");
    reader.readAsDataURL(file);
  }

  function resetImage() {
    setImageDataUrl(null);
    setFileName(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleAnalyze() {
    if (!imageDataUrl) return;
    setAnalyzing(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/chart-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: imageDataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analyse impossible.");
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="page">
      <Head>
        <title>Chart Analyzer — DONSXD MT5 AI</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </Head>

      <div className="app">
        <Header active="chart" />

        <main className="app-shell">
          <div className="col">
            <div className="card chart-tip">
              <span>💡 M15 conseillé pour de meilleures analyses.</span>
              <span className="chart-tip-sub">Utilisez une image claire avec suffisamment de bougies visibles.</span>
            </div>

            <div className="card">
              <div className="card-label">Capture du graphique</div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="chart-file-input"
                id="chart-file-input"
              />

              {!imageDataUrl && (
                <label htmlFor="chart-file-input" className="chart-upload-zone">
                  <span className="dx-watermark" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/logo-dx.png" alt="" />
                  </span>
                  <span className="chart-upload-icon">＋</span>
                  <span>Importer une image</span>
                </label>
              )}

              {imageDataUrl && (
                <div className="chart-preview-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageDataUrl} alt="Capture du graphique" className="chart-preview-img" />
                  <button type="button" className="chart-change-btn" onClick={resetImage}>
                    Changer d’image
                  </button>
                </div>
              )}

              {fileName && <div className="chart-filename">{fileName}</div>}

              <button className="analyze-btn" onClick={handleAnalyze} disabled={!imageDataUrl || analyzing}>
                {analyzing ? "ANALYZING…" : "ANALYSER LE GRAPHIQUE"}
              </button>
              {error && <div className="error-text">{error}</div>}
            </div>
          </div>

          <div className="col">
            <div className="card signal-card">
              <div className="card-label">Résultat</div>

              {!result && !analyzing && <div className="history-empty">Importe une capture pour lancer l’analyse.</div>}
              {analyzing && <AnalyzingState />}

              {result && result.imageQuality === "insufficient" && (
                <div className="no-trade-reason chart-quality-msg">{result.qualityMessage}</div>
              )}

              {result && result.imageQuality === "ok" && (
                <>
                  <div className="result-brand">
                    <Logo size={22} ring={false} />
                    <div>
                      <div className="result-brand-name">DONSXD MT5 AI</div>
                      <div className="result-brand-sub">Analyse terminée</div>
                    </div>
                  </div>

                  {/* 1. Infos du graphique */}
                  <div className="chart-section-label">Infos du graphique</div>
                  <div className="signal-grid">
                    <div className="signal-item">
                      <span className="label">Marché détecté</span>
                      <span className="value">{result.market || "Non détecté"}</span>
                    </div>
                    <div className="signal-item">
                      <span className="label">Timeframe détecté</span>
                      <span className="value">{result.timeframeDetected || "Non détecté"}</span>
                    </div>
                    <div className="signal-item wide">
                      <span className="label">Prix / infos visibles</span>
                      <span className="value">{result.priceInfo || "Non détecté"}</span>
                    </div>
                  </div>

                  {/* 2. Signal */}
                  <div className="chart-section-label chart-section-spaced">Signal</div>
                  <SignalBadge signal={result.signal} />
                  <div className="signal-grid">
                    <div className="signal-item">
                      <span className="label">Confiance</span>
                      <span className="value">{typeof result.confidence === "number" ? `${result.confidence}%` : "--"}</span>
                    </div>
                    <div className="signal-item">
                      <span className="label">Timeframe conseillé</span>
                      <span className="value">{result.recommendedTimeframe || "--"}</span>
                    </div>
                  </div>

                  {/* 3. Raisons principales */}
                  {result.reasons?.length > 0 && (
                    <>
                      <div className="chart-section-label chart-section-spaced">Raisons principales</div>
                      <ul className="chart-reasons-list">
                        {result.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </main>

        <footer className="footer-note">
          <div className="footer-brand">
            <Logo size={20} ring={false} sheen={false} />
            <span>
              DONSXD MT5 AI <span className="footer-brand-sub">· AI Trading Analysis</span>
            </span>
          </div>
          Chart Analyzer utilise Gemini pour lire visuellement ta capture MT5 (structure, zones, Smart Money
          Concepts). Analyse heuristique basée sur l’image fournie — aucune garantie de résultat. Ne constitue pas un
          conseil en investissement.
        </footer>
      </div>
    </div>
  );
}
