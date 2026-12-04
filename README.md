# OyeChain

Live crypto prices in naira, plus USDC payment requests priced in naira that settle on Solana.

Built for the CoinGecko API hackathon on Solana (Consumer Apps track).

Data by [CoinGecko API](https://www.coingecko.com/en/api).

## Naira rate

Naira prices come from CoinGecko's `ngn` quote, which is a market rate. P2P desk and exchange rates in Nigeria are often different, and the app labels the rate as such.

## Run locally

```bash
cp .env.example .env.local   # then paste your CoinGecko API key
npm install
npm run dev
```

The CoinGecko key is read only on the server (`src/lib/coingecko.ts` imports `server-only`), so it never ships to the browser. `.env.local` is gitignored. Never commit a key.

## Status

- [x] Naira price board (CoinGecko `/simple/price`, cached 60s)
- [ ] USDC payment request priced in naira (Solana Pay, mainnet)
- [ ] Payment confirmation onchain
