import Link from "next/link";
import Logo from "./Logo";

export default function Header({ active = "signals" }) {
  return (
    <header className="header">
      <div className="header-brand-row">
        <Logo size={40} className="header-logo" />
        <div>
          <div className="brand">
            DONSXD <span className="brand-accent">MT5 AI</span>
          </div>
          <div className="tagline status-line">
            <span className="status-dot" /> SYSTEM ONLINE · Twelve Data
          </div>
        </div>
      </div>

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
