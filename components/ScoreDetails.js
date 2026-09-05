/**
 * Barème V5 sur 100 points, 7 critères. Montre le score réel, le
 * niveau (fort/moyen/aucun), le nombre de critères confirmés, et le
 * détail de chaque critère -- jamais transformé en fausse promesse de
 * réussite.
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

function tierLabel(tier) {
  if (tier === "fort") return "Signal fort";
  if (tier === "moyen") return "Signal moyen";
  return "Aucun signal";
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

  const { tier = "aucun", score = 0, okCount = 0, gemini, breakdown = [], signal: direction } = signal;
  const tierClass = tier === "fort" ? "buy" : tier === "moyen" ? "" : "sell";
  const dirClass = direction === "BUY" ? "buy" : direction === "SELL" ? "sell" : "";
  const dirLabel = direction === "NO TRADE" || !direction ? "--" : direction;

  return (
    <div className="card score-details">
      <div className="card-label">Score breakdown</div>

      <div className="score-row">
        <div className="score-col">
          <span className="label">Direction</span>
          <span className={"value " + dirClass}>{dirLabel}</span>
        </div>
        <div className="score-col">
          <span className="label">Niveau</span>
          <span className={"value " + tierClass}>{tierLabel(tier)}</span>
        </div>
        <div className="score-col">
          <span className="label">Score</span>
          <span className="value">{score}/100</span>
        </div>
      </div>

      <div className="score-row" style={{ marginTop: 10 }}>
        <div className="score-col">
          <span className="label">Critères confirmés</span>
          <span className="value">{okCount}/7</span>
        </div>
      </div>

      <div className="bar-track">
        <div className={"bar-fill " + (score > 80 ? "high" : score >= 60 ? "" : "low")} style={{ width: `${Math.min(score, 100)}%` }} />
      </div>

      <div className="signal-grid" style={{ marginTop: 14 }}>
        <div className="signal-item wide">
          <span className="label">Gemini</span>
          <GeminiBadge gemini={gemini} />
        </div>
      </div>

      {breakdown.length > 0 && (
        <div className="v5-breakdown">
          {breakdown.map((b, i) => (
            <div key={i} className={"v5-breakdown-row" + (b.ok ? " ok" : "")}>
              <div className="v5-breakdown-head">
                <span className="v5-breakdown-label">{b.label}</span>
                <span className="v5-breakdown-points">{b.points}/{b.max}</span>
              </div>
              <div className="v5-breakdown-detail">{b.detail}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
