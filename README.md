# OyeChain

**Price in naira. Get paid in any Solana token.**

A merchant makes a payment link in naira, say ₦5,000 for jollof rice. The customer opens it on their phone and pays with whatever they hold: SOL, BONK, JUP, WIF, or almost any Solana token. The merchant receives the exact amount in USDC, settled on Solana mainnet in seconds.

**Live app:** https://oyechain.vercel.app · MIT licensed

Data by [CoinGecko API](https://www.coingecko.com/en/api). Built for the CoinGecko API hackathon on Solana, Consumer Apps track.

## Why

Nigerians think in naira, but crypto wallets show dollars and token amounts. Asking a customer to "send 3.69 USDC" means they need USDC. OyeChain lets the customer pay with what they already have, and the merchant still gets a stable amount.

## How it works

1. **Merchant** enters a naira amount and their wallet address. OyeChain locks the USDC amount at CoinGecko's live USDC/NGN market rate and shows a QR code and a shareable link.
2. **Customer** opens the link and connects a wallet. OyeChain reads their balances and values every token in naira using CoinGecko's onchain token data, which covers long-tail tokens with a DEX pool, not just listed coins.
3. The customer picks a token. OyeChain builds **one transaction** that:
   - swaps the token to USDC through Jupiter, a little more than needed, into the customer's own wallet, then
   - transfers the **exact** USDC amount to the merchant, tagged with a Solana Pay reference key.

   If the swap comes up short, the transfer fails and the whole transaction reverts, so the merchant is never underpaid. Leftover USDC stays with the customer.
4. Both screens watch the reference key onchain and turn green when the payment lands.

### Where CoinGecko data is used

| Feature | Endpoint |
|---|---|
| Naira price board | `/simple/price` (`vs_currencies=ngn,usd`) |
| USDC/NGN rate locked into each link | `/simple/price` (`usd-coin`) |
| Naira value of any wallet token, logos, liquidity warnings | `/onchain/networks/solana/tokens/multi/{addresses}` |
| NGN per USD | `/exchange_rates` |
| First guess for swap size, "market value" shown before paying | onchain token price |

### About the naira rate

CoinGecko's NGN figure is a **market rate**. P2P desk and exchange rates in Nigeria are often different. The app labels every naira figure that way and doesn't claim otherwise.

## Run it

Requires Node 20+.

```bash
git clone https://github.com/ibnmarzuk/OyeChain.git
cd OyeChain
cp .env.example .env.local   # add your keys, see below
npm install
npm run dev                  # http://localhost:3000
```

| Variable | Needed | Where to get it |
|---|---|---|
| `COINGECKO_API_KEY` | yes | Demo (free) or Pro key: https://www.coingecko.com/en/api/pricing. The plan is detected automatically; set `COINGECKO_API_PLAN` to `demo` or `pro` to pin it. |
| `JUPITER_API_KEY` | recommended | Free key: https://developers.jup.ag/portal |
| `SOLANA_RPC_URL` | recommended | Any mainnet RPC, e.g. a free Helius endpoint |

To try a real payment you need two wallets, one for the merchant and one for the customer, and a few naira worth of any token plus a little SOL for fees in the customer wallet.

```bash
npm test          # unit tests: amounts, links, transaction building, verification
npm run test:live # real CoinGecko + Jupiter + mainnet simulation (needs COINGECKO_API_KEY; signs nothing)
npm run lint
npm run build
```

## Security

- API keys are read **only on the server** (`server-only` modules). The browser never talks to CoinGecko, Jupiter or the RPC directly.
- `.env*` files are gitignored. Never commit a key.
- Payment links carry no secrets. The merchant's page verifies payment onchain against its **own** copy of the link, so a customer editing their link can't fake a payment.
- Every transaction is simulated on the server before the wallet is asked to sign.

## Stack

Next.js 16 (App Router), Tailwind, `@solana/web3.js`, `@solana/spl-token`, Solana wallet adapter, Jupiter Swap API v2 (`/build`), CoinGecko API.

## Free test mode (devnet)

Set `NEXT_PUBLIC_SOLANA_NETWORK=devnet` (and redeploy) to run the whole flow with free test tokens: devnet RPC, Circle's devnet USDC, devnet Solscan links and a "Test mode" banner. Swaps are off in this mode because Jupiter has no devnet liquidity, so customers pay in devnet USDC; the swap path is covered by `npm run test:live` (mainnet simulation, signs nothing).

1. Switch your wallet to devnet (Phantom: Settings → Developer Settings → Testnet Mode → Solana Devnet).
2. Get devnet SOL for fees at https://faucet.solana.com and devnet USDC at https://faucet.circle.com (choose Solana Devnet).
3. Create a link with one wallet, pay it from another, and watch the merchant page turn to Paid.

`NEXT_PUBLIC_USDC_MINT` overrides the devnet USDC mint if you want to use your own test token. In devnet mode `SOLANA_RPC_URL` is ignored; set `SOLANA_DEVNET_RPC_URL` for a custom devnet RPC.
