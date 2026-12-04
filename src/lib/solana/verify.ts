import "server-only";
import {
  PublicKey,
  type MessageCompiledInstruction,
  type VersionedTransactionResponse,
} from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import type { PaymentRequest } from "@/lib/payment-link";
import { USDC_MINT } from "./constants";
import { getConnection } from "./rpc";

export type PaymentStatus =
  | { status: "pending" }
  | { status: "paid"; signature: string; blockTime: number | null }
  | { status: "failed" | "expired"; signature: string };

const TRANSFER_CHECKED = 12;

/**
 * True if this transaction contains a successful USDC TransferChecked to the
 * merchant's USDC account for at least the requested amount, whose ONLY
 * extra account is this request's reference. Requiring exactly one
 * reference per transfer means one transfer can't settle two requests.
 */
export function paysRequest(tx: VersionedTransactionResponse, req: PaymentRequest): boolean {
  if (!tx.meta || tx.meta.err) return false;
  const keys = tx.transaction.message.getAccountKeys({
    accountKeysFromLookups: tx.meta.loadedAddresses,
  });
  const merchantAta = getAssociatedTokenAddressSync(
    new PublicKey(USDC_MINT),
    new PublicKey(req.to),
    true,
  ).toBase58();
  const amount = BigInt(req.usdc);
  const key = (i: number) => keys.get(i)?.toBase58();

  return tx.transaction.message.compiledInstructions.some((ix: MessageCompiledInstruction) => {
    if (key(ix.programIdIndex) !== TOKEN_PROGRAM_ID.toBase58()) return false;
    const data = Buffer.from(ix.data);
    if (data.length < 10 || data[0] !== TRANSFER_CHECKED) return false;
    // accounts: source, mint, destination, owner, then extras (our reference)
    const accts = ix.accountKeyIndexes.map(key);
    return (
      accts.length === 5 &&
      accts[1] === USDC_MINT &&
      accts[2] === merchantAta &&
      accts[4] === req.ref &&
      data.readBigUInt64LE(1) >= amount
    );
  });
}

export async function checkPayment(
  req: PaymentRequest,
  submitted?: { signature: string; blockhash: string },
): Promise<PaymentStatus> {
  const conn = getConnection();
  const sigs = await conn.getSignaturesForAddress(
    new PublicKey(req.ref),
    { limit: 10 },
    "confirmed",
  );
  const candidates = sigs.filter((s) => !s.err);
  if (candidates.length > 0) {
    const txs = await conn.getTransactions(
      candidates.map((s) => s.signature),
      { maxSupportedTransactionVersion: 0, commitment: "confirmed" },
    );
    for (let i = 0; i < txs.length; i++) {
      const tx = txs[i];
      if (tx && paysRequest(tx, req)) {
        return { status: "paid", signature: candidates[i].signature, blockTime: tx.blockTime ?? null };
      }
    }
  }

  // Not paid yet. If the customer just sent a transaction, tell them when
  // it can no longer succeed so they can try again.
  if (submitted) {
    const { value } = await conn.getSignatureStatuses([submitted.signature], {
      searchTransactionHistory: true,
    });
    const s = value[0];
    if (s?.err) return { status: "failed", signature: submitted.signature };
    if (!s) {
      const valid = await conn.isBlockhashValid(submitted.blockhash, { commitment: "confirmed" });
      if (!valid.value) return { status: "expired", signature: submitted.signature };
    }
  }
  return { status: "pending" };
}
