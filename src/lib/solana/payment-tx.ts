import "server-only";
import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  LAMPORTS_PER_SOL,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { fromBaseUnits, scaleInput, toBaseUnits } from "@/lib/amounts";
import { getNgnPerUsd, getSolanaTokens } from "@/lib/coingecko";
import { buildSwap, type JupBuild, type JupInstruction } from "@/lib/jupiter";
import type { PaymentRequest } from "@/lib/payment-link";
import { USDC_DECIMALS, USDC_MINT, WSOL_MINT } from "./constants";
import { getConnection } from "./rpc";

export class PaymentError extends Error {
  constructor(
    message: string,
    readonly code:
      | "NO_PRICE"
      | "NO_ROUTE"
      | "INSUFFICIENT_BALANCE"
      | "TOO_LARGE"
      | "SIMULATION_FAILED",
  ) {
    super(message);
  }
}

export type PaymentQuote = {
  inputMint: string;
  inputSymbol: string;
  inputDecimals: number;
  /** Input the customer spends, base units. */
  inAmount: string;
  /** USDC the merchant receives, base units (exact). */
  usdcAmount: string;
  /** USDC the swap is expected to produce; the excess stays with the payer. */
  expectedUsdcOut: string;
  /** CoinGecko market value of the input, in naira. */
  inputMarketValueNgn: number | null;
  priceImpactPct: number;
};

const SOL_FEE_RESERVE = BigInt(0.01 * LAMPORTS_PER_SOL);
const COMPUTE_LIMIT_FALLBACK = 400_000;

function toIx(ix: JupInstruction): TransactionInstruction {
  return new TransactionInstruction({
    programId: new PublicKey(ix.programId),
    keys: ix.accounts.map((a) => ({
      pubkey: new PublicKey(a.pubkey),
      isSigner: a.isSigner,
      isWritable: a.isWritable,
    })),
    data: Buffer.from(ix.data, "base64"),
  });
}

function lookupTables(map: JupBuild["addressesByLookupTableAddress"]) {
  return Object.entries(map ?? {}).map(
    ([key, addresses]) =>
      new AddressLookupTableAccount({
        key: new PublicKey(key),
        state: {
          deactivationSlot: BigInt("18446744073709551615"),
          lastExtendedSlot: 0,
          lastExtendedSlotStartIndex: 0,
          addresses: addresses.map((a) => new PublicKey(a)),
        },
      }),
  );
}

// ComputeBudget instruction 2 is SetComputeUnitLimit; we set our own limit
// because we add instructions after Jupiter's swap.
const isComputeLimitIx = (ix: TransactionInstruction) =>
  ix.programId.equals(ComputeBudgetProgram.programId) && ix.data[0] === 2;

async function balanceOf(owner: PublicKey, mint: string): Promise<bigint> {
  const conn = getConnection();
  if (mint === WSOL_MINT) return BigInt(await conn.getBalance(owner));
  const res = await conn.getParsedTokenAccountsByOwner(owner, { mint: new PublicKey(mint) });
  return res.value.reduce(
    (sum, { account }) => sum + BigInt(account.data.parsed.info.tokenAmount.amount as string),
    0n,
  );
}

/**
 * One transaction that (1) swaps the payer's chosen token into USDC in the
 * payer's own account, then (2) sends the merchant the exact USDC amount
 * with the Solana Pay reference attached. If the swap would leave too
 * little USDC, the transfer fails and the whole transaction reverts.
 */
