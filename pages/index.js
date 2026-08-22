import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import Header from "../components/Header";
import Logo from "../components/Logo";
import MarketSelector from "../components/MarketSelector";
import TimeframeSelector from "../components/TimeframeSelector";
import SignalCard from "../components/SignalCard";
import ScoreDetails from "../components/ScoreDetails";
import Countdown from "../components/Countdown";
import SignalHistory from "../components/SignalHistory";

const TIMEFRAMES = [
  { label: "1 MIN", value: "1min", seconds: 60 },
  { label: "5 MIN", value: "5min", seconds: 300 },
  { label: "15 MIN", value: "15min", seconds: 900 },
  { label: "30 MIN", value: "30min", seconds: 1800 },
  { label: "1 HOUR", value: "1h", seconds: 3600 },
];

const HISTORY_KEY = "donsxd-mt5-ai-history";

export default function Home() {
  const [markets, setMarkets] = useState([]);
  const [marketsLoading, setMarketsLoading] = useState(true);
  const [marketsError, setMarketsError] = useState(null);
  const [market, setMarket] = useState("EUR/USD");
  const [timeframe, setTimeframe] = useState(TIMEFRAMES[1]);
  const [signal, setSignal] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [history, setHistory] = useState([]);
  const countdownRef = useRef(null);
  const endTimeRef = useRef(null);
  const pendingSignalRef = useRef(null);

  // Load market list from our own backend (which holds the Twelve Data key).
  useEffect(() => {
    fetch("/api/markets")
      .then((r) => r.json())
      .then((data) => {
        if (data.markets && data.markets.length) {
          setMarkets(data.markets);
          const hasEurUsd = data.markets.some((m) => m.symbol === "EUR/USD");
          setMarket(hasEurUsd ? "EUR/USD" : data.markets[0].symbol);
        } else {
          setMarketsError(data.error || "No markets returned by Twelve Data.");
        }
      })
      .catch((err) => setMarketsError(err.message))
      .finally(() => setMarketsLoading(false));

    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      setHistory(saved);
    } catch (e) {
      /* ignore malformed local storage */
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
  }, [history]);

  useEffect(() => () => clearInterval(countdownRef.current), []);

  // Background tabs get throttled or fully paused by mobile browsers, so a
  // naive "remaining -= 1 every 1000ms" interval drifts or freezes while
  // the app is backgrounded. Recomputing from a fixed end timestamp the
  // instant the tab/app comes back to the foreground fixes that.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") recomputeCountdown();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleVisibility);
    window.addEventListener("pageshow", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleVisibility);
      window.removeEventListener("pageshow", handleVisibility);
    };
  }, []);

  async function handleAnalyze() {
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: market, interval: timeframe.value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      setSignal(data);
      if (data.signal === "BUY" || data.signal === "SELL") {
        startCountdown(timeframe.seconds, data);
      }
    } catch (err) {
      setAnalyzeError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  function recomputeCountdown() {
    if (!endTimeRef.current) return;
    const remaining = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
    setSecondsLeft(remaining);
    if (remaining <= 0) {
      clearInterval(countdownRef.current);
      const pending = pendingSignalRef.current;
      endTimeRef.current = null;
      pendingSignalRef.current = null;
      if (pending) verifyResult(pending);
    }
  }

  function startCountdown(totalSeconds, signalData) {
    clearInterval(countdownRef.current);
    endTimeRef.current = Date.now() + totalSeconds * 1000;
    pendingSignalRef.current = signalData;
    recomputeCountdown();
    countdownRef.current = setInterval(recomputeCountdown, 1000);
  }

  async function verifyResult(signalData) {
    const baseEntry = {
      time: new Date(signalData.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      market: signalData.market,
      timeframe: timeframe.label,
      signal: signalData.signal,
      score: signalData.maxScore,
    };
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: signalData.market,
          direction: signalData.signal,
          entryPrice: signalData.entryPrice,
        }),
      });
      const data = await res.json();
      setHistory((h) => [{ ...baseEntry, result: res.ok ? data.result : "UNKNOWN" }, ...h]);
    } catch (err) {
      setHistory((h) => [{ ...baseEntry, result: "UNKNOWN" }, ...h]);
    } finally {
      setSignal(null);
      setSecondsLeft(0);
    }
  }

  const locked = analyzing || secondsLeft > 0;

  return (
    <div className="page">
      <Head>
        <title>DONSXD MT5 AI</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </Head>

      <div className="app">
        <Header active="signals" />
        <main className="app-shell">
          <div className="col">
            <MarketSelector
              markets={markets}
              loading={marketsLoading}
              error={marketsError}
              value={market}
              onChange={setMarket}
              disabled={locked}
            />
            <TimeframeSelector timeframes={TIMEFRAMES} value={timeframe} onChange={setTimeframe} disabled={locked} />

            <button className="analyze-btn" onClick={handleAnalyze} disabled={locked || marketsLoading}>
              {analyzing ? "ANALYZING…" : secondsLeft > 0 ? "WAITING FOR RESULT" : "ANALYZE MARKET"}
            </button>
            {analyzeError && <div className="error-text">{analyzeError}</div>}
            {secondsLeft > 0 && <Countdown seconds={secondsLeft} total={timeframe.seconds} />}
          </div>

          <div className="col">
            <SignalCard signal={signal} market={market} timeframe={timeframe} />
            <ScoreDetails signal={signal} />
            <SignalHistory history={history} />
          </div>
        </main>

        <footer className="footer-note">
          <div className="footer-brand">
            <Logo size={20} ring={false} sheen={false} />
            <span>
              DONSXD MT5 AI <span className="footer-brand-sub">· AI Trading Analysis</span>
            </span>
          </div>
          Outil d’analyse technique automatisée (indicateurs classiques, Smart Money Concepts, zones/niveaux, filtre
          ADX, confirmation multi-timeframe, validation Gemini). Score heuristique — aucune garantie de résultat. Ne
          constitue pas un conseil en investissement.
        </footer>
      </div>
    </div>
  );
}
