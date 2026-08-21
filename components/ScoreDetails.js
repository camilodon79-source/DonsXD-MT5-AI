/**
 * Replaces the old "confidence %" bar. Per spec section 15: never turn
 * the score into a fake win-rate like "97.8%". Show the actual
 * confirmations instead — score_buy vs score_sell, ADX, HTF direction,
 * Gemini validation, and the list of indicators that fired.
 */
function GeminiBadge({ gemini }) {
  if (!gemini || gemini.decision == null) {
    return (
      <span className="gemini-badge unavailable">
        Indisponible — signal technique conservé
        {gemini?.reason && gemini.reason !== "Not evaluated" && (
          <span className="gemini-badge-reason"> ({gemini.reason})</span>
        )}
      </span>
    );
  }
  const cls = gemini.decision === "NO_TRADE" ? "none" : gemini.decision.toLowerCase();
  return <span className={"gemini-badge " + cls}>{gemini.decision.replace("_", " ")}</span>;
}

export default function ScoreDetails({ signal }) {
  if (!signal) {
    return (
      <div className="card">
        <div className="card-label">Score breakdown</div>
        <div className="history-empty">Run an analysis to see the score breakdown.</div>
      </div>
    );
  }

  const { scoreBuy = 0, scoreSell = 0, maxScore = 0, confirmationsCount = 0, adx, htfDirection, gemini, confirmations = [] } = signal;
  const totalForBars = Math.max(scoreBuy + scoreSell, 1);

  return (
    <div className="card score-details">
      <div className="card-label">Score breakdown</div>

      <div className="score-row">
        <div className="score-col">
          <span className="label">Score BUY</span>
          <span className="value buy">{scoreBuy}</span>
        </div>
        <div className="score-col">
          <span className="label">Score SELL</span>
          <span className="value sell">{scoreSell}</span>
        </div>
        <div className="score-col">
          <span className="label">Max reached</span>
          <span className="value">{maxScore}</span>
        </div>
      </div>

      <div className="bar-track dual">
        <div className="bar-fill high" style={{ width: `${(scoreBuy / totalForBars) * 100}%` }} />
        <div className="bar-fill low" style={{ width: `${(scoreSell / totalForBars) * 100}%` }} />
      </div>

      <div className="signal-grid" style={{ marginTop: 14 }}>
        <div className="signal-item">
          <span className="label">Confirmations</span>
          <span className="value">{confirmationsCount}</span>
        </div>
        <div className="signal-item">
          <span className="label">ADX (14)</span>
          <span className="value">{typeof adx === "number" ? adx.toFixed(1) : "--"}</span>
        </div>
        <div className="signal-item">
          <span className="label">HTF direction</span>
          <span className={"value " + (htfDirection === "BUY" ? "buy" : htfDirection === "SELL" ? "sell" : "")}>
            {htfDirection || "n/a"}
          </span>
        </div>
        <div className="signal-item">
          <span className="label">Gemini</span>
          <GeminiBadge gemini={gemini} />
        </div>
      </div>

      {confirmations.length > 0 && (
        <div className="confirmations-list">
          {confirmations.map((c, i) => (
            <span key={i} className={"confirmation-chip " + (c.includes("BUY") ? "buy" : "sell")}>
              {c}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
