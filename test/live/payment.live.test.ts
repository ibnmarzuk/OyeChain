// Live smoke test: real CoinGecko, real Jupiter, real mainnet simulation.
// Builds payment transactions for a public wallet and simulates them with
// sigVerify off. Nothing is signed or sent, so no funds move.
//
//   COINGECKO_API_KEY=... npm run test:live
//
// Optional: LIVE_PAYER (a wallet holding the tokens), LIVE_MINTS (comma list),
// JUPITER_API_KEY, SOLANA_RPC_URL.
import { Connection, Keypair, VersionedTransaction } from "@solana/web3.js";
import { describe, expect, it, vi } from "vitest";
import { ngnToUsdcBaseUnits } from "@/lib/amounts";
import { USDC_MINT, WSOL_MINT } from "@/lib/solana/constants";

vi.mock("next/cache", () => ({ cacheLife: () => {} }));

const TOKENS: Record<string, string> = {
  USDC: USDC_MINT,
  SOL: WSOL_MINT,
  BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  WIF: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
};
// A large public exchange wallet that holds all of the above.
const PAYER = process.env.LIVE_PAYER ?? "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
const NGN = 5000;
const pick = process.env.LIVE_MINTS?.split(",") ?? Object.keys(TOKENS);

describe.skipIf(!process.env.COINGECKO_API_KEY)("live payment", () => {
  it("CoinGecko returns USDC/NGN and NGN/USD rates", async () => {
    const { getUsdcNgnRate, getNgnPerUsd } = await import("@/lib/coingecko");
    const [usdcNgn, ngnUsd] = await Promise.all([getUsdcNgnRate(), getNgnPerUsd()]);
    console.log({ usdcNgn, ngnUsd });
    expect(usdcNgn).toBeGreaterThan(100);
    expect(Math.abs(usdcNgn / ngnUsd - 1)).toBeLessThan(0.05);
  });

  for (const sym of pick) {
    it(`builds and simulates a ₦${NGN} payment in ${sym}`, async () => {
      const { getUsdcNgnRate } = await import("@/lib/coingecko");
      const { buildPaymentTransaction } = await import("@/lib/solana/payment-tx");
      const rate = await getUsdcNgnRate();
      const req = {
        v: 1 as const,
        to: Keypair.generate().publicKey.toBase58(),
        ngn: NGN,
        usdc: ngnToUsdcBaseUnits(NGN, rate).toString(),
        rate,
        ref: Keypair.generate().publicKey.toBase58(),
        ts: Math.floor(Date.now() / 1000),
      };
      const { transaction, quote } = await buildPaymentTransaction(req, PAYER, TOKENS[sym] ?? sym);
      const bytes = Buffer.from(transaction, "base64");
      console.log(sym, { bytes: bytes.length, ...quote });
      const conn = new Connection(
        process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
      );
      const sim = await conn.simulateTransaction(VersionedTransaction.deserialize(bytes), {
        sigVerify: false,
        replaceRecentBlockhash: true,
      });
      expect(sim.value.err).toBeNull();
      expect(BigInt(quote.expectedUsdcOut)).toBeGreaterThanOrEqual(BigInt(req.usdc));
      await new Promise((r) => setTimeout(r, 2500)); // keyless Jupiter rate limit
    }, 90_000);
  }
});
