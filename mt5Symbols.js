export const MT5_COMMON_SYMBOLS = [
      // Majors
        "EUR/USD", "GBP/USD", "USD/JPY", "USD/CHF", "USD/CAD", "AUD/USD", "NZD/USD",
          // EUR crosses
            "EUR/GBP", "EUR/JPY", "EUR/CHF", "EUR/AUD", "EUR/CAD", "EUR/NZD",
              // GBP crosses
                "GBP/JPY", "GBP/CHF", "GBP/AUD", "GBP/CAD", "GBP/NZD",
                  // AUD / NZD / CAD / CHF crosses
                    "AUD/JPY", "AUD/CHF", "AUD/CAD", "AUD/NZD",
                      "CAD/JPY", "CHF/JPY", "NZD/JPY", "CAD/CHF", "NZD/CAD", "NZD/CHF",
                        // Precious metals (traded on virtually every MT5 account)
                          "XAU/USD", "XAG/USD",
                          ];

                          export const MT5_SYMBOL_FALLBACK = {
                            "XAU/USD": { symbol: "XAU/USD", base: "Gold", quote: "US Dollar", group: "Metal" },
                              "XAG/USD": { symbol: "XAG/USD", base: "Silver", quote: "US Dollar", group: "Metal" },
                              };
]