import {
  Keypair,
  PublicKey,
  TransactionMessage,
  type VersionedTransactionResponse,
} from "@solana/web3.js";
import {
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { describe, expect, it } from "vitest";
import type { PaymentRequest } from "@/lib/payment-link";
import { USDC_MINT } from "@/lib/solana/constants";
import { paysRequest } from "@/lib/solana/verify";

const usdc = new PublicKey(USDC_MINT);
const merchant = Keypair.generate().publicKey;
const payer = Keypair.generate().publicKey;
const merchantAta = getAssociatedTokenAddressSync(usdc, merchant, true);
const payerAta = getAssociatedTokenAddressSync(usdc, payer);

const req = (ref = Keypair.generate().publicKey): PaymentRequest => ({
  v: 1,
  to: merchant.toBase58(),
  ngn: 5000,
  usdc: "3688404",
  rate: 1355.6,
  ref: ref.toBase58(),
  ts: 0,
});

function transfer(amount: bigint, refs: PublicKey[], dest = merchantAta, mint = usdc) {
  const ix = createTransferCheckedInstruction(payerAta, mint, dest, payer, amount, 6);
  for (const r of refs) ix.keys.push({ pubkey: r, isSigner: false, isWritable: false });
  return ix;
}

function response(
  ixs: ReturnType<typeof transfer>[],
  err: unknown = null,
): VersionedTransactionResponse {
  const message = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: Keypair.generate().publicKey.toBase58(),
    instructions: ixs,
  }).compileToV0Message();
  return {
    slot: 1,
    blockTime: 1,
    transaction: { message, signatures: [] },
    meta: { err, loadedAddresses: { writable: [], readonly: [] } },
    version: 0,
  } as unknown as VersionedTransactionResponse;
}

describe("paysRequest", () => {
  it("accepts an exact USDC transfer to the merchant carrying the reference", () => {
    const r = req();
    expect(paysRequest(response([transfer(3_688_404n, [new PublicKey(r.ref)])]), r)).toBe(true);
  });

  it("rejects one transfer that carries two references", () => {
    const a = Keypair.generate().publicKey;
    const b = Keypair.generate().publicKey;
    const tx = response([transfer(3_688_404n, [a, b])]);
    expect(paysRequest(tx, req(a))).toBe(false);
    expect(paysRequest(tx, req(b))).toBe(false);
  });

  it("accepts two separate transfers, one per request", () => {
    const a = Keypair.generate().publicKey;
    const b = Keypair.generate().publicKey;
    const tx = response([transfer(3_688_404n, [a]), transfer(3_688_404n, [b])]);
    expect(paysRequest(tx, req(a))).toBe(true);
    expect(paysRequest(tx, req(b))).toBe(true);
  });

  it("rejects short amounts, wrong destination, wrong mint and failed transactions", () => {
    const r = req();
    const ref = new PublicKey(r.ref);
    expect(paysRequest(response([transfer(3_688_403n, [ref])]), r)).toBe(false);
    expect(paysRequest(response([transfer(3_688_404n, [ref], payerAta)]), r)).toBe(false);
    expect(
      paysRequest(response([transfer(3_688_404n, [ref], merchantAta, Keypair.generate().publicKey)]), r),
    ).toBe(false);
    expect(paysRequest(response([transfer(3_688_404n, [ref])], { InstructionError: [0, "x"] }), r)).toBe(false);
  });
});
