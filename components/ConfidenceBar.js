function bracket(score) {
  if (typeof score !== "number") return "neutral";
  if (score >= 70) return "high";
  if (score >= 40) return "mid";
  return "low";
}

export default function ConfidenceBar({ score }) {
  const value = typeof score === "number" ? score : 0;
  const cls = bracket(score);
  return (
    <div className="card">
      <div className="confidence-head">
        <div className="card-label">Confidence score</div>
        <div className={"confidence-value " + cls}>{typeof score === "number" ? `${score}/100` : "--/100"}</div>
      </div>
      <div className="bar-track">
        <div className={"bar-fill " + cls} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
