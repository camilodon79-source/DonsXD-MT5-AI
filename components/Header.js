import Link from "next/link";

export default function Header({ active = "signals" }) {
  return (
    <header className="header">
      <div className="brand">
        DONSXD <span className="brand-accent">MT5 AI</span>
      </div>
      <div className="tagline">Forex signal engine · powered by Twelve Data</div>

      <nav className="nav-tabs">
        <Link href="/" className={"nav-tab" + (active === "signals" ? " active" : "")}>
          SIGNAL AI
        </Link>
        <Link href="/chart-analyzer" className={"nav-tab" + (active === "chart" ? " active" : "")}>
          CHART ANALYZER
        </Link>
      </nav>
    </header>
  );
}
