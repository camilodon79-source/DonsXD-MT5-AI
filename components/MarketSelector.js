import { useEffect, useRef, useState } from "react";

const CCY_FLAG = {
  EUR: "🇪🇺",
  USD: "🇺🇸",
  GBP: "🇬🇧",
  JPY: "🇯🇵",
  CHF: "🇨🇭",
  AUD: "🇦🇺",
  CAD: "🇨🇦",
  NZD: "🇳🇿",
};
const CRYPTO_ICON = { BTC: "🟠", ETH: "🔷", LTC: "⚪", XRP: "⚫" };
const METAL_ICON = { XAU: "🥇", XAG: "🥈" };
const INDEX_SYMBOLS = new Set(["SPX", "NDX", "DJI"]);

function marketIcons(symbol) {
  if (INDEX_SYMBOLS.has(symbol)) return { left: "📈", right: "" };
  const [base, quote] = symbol.split("/");
  return {
    left: METAL_ICON[base] || CRYPTO_ICON[base] || CCY_FLAG[base] || "",
    right: METAL_ICON[quote] || CRYPTO_ICON[quote] || CCY_FLAG[quote] || "",
  };
}

export default function MarketSelector({ markets, loading, error, value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const selected = markets.find((m) => m.symbol === value);

  return (
    <div className="card">
      <div className="card-label">Market</div>
      {loading ? (
        <div className="skeleton" />
      ) : error ? (
        <div className="error-text">{error}</div>
      ) : (
        <div className="market-select" ref={rootRef}>
          <button
            type="button"
            className={"market-select-trigger" + (open ? " open" : "")}
            onClick={() => !disabled && setOpen((o) => !o)}
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={open}
          >
            {selected && (
              <span className="market-flags">
                {marketIcons(selected.symbol).left} {marketIcons(selected.symbol).right}
              </span>
            )}
            <span className="market-symbol">{selected ? selected.symbol : "Sélectionner un marché"}</span>
            <span className={"market-chevron" + (open ? " open" : "")}>▾</span>
          </button>

          <div className={"market-select-panel" + (open ? " open" : "")} role="listbox">
            <div className="market-select-scroll">
              {markets.map((m) => {
                const { left, right } = marketIcons(m.symbol);
                const isSelected = m.symbol === value;
                return (
                  <button
                    type="button"
                    key={m.symbol}
                    role="option"
                    aria-selected={isSelected}
                    className={"market-option" + (isSelected ? " selected" : "")}
                    onClick={() => {
                      onChange(m.symbol);
                      setOpen(false);
                    }}
                  >
                    <span className="market-flags">
                      {left} {right}
                    </span>
                    <span className="market-symbol">{m.symbol}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
