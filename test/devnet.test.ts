import { Keypair, PublicKey, VersionedTransaction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { describe, expect, it, vi } from "vitest";

vi.stubEnv("NEXT_PUBLIC_SOLANA_NETWORK", "devnet");
vi.stubEnv("SOLANA_RPC_URL", "https://mainnet.example.com");

const conn = {
  getLatestBlockhash: vi.fn(async () => ({
    blockhash: Keypair.generate().publicKey.toBase58(),
    lastValidBlockHeight: 1,
  })),
  simulateTransaction: vi.fn(async () => ({
    value: { err: null, unitsConsumed: 20_000, logs: [] },
  })),
  getBalance: vi.fn(async () => 1_000_000_000),
  getParsedTokenAccountsByOwner: vi.fn(async () => ({
    value: [{ account: { data: { parsed: { info: { tokenAmount: { amount: "999999999" } } } } } }],
  })),
};
vi.mock("@/lib/solana/rpc", () => ({ getConnection: () => conn }));
const priced: string[][] = [];
vi.mock("@/lib/coingecko", () => ({
  getNgnPerUsd: async () => 1366,
  getSolanaTokens: async (mints: string[]) => {
    priced.push(mints);
    return mints.map((mint) => ({
      mint,
      symbol: "USDC",
      name: "USD Coin",
      decimals: 6,
      imageUrl: null,
      priceUsd: 1,
      liquidityUsd: 1,
      volume24hUsd: 1,
      coingeckoId: "usd-coin",
    }));
  },
}));
const buildSwap = vi.fn();
vi.mock("@/lib/jupiter", () => ({ buildSwap }));

const c = await import("@/lib/solana/constants");
const { buildPaymentTransaction } = await import("@/lib/solana/payment-tx");

const request = () => ({
  v: 1 as const,
  to: Keypair.generate().publicKey.toBase58(),
  ngn: 500,
  usdc: "366031",
  rate: 1366,
  ref: Keypair.generate().publicKey.toBase58(),
  ts: 0,
});

describe("devnet test mode", () => {
  it("ignores a mainnet SOLANA_RPC_URL", async () => {
    const real = await vi.importActual<typeof import("@/lib/solana/rpc")>("@/lib/solana/rpc");
    expect(real.getConnection().rpcEndpoint).toBe("https://api.devnet.solana.com");
  });

  it("uses devnet RPC, devnet USDC and devnet explorer links", () => {
    expect(c.IS_DEVNET).toBe(true);
    expect(c.USDC_MINT).toBe(c.DEVNET_USDC_MINT);
    expect(c.DEFAULT_RPC_URL).toBe("https://api.devnet.solana.com");
    expect(c.explorerTxUrl("abc")).toBe("https://solscan.io/tx/abc?cluster=devnet");
  });

  it("pays in devnet USDC, priced by mainnet USDC's listing", async () => {
    const req = request();
    const { transaction } = await buildPaymentTransaction(
      req,
      Keypair.generate().publicKey.toBase58(),
      c.DEVNET_USDC_MINT,
    );
    expect(priced.at(-1)).toEqual([c.MAINNET_USDC_MINT]);
    const tx = VersionedTransaction.deserialize(Buffer.from(transaction, "base64"));
    const keys = tx.message.staticAccountKeys.map((k) => k.toBase58());
    const merchantAta = getAssociatedTokenAddressSync(
      new PublicKey(c.DEVNET_USDC_MINT),
      new PublicKey(req.to),
      true,
    ).toBase58();
    expect(keys).toContain(c.DEVNET_USDC_MINT);
    expect(keys).toContain(merchantAta);
    expect(keys).not.toContain(c.MAINNET_USDC_MINT);
    expect(buildSwap).not.toHaveBeenCalled();
  });

  it("refuses other tokens, since there's nothing to swap through on devnet", async () => {
    await expect(
      buildPaymentTransaction(request(), Keypair.generate().publicKey.toBase58(), c.WSOL_MINT),
    ).rejects.toMatchObject({ code: "NO_ROUTE" });
    expect(buildSwap).not.toHaveBeenCalled();
  });
});
