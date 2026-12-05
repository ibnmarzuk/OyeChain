# OyeChain

**Price in naira. Get paid in any Solana token.**

A merchant makes a payment link in naira, say ₦5,000 for jollof rice. The customer opens it on their phone and pays with whatever they hold: SOL, BONK, JUP, WIF, or almost any Solana token. The merchant receives the exact amount in USDC, settled on Solana mainnet in seconds.

**Live app:** https://oyechain.vercel.app · MIT licensed

Price data by [CoinGecko](https://www.coingecko.com/en/api). Built for the CoinGecko API hackathon on Solana, Consumer Apps track. Built from scratch during the hackathon: the first commit is 4 Dec 2026.

![OyeChain landing page: "Price it in naira. Get paid in crypto." next to a phone showing the payment screen](docs/screenshots/hero.jpg)

| Landing page | Create a link | Merchant QR | Customer pays |
|---|---|---|---|
| ![Landing page](docs/screenshots/landing.png) | ![Create a payment link in naira](docs/screenshots/create-link.png) | ![Merchant page with QR code](docs/screenshots/merchant-qr.png) | ![Customer payment page](docs/screenshots/customer-pay.png) |

## Design

A light, phone-first design used on every screen: a floating pill menu, one dark "Create a payment link" button, and a hero that shows the real payment screen on a phone drawn in CSS. Tokens appear with their official logos (SOL, USDC, USDT, BONK, JUP, WIF, JTO, PYTH, BTC, ETH), stored in [`public/tokens`](public/tokens) and sourced from the [Trust Wallet assets](https://github.com/trustwallet/assets) repository. Icons are inline SVG, with no emoji. Scrolling strips respect the reduced-motion setting.

## Who it's for

Nigerian freelancers, small sellers and creators who get paid in crypto but price their work in naira. Their customers often hold SOL or a meme coin, not USDC. OyeChain lets those customers pay with what they have, and the seller still gets the exact naira amount in a stable digital dollar.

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

## How CoinGecko API is used

CoinGecko data drives every number a user sees, and it decides whether a token is a sensible way to pay.

| Feature | Endpoint |
|---|---|
| Naira price board | `/simple/price` (`vs_currencies=ngn,usd`, 24h change) |
| USDC/NGN rate locked into each link | `/simple/price` (`usd-coin`) |
| NGN per USD, to value any token in naira | `/exchange_rates` |
| Naira value and logo of every token in the customer's wallet, including long-tail tokens with only a DEX pool | `/onchain/networks/solana/tokens/multi/{addresses}` |
| "Easy to swap" or "small market" check before paying, sized against the payment | onchain `total_reserve_in_usd` from the same call |
| Creator-control check for small tokens: can the creator freeze it or make more, and do 10 wallets hold most of it | `/onchain/networks/solana/tokens/{address}/info` (`freeze_authority`, `mint_authority`, `holders`) |
| First guess for swap size, and the "market value" shown before paying | onchain token price |

The token check is written for people new to crypto. It says "Easy to swap: about ₦3,494,844,000 of WIF is available to trade" or "Its creator can freeze this token, which could stop this payment from going through", never "liquidity" or "freeze authority". The merchant always receives USDC, so the check is there to protect the customer from a costly or failed swap. Logic: [`src/lib/token-check.ts`](src/lib/token-check.ts).

All CoinGecko calls run on the server, so the key never reaches the browser. Every screen that shows CoinGecko data says "Price data by CoinGecko" with a link back.

## How Solana is used

- **Wallets:** customers connect Phantom, Solflare or any Solana wallet-adapter wallet. OyeChain reads their SOL, SPL and Token-2022 balances from Solana RPC.
- **One atomic transaction per payment:** a Jupiter swap into the customer's own USDC account, then an exact SPL `transferChecked` of USDC to the merchant. If the swap comes up short, the transfer fails and the whole transaction reverts, so the merchant is never underpaid.
- **Solana Pay:** each payment carries a unique reference key. The merchant page shows two QR codes: a Solana Pay transfer request (`solana:<merchant>?amount=…&spl-token=<USDC>&reference=…`) that the scanners in Phantom, Solflare and other wallets accept, which pays in USDC, and a plain page link for phone cameras, where the customer can pick any token.
- **Verification onchain:** the merchant page finds the payment by its reference key and checks the amount, mint and recipient against its own copy of the link before it turns green.
- **Safety:** every transaction is simulated on the server before the wallet is asked to sign, and fits Solana's 1,232-byte limit by asking Jupiter for smaller routes when needed.
- **Free test mode:** a devnet build that uses Circle's devnet USDC. See below.

## About the naira rate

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

## Testing and verification

OyeChain includes automated checks for the core payment flow and developer workflow.

| Command | What it checks |
|---|---|
| `npm test` | Unit tests for payment amounts, payment links, transaction construction and payment verification |
| `npm run test:live` | Live integration checks against CoinGecko and Jupiter, including Solana mainnet transaction simulation |
| `npm run lint` | Code quality and linting checks |
| `npm run build` | Production build validation |

The live integration test simulates transactions against mainnet but does not sign or broadcast payments. It is intended to validate integration behaviour without moving funds.

These checks help contributors verify important parts of the payment flow before making changes and provide a starting point for extending test coverage as the project evolves.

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
