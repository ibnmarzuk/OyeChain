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
import {
  IS_DEVNET,
  MAINNET_USDC_MINT,
  USDC_DECIMALS,
  USDC_MINT,
  WSOL_MINT,
} from "./constants";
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
const PACKET_LIMIT = 1232;
// Jupiter maxAccounts caps to try, largest (best price) first.
const ACCOUNT_TIERS = [48, 32, 24];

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
  const res = await conn.getParsedTokenAccountsByOwner(owner, {
    mint: new PublicKey(mint),
  });
  return res.value.reduce(
    (sum, { account }) =>
      sum + BigInt(account.data.parsed.info.tokenAmount.amount as string),
    0n,
  );
}

/**
 * For wallet-app scans (Solana Pay transaction requests) the customer can't
 * pick a token, so pick for them: USDC if they hold enough, otherwise SOL.
 */
export async function pickTokenForWalletScan(
  req: PaymentRequest,
  payerAddress: string,
): Promise<string> {
  if (IS_DEVNET) return USDC_MINT;
  const usdc = await balanceOf(new PublicKey(payerAddress), USDC_MINT);
  return usdc >= BigInt(req.usdc) ? USDC_MINT : WSOL_MINT;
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
  const payer = new PublicKey(payerAddress);
  const merchant = new PublicKey(req.to);
  const usdc = new PublicKey(USDC_MINT);
  const reference = new PublicKey(req.ref);
  const amount = BigInt(req.usdc);

  const payerAta = getAssociatedTokenAddressSync(usdc, payer);
  const merchantAta = getAssociatedTokenAddressSync(usdc, merchant, true);

  if (IS_DEVNET && inputMint !== USDC_MINT) {
    throw new PaymentError(
      "Test mode (devnet) only takes USDC: there's no devnet liquidity to swap other tokens.",
      "NO_ROUTE",
    );
  }
  // USDC is priced by its mainnet listing, so devnet USDC gets a real price too.
  const priceMint = inputMint === USDC_MINT ? MAINNET_USDC_MINT : inputMint;
  const [tokens, ngnPerUsd] = await Promise.all([
    getSolanaTokens([priceMint]),
    getNgnPerUsd(),
  ]);
  const token = tokens.find((t) => t.mint === priceMint);
  if (!token || token.priceUsd == null || token.priceUsd <= 0) {
    throw new PaymentError(
      "CoinGecko has no market price for this token, so we can't price the payment.",
      "NO_PRICE",
    );
  }

  const balance = await balanceOf(payer, inputMint);
  const ensureBalance = (spend: bigint) => {
    const needed = inputMint === WSOL_MINT ? spend + SOL_FEE_RESERVE : spend;
    if (balance < needed) {
      throw new PaymentError(
        `Not enough ${token.symbol} in this wallet.`,
        "INSUFFICIENT_BALANCE",
      );
    }
  };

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
  const payIxs = [
    createAssociatedTokenAccountIdempotentInstruction(
      payer,
      merchantAta,
      merchant,
      usdc,
    ),
    transfer,
  ];

  // Size checks and simulation don't need a real blockhash (simulation
  // replaces it). The final transaction gets a fresh one after quoting, so
  // slow Jupiter retries can't eat into the time the customer has to sign.
  const PLACEHOLDER_BLOCKHASH = payer.toBase58();
  const compile = (
    ixs: TransactionInstruction[],
    lookups: AddressLookupTableAccount[],
    limit: number,
    blockhash = PLACEHOLDER_BLOCKHASH,
  ) => {
    const message = new TransactionMessage({
      payerKey: payer,
      recentBlockhash: blockhash,
      instructions: [
        ComputeBudgetProgram.setComputeUnitLimit({ units: limit }),
        ...ixs,
      ],
    }).compileToV0Message(lookups);
    return new VersionedTransaction(message);
  };
  // web3.js throws while serializing anything over the 1232-byte packet limit.
  const trySerialize = (tx: VersionedTransaction): Uint8Array | null => {
    try {
      const bytes = tx.serialize();
      return bytes.length <= PACKET_LIMIT ? bytes : null;
    } catch {
      return null;
    }
  };

  // Direct USDC: no swap, one attempt.
  if (inputMint === USDC_MINT) {
    ensureBalance(amount);
    const tx = await simulateAndFinalize(payIxs, [], compile, trySerialize);
    return { transaction: tx, quote: makeQuote(amount, amount, 0) };
  }

  // Swap path. Big routes can overflow one transaction, so step down the
  // account cap until it fits. A route that fails simulation (usually the
  // price moved past slippage between quote and simulate) gets one re-quote.
  let tooLarge = false;
  let simFailed = false;
  for (const maxAccounts of ACCOUNT_TIERS) {
    let tierSimFailed = false;
    for (let requote = 0; requote < 2; requote++) {
      const build = await quoteCovering(maxAccounts);
      const inAmount = BigInt(build.inAmount);
      ensureBalance(inAmount);
      const ixs = [
        ...build.computeBudgetInstructions
          .map(toIx)
          .filter((ix) => !isComputeLimitIx(ix)),
        createAssociatedTokenAccountIdempotentInstruction(
          payer,
          payerAta,
          payer,
          usdc,
        ),
        ...build.setupInstructions.map(toIx),
        toIx(build.swapInstruction),
        ...(build.cleanupInstruction ? [toIx(build.cleanupInstruction)] : []),
        ...build.otherInstructions.map(toIx),
        ...payIxs,
      ];
      const lookups = lookupTables(build.addressesByLookupTableAddress);
      if (!trySerialize(compile(ixs, lookups, 1_400_000))) {
        tooLarge = true;
        tierSimFailed = false; // latest attempt was oversized: a smaller tier may fit
        break; // next, smaller tier
      }
      try {
        const tx = await simulateAndFinalize(
          ixs,
          lookups,
          compile,
          trySerialize,
        );
        return {
          transaction: tx,
          quote: makeQuote(
            inAmount,
            BigInt(build.outAmount),
            Number(build.priceImpactPct) * 100,
          ),
        };
      } catch (err) {
        if (!(err instanceof PaymentError) || err.code !== "SIMULATION_FAILED")
          throw err;
        simFailed = tierSimFailed = true;
      }
    }
    // The latest route fit but kept failing: a smaller one won't fix that.
    if (tierSimFailed) break;
  }
  if (simFailed) {
    throw new PaymentError(
      "This payment would fail onchain right now. Try again or pick another token.",
      "SIMULATION_FAILED",
    );
  }
  throw new PaymentError(
    tooLarge
      ? `The ${token.symbol} swap route is too complex for one transaction. Try another token.`
      : `No swap route from ${token.symbol} to USDC right now. Try another token.`,
    tooLarge ? "TOO_LARGE" : "NO_ROUTE",
  );

  // Quote enough input that the swap's guaranteed minimum covers `amount`:
  // first guess from CoinGecko's price, then let Jupiter's quote correct it.
  async function quoteCovering(maxAccounts: number): Promise<JupBuild> {
    const usdNeeded = fromBaseUnits(amount, USDC_DECIMALS) * 1.02;
    let inAmount = toBaseUnits(usdNeeded / token!.priceUsd!, token!.decimals);
    for (let i = 0; i < 3; i++) {
      let build: JupBuild;
      try {
        build = await buildSwap({
          inputMint,
          outputMint: USDC_MINT,
          amount: inAmount,
          taker: payerAddress,
          maxAccounts,
        });
      } catch {
        throw new PaymentError(
          `No swap route from ${token!.symbol} to USDC right now. Try another token.`,
          "NO_ROUTE",
        );
      }
      const minOut = BigInt(build.otherAmountThreshold);
      if (minOut >= amount) return build;
      inAmount = scaleInput(inAmount, minOut, amount);
    }
    throw new PaymentError(
      `Not enough ${token!.symbol} liquidity to cover this amount.`,
      "NO_ROUTE",
    );
  }

  function makeQuote(
    inAmount: bigint,
    expectedOut: bigint,
    priceImpactPct: number,
  ): PaymentQuote {
    return {
      inputMint,
      inputSymbol: token!.symbol,
      inputDecimals: token!.decimals,
      inAmount: inAmount.toString(),
      usdcAmount: amount.toString(),
      expectedUsdcOut: expectedOut.toString(),
      inputMarketValueNgn:
        fromBaseUnits(inAmount, token!.decimals) * token!.priceUsd! * ngnPerUsd,
      priceImpactPct,
    };
  }
}

