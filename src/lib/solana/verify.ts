import "server-only";
import { PublicKey, type ParsedTransactionWithMeta } from "@solana/web3.js";
import type { PaymentRequest } from "@/lib/payment-link";
import { USDC_MINT } from "./constants";
import { getConnection } from "./rpc";

export type PaymentStatus =
  | { status: "pending" }
  | { status: "paid"; signature: string; blockTime: number | null };

// USDC the merchant's wallet gained in this transaction, in base units.
export function merchantUsdcDelta(tx: ParsedTransactionWithMeta, merchant: string): bigint {
  const meta = tx.meta;
  if (!meta || meta.err) return 0n;
  const sum = (list: typeof meta.preTokenBalances) =>
    (list ?? [])
      .filter((b) => b.mint === USDC_MINT && b.owner === merchant)
      .reduce((s, b) => s + BigInt(b.uiTokenAmount.amount), 0n);
  return sum(meta.postTokenBalances) - sum(meta.preTokenBalances);
}

export async function checkPayment(req: PaymentRequest): Promise<PaymentStatus> {
  const conn = getConnection();
  const sigs = await conn.getSignaturesForAddress(
    new PublicKey(req.ref),
    { limit: 10 },
    "confirmed",
  );
  const candidates = sigs.filter((s) => !s.err);
  if (candidates.length === 0) return { status: "pending" };

  const txs = await conn.getParsedTransactions(
    candidates.map((s) => s.signature),
    { maxSupportedTransactionVersion: 0, commitment: "confirmed" },
  );
  const amount = BigInt(req.usdc);
  for (let i = 0; i < txs.length; i++) {
    const tx = txs[i];
    if (tx && merchantUsdcDelta(tx, req.to) >= amount) {
      return { status: "paid", signature: candidates[i].signature, blockTime: tx.blockTime ?? null };
    }
  }
  return { status: "pending" };
}
