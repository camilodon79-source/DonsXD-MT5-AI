function ArrowUp() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="arrow">
      <path d="M12 19V5M12 5l-6 6M12 5l6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ArrowDown() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="arrow">
      <path d="M12 5v14M12 19l-6-6M12 19l6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function SignalCard({ signal, market, timeframe }) {
  const dir = signal?.signal;
  const stateClass = dir === "BUY" ? "buy" : dir === "SELL" ? "sell" : dir === "NO TRADE" ? "none" : "idle";

  return (
    <div className="card signal-card">
      <div className="card-label">Active signal</div>
      <div className={"signal-badge " + stateClass} key={stateClass}>
        {dir === "BUY" && <ArrowUp />}
        {dir === "SELL" && <ArrowDown />}
        <span>{dir || "NO TRADE"}</span>
      </div>
      {dir === "NO TRADE" && signal?.reason && <div className="no-trade-reason">{signal.reason}</div>}
      <div className="signal-grid">
        <div className="signal-item">
          <span className="label">Market</span>
          <span className="value">{signal?.market || market}</span>
        </div>
        <div className="signal-item">
          <span className="label">Timeframe</span>
          <span className="value">{timeframe.label}</span>
        </div>
        <div className="signal-item">
          <span className="label">Signal</span>
          <span className={"value " + (dir === "NO TRADE" ? "none" : stateClass)}>{dir || "--"}</span>
        </div>
        <div className="signal-item">
          <span className="label">Entry price</span>
          <span className="value">{signal?.entryPrice ?? "--"}</span>
        </div>
        <div className="signal-item">
          <span className="label">Source des données</span>
          <span className={"value data-source " + (signal?.dataSource || "")}>
            {signal?.dataSource === "exness" ? "Exness MT5" : signal?.dataSource === "twelvedata" ? "Twelve Data" : "--"}
          </span>
        </div>
        <div className="signal-item wide">
          <span className="label">Signal time</span>
          <span className="value">{signal ? new Date(signal.timestamp).toLocaleTimeString() : "--:--:--"}</span>
        </div>
      </div>
    </div>
  );
}