/** Simulate at max compute, then recompile with a tight limit. */
async function simulateAndFinalize(
  ixs: TransactionInstruction[],
  lookups: AddressLookupTableAccount[],
  compile: (
    ixs: TransactionInstruction[],
    lookups: AddressLookupTableAccount[],
    limit: number,
    blockhash?: string,
  ) => VersionedTransaction,
  trySerialize: (tx: VersionedTransaction) => Uint8Array | null,
): Promise<string> {
  const conn = getConnection();
  const sim = await conn.simulateTransaction(compile(ixs, lookups, 1_400_000), {
    sigVerify: false,
    replaceRecentBlockhash: true,
  });
  if (sim.value.err) {
    console.error(
      "[oyechain] simulation failed",
      sim.value.err,
      sim.value.logs?.slice(-8),
    );
    throw new PaymentError(
      "This payment would fail onchain right now. Try again or pick another token.",
      "SIMULATION_FAILED",
    );
  }
  const used = sim.value.unitsConsumed;
  const { blockhash } = await conn.getLatestBlockhash("confirmed");
  const bytes = trySerialize(
    compile(
      ixs,
      lookups,
      used ? Math.ceil(used * 1.2) + 1_000 : COMPUTE_LIMIT_FALLBACK,
      blockhash,
    ),
  );
  if (!bytes)
    throw new PaymentError(
      "This route is too complex for one transaction.",
      "TOO_LARGE",
    );
  return Buffer.from(bytes).toString("base64");
}
