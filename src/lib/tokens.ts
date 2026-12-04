// Tokens shown on the price board, keyed by CoinGecko coin id.
export const BOARD_TOKENS = [
  { id: "usd-coin", symbol: "USDC", name: "USD Coin" },
  { id: "solana", symbol: "SOL", name: "Solana" },
  { id: "tether", symbol: "USDT", name: "Tether" },
  { id: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter" },
  { id: "jito-governance-token", symbol: "JTO", name: "Jito" },
  { id: "pyth-network", symbol: "PYTH", name: "Pyth Network" },
  { id: "bonk", symbol: "BONK", name: "Bonk" },
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum" },
] as const;
