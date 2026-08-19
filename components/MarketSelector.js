export default function MarketSelector({ markets, loading, error, value, onChange, disabled }) {
  return (
    <div className="card">
      <div className="card-label">Market</div>
      {loading ? (
        <div className="skeleton" />
      ) : error ? (
        <div className="error-text">{error}</div>
      ) : (
        <div className="select-wrap">
          <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
            {markets.map((m) => (
              <option key={m.symbol} value={m.symbol}>
                {m.symbol}
              </option>
            ))}
          </select>
          <span className="chevron">▾</span>
        </div>
      )}
    </div>
  );
}
