/**
 * Fixed market list — matches the original DONSXD TRADE BOT list exactly,
 * plus XAG/USD as the single deliberate addition.
 * Do not add more symbols here without an explicit request.
 */
export const MT5_COMMON_SYMBOLS = [
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
  "USD/CHF",
  "AUD/USD",
  "USD/CAD",
  "NZD/USD",
  "XAU/USD",
  "XAG/USD",
];

/**
 * Twelve Data's /forex_pairs endpoint does not reliably list metals
 * (XAU/USD, XAG/USD) even though /time_series and /price both support
 * them. This fallback guarantees every symbol in MT5_COMMON_SYMBOLS is
 * always shown in the market selector, whether or not it came back from
 * /forex_pairs.
 */
export const MT5_SYMBOL_FALLBACK = {
  "EUR/USD": { symbol: "EUR/USD", base: "Euro", quote: "US Dollar", group: "Major" },
  "GBP/USD": { symbol: "GBP/USD", base: "British Pound", quote: "US Dollar", group: "Major" },
  "USD/JPY": { symbol: "USD/JPY", base: "US Dollar", quote: "Japanese Yen", group: "Major" },
  "USD/CHF": { symbol: "USD/CHF", base: "US Dollar", quote: "Swiss Franc", group: "Major" },
  "AUD/USD": { symbol: "AUD/USD", base: "Australian Dollar", quote: "US Dollar", group: "Major" },
  "USD/CAD": { symbol: "USD/CAD", base: "US Dollar", quote: "Canadian Dollar", group: "Major" },
  "NZD/USD": { symbol: "NZD/USD", base: "New Zealand Dollar", quote: "US Dollar", group: "Major" },
  "XAU/USD": { symbol: "XAU/USD", base: "Gold", quote: "US Dollar", group: "Metal" },
  "XAG/USD": { symbol: "XAG/USD", base: "Silver", quote: "US Dollar", group: "Metal" },
};
