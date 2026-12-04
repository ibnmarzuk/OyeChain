import type { ParsedTransactionWithMeta } from "@solana/web3.js";
import { describe, expect, it } from "vitest";
import { USDC_MINT } from "@/lib/solana/constants";
import { merchantUsdcDelta } from "@/lib/solana/verify";

const merchant = "MerchantWa11et1111111111111111111111111111";
const bal = (owner: string, amount: string, mint = USDC_MINT) => ({
  accountIndex: 0,
  mint,
  owner,
  uiTokenAmount: { amount, decimals: 6, uiAmount: null, uiAmountString: "" },
});
const tx = (pre: unknown[], post: unknown[], err: unknown = null) =>
  ({ meta: { err, preTokenBalances: pre, postTokenBalances: post } }) as unknown as ParsedTransactionWithMeta;

describe("merchantUsdcDelta", () => {
  it("measures USDC received by the merchant", () => {
    expect(merchantUsdcDelta(tx([bal(merchant, "1000000")], [bal(merchant, "4688404")]), merchant)).toBe(3_688_404n);
  });

  it("counts a newly created merchant account", () => {
    expect(merchantUsdcDelta(tx([], [bal(merchant, "3688404")]), merchant)).toBe(3_688_404n);
  });

  it("ignores failed transactions, other owners and other mints", () => {
    expect(merchantUsdcDelta(tx([], [bal(merchant, "5")], { InstructionError: [0, "x"] }), merchant)).toBe(0n);
    expect(merchantUsdcDelta(tx([], [bal("someone-else", "5")]), merchant)).toBe(0n);
    expect(merchantUsdcDelta(tx([], [bal(merchant, "5", "OtherMint")]), merchant)).toBe(0n);
  });
});
