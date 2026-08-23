/**
 * Fixed market list — the original 9 (DONSXD TRADE BOT list + XAG/USD),
 * plus 9 additional cross pairs added afterward. 18 markets total.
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
  "GBP/JPY",
  "AUD/JPY",
  "NZD/JPY",
  "EUR/GBP",
  "EUR/CHF",
  "AUD/NZD",
  "CAD/CHF",
  "NZD/CHF",
  "GBP/CHF",
  "BTC/USD",
  "BTC/JPY",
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
  "GBP/JPY": { symbol: "GBP/JPY", base: "British Pound", quote: "Japanese Yen", group: "Cross" },
  "AUD/JPY": { symbol: "AUD/JPY", base: "Australian Dollar", quote: "Japanese Yen", group: "Cross" },
  "NZD/JPY": { symbol: "NZD/JPY", base: "New Zealand Dollar", quote: "Japanese Yen", group: "Cross" },
  "EUR/GBP": { symbol: "EUR/GBP", base: "Euro", quote: "British Pound", group: "Cross" },
  "EUR/CHF": { symbol: "EUR/CHF", base: "Euro", quote: "Swiss Franc", group: "Cross" },
  "AUD/NZD": { symbol: "AUD/NZD", base: "Australian Dollar", quote: "New Zealand Dollar", group: "Cross" },
  "CAD/CHF": { symbol: "CAD/CHF", base: "Canadian Dollar", quote: "Swiss Franc", group: "Cross" },
  "NZD/CHF": { symbol: "NZD/CHF", base: "New Zealand Dollar", quote: "Swiss Franc", group: "Cross" },
  "GBP/CHF": { symbol: "GBP/CHF", base: "British Pound", quote: "Swiss Franc", group: "Cross" },
  "BTC/USD": { symbol: "BTC/USD", base: "Bitcoin", quote: "US Dollar", group: "Crypto" },
  "BTC/JPY": { symbol: "BTC/JPY", base: "Bitcoin", quote: "Japanese Yen", group: "Crypto" },
};
