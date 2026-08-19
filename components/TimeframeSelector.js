export default function TimeframeSelector({ timeframes, value, onChange, disabled }) {
  return (
    <div className="card">
      <div className="card-label">Timeframe</div>
      <div className="tf-grid">
        {timeframes.map((tf) => (
          <button
            key={tf.value}
            type="button"
            className={"tf-btn" + (tf.value === value.value ? " active" : "")}
            onClick={() => onChange(tf)}
            disabled={disabled}
          >
            {tf.label}
          </button>
        ))}
      </div>
    </div>
  );
}
