export default function ConfidenceBar({ score }) {
  const value = typeof score === "number" ? score : 0;
  return (
    <div className="card">
      <div className="confidence-head">
        <div className="card-label">Confidence score</div>
        <div className="confidence-value">{typeof score === "number" ? `${score}/100` : "--/100"}</div>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
