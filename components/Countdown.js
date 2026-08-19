export default function Countdown({ seconds, total }) {
  const fraction = total > 0 ? 1 - seconds / total : 0;
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - fraction);
  const mm = Math.floor(seconds / 60);
  const ss = seconds % 60;
  const display = total >= 60 ? `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${String(seconds).padStart(2, "0")}s`;

  return (
    <div className="card countdown-card">
      <div className="card-label">Result in</div>
      <div className="ring-wrap">
        <svg viewBox="0 0 120 120" width="120" height="120" className="ring-svg">
          <circle cx="60" cy="60" r="54" className="ring-track" />
          <circle
            cx="60"
            cy="60"
            r="54"
            className="ring-progress"
            style={{ strokeDasharray: circumference, strokeDashoffset: offset }}
          />
        </svg>
        <div className="ring-center">{display}</div>
      </div>
    </div>
  );
}