export async function buildPaymentTransaction(
  req: PaymentRequest,
  payerAddress: string,
  inputMint: string,
): Promise<{ transaction: string; quote: PaymentQuote }> {
  const conn = getConnection();
  const payer = new PublicKey(payerAddress);
  const merchant = new PublicKey(req.to);
  const usdc = new PublicKey(USDC_MINT);
  const reference = new PublicKey(req.ref);
  const amount = BigInt(req.usdc);

  const payerAta = getAssociatedTokenAddressSync(usdc, payer);
  const merchantAta = getAssociatedTokenAddressSync(usdc, merchant, true);

  const [tokens, ngnPerUsd] = await Promise.all([
    getSolanaTokens([inputMint]),
    getNgnPerUsd(),
  ]);
  const token = tokens.find((t) => t.mint === inputMint);
  if (!token || token.priceUsd == null || token.priceUsd <= 0) {
    throw new PaymentError(
      "CoinGecko has no market price for this token, so we can't price the payment.",
      "NO_PRICE",
    );
  }

  const ixs: TransactionInstruction[] = [];
  let lookups: AddressLookupTableAccount[] = [];
  let inAmount = amount;
  let expectedOut = amount;
  let priceImpactPct = 0;

  if (inputMint !== USDC_MINT) {
    // First guess from CoinGecko's price, then let Jupiter's quote correct it.
    const usdNeeded = fromBaseUnits(amount, USDC_DECIMALS) * 1.02;
    inAmount = toBaseUnits(usdNeeded / token.priceUsd, token.decimals);
    let build: JupBuild | null = null;
    for (let i = 0; i < 3; i++) {
      try {
        build = await buildSwap({
          inputMint,
          outputMint: USDC_MINT,
          amount: inAmount,
          taker: payerAddress,
        });
      } catch {
        throw new PaymentError(
          `No swap route from ${token.symbol} to USDC right now. Try another token.`,
          "NO_ROUTE",
        );
      }
      const minOut = BigInt(build.otherAmountThreshold);
      if (minOut >= amount) break;
      inAmount = scaleInput(inAmount, minOut, amount);
      build = null;
    }
    if (!build) {
      throw new PaymentError(
        `Not enough ${token.symbol} liquidity to cover this amount.`,
        "NO_ROUTE",
      );
    }
    inAmount = BigInt(build.inAmount);
    expectedOut = BigInt(build.outAmount);
    priceImpactPct = Number(build.priceImpactPct) * 100;

    ixs.push(
      ...build.computeBudgetInstructions.map(toIx).filter((ix) => !isComputeLimitIx(ix)),
      createAssociatedTokenAccountIdempotentInstruction(payer, payerAta, payer, usdc),
      ...build.setupInstructions.map(toIx),
      toIx(build.swapInstruction),
      ...(build.cleanupInstruction ? [toIx(build.cleanupInstruction)] : []),
      ...build.otherInstructions.map(toIx),
    );
    lookups = lookupTables(build.addressesByLookupTableAddress);
  }

  const balance = await balanceOf(payer, inputMint);
  const needed = inputMint === WSOL_MINT ? inAmount + SOL_FEE_RESERVE : inAmount;
  if (balance < needed) {
    throw new PaymentError(`Not enough ${token.symbol} in this wallet.`, "INSUFFICIENT_BALANCE");
  }

  const transfer = createTransferCheckedInstruction(
    payerAta,
    usdc,
    merchantAta,
    payer,
    amount,
    USDC_DECIMALS,
  );
  // Solana Pay: the reference rides along as a read-only, non-signer key.
  transfer.keys.push({ pubkey: reference, isSigner: false, isWritable: false });
  ixs.push(
    createAssociatedTokenAccountIdempotentInstruction(payer, merchantAta, merchant, usdc),
    transfer,
  );

  const { blockhash } = await conn.getLatestBlockhash("confirmed");
  const compile = (limit: number) => {
    const message = new TransactionMessage({
      payerKey: payer,
      recentBlockhash: blockhash,
      instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: limit }), ...ixs],
    }).compileToV0Message(lookups);
    return new VersionedTransaction(message);
  };

  let tx = compile(1_400_000);
  const sim = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
  if (sim.value.err) {
    console.error("[oyechain] simulation failed", sim.value.err, sim.value.logs?.slice(-8));
    throw new PaymentError(
      "This payment would fail onchain right now. Try again or pick another token.",
      "SIMULATION_FAILED",
    );
  }
  const used = sim.value.unitsConsumed;
  tx = compile(used ? Math.ceil(used * 1.2) + 1_000 : COMPUTE_LIMIT_FALLBACK);

  const serialized = tx.serialize();
  if (serialized.length > 1232) {
    throw new PaymentError("This route is too complex for one transaction.", "TOO_LARGE");
  }

  return {
    transaction: Buffer.from(serialized).toString("base64"),
    quote: {
      inputMint,
      inputSymbol: token.symbol,
      inputDecimals: token.decimals,
      inAmount: inAmount.toString(),
      usdcAmount: amount.toString(),
      expectedUsdcOut: expectedOut.toString(),
      inputMarketValueNgn:
        fromBaseUnits(inAmount, token.decimals) * token.priceUsd * ngnPerUsd,
      priceImpactPct,
    },
  };
}
