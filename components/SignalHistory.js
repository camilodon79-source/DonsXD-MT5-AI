export default function SignalHistory({ history }) {
  return (
    <div className="card">
      <div className="card-label">Signal history</div>
      {history.length === 0 ? (
        <div className="history-empty">No verified signals yet.</div>
      ) : (
        <div className="history-list">
          {history.slice(0, 15).map((h, i) => (
            <div className="history-row" key={i}>
              <span className="h-time">{h.time}</span>
              <span className="h-market">{h.market}</span>
              <span className="h-tf">{h.timeframe}</span>
              <span className={"h-tag " + (h.signal === "BUY" ? "buy" : "sell")}>{h.signal}</span>
              <span className="h-score">{h.score}/100</span>
              <span className={"h-result " + (h.result === "WIN" ? "win" : h.result === "LOSS" ? "loss" : "")}>
                {h.result}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
