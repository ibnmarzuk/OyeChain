import {
  ComputeBudgetProgram,
  Keypair,
  PublicKey,
  VersionedTransaction,
} from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PaymentRequest } from "@/lib/payment-link";
import { USDC_MINT, WSOL_MINT } from "@/lib/solana/constants";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

const sim = vi.fn();
const conn = {
  getLatestBlockhash: vi.fn(async () => ({
    blockhash: Keypair.generate().publicKey.toBase58(),
    lastValidBlockHeight: 1,
  })),
  simulateTransaction: sim,
  getBalance: vi.fn(async () => 5_000_000_000),
  getParsedTokenAccountsByOwner: vi.fn(async () => ({
    value: [
      {
        account: {
          data: {
            parsed: { info: { tokenAmount: { amount: "999999999999" } } },
          },
        },
      },
    ],
  })),
};
vi.mock("@/lib/solana/rpc", () => ({ getConnection: () => conn }));
vi.mock("@/lib/coingecko", () => ({
  getNgnPerUsd: async () => 1357,
  getSolanaTokens: async (mints: string[]) =>
    mints.map((mint) => ({
      mint,
      symbol: mint === USDC_MINT ? "USDC" : mint === WSOL_MINT ? "SOL" : "Bonk",
      name: "x",
      decimals: mint === USDC_MINT ? 6 : mint === WSOL_MINT ? 9 : 5,
      imageUrl: null,
      priceUsd: mint === USDC_MINT ? 1 : mint === WSOL_MINT ? 66.7 : 0.000002,
      liquidityUsd: 1e6,
      volume24hUsd: 1e6,
      coingeckoId: null,
    })),
}));

const buildSwap = vi.fn();
vi.mock("@/lib/jupiter", () => ({ buildSwap: (p: unknown) => buildSwap(p) }));

const { buildPaymentTransaction, pickTokenForWalletScan } =
  await import("@/lib/solana/payment-tx");

const fakeIx = (programId: string, data: number[] = [9]) => ({
  programId,
  accounts: [
    {
      pubkey: Keypair.generate().publicKey.toBase58(),
      isSigner: false,
      isWritable: true,
    },
  ],
  data: Buffer.from(data).toString("base64"),
});

function request(): PaymentRequest {
  return {
    v: 1,
    to: Keypair.generate().publicKey.toBase58(),
    ngn: 5000,
    usdc: "3688404",
    rate: 1355.6,
    ref: Keypair.generate().publicKey.toBase58(),
    ts: 0,
  };
}

function decode(b64: string) {
  const tx = VersionedTransaction.deserialize(Buffer.from(b64, "base64"));
  const keys = tx.message.staticAccountKeys.map((k) => k.toBase58());
  const ixs = tx.message.compiledInstructions.map((ix) => ({
    program: keys[ix.programIdIndex],
    accounts: ix.accountKeyIndexes.map((i) => keys[i]),
    data: Buffer.from(ix.data),
  }));
  return { tx, keys, ixs };
}

const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

beforeEach(() => {
  sim.mockReset();
  sim.mockResolvedValue({
    value: { err: null, unitsConsumed: 100_000, logs: [] },
  });
  buildSwap.mockReset();
});

describe("buildPaymentTransaction", () => {
  it("USDC payer: exact transfer to the merchant with the reference attached", async () => {
    const req = request();
    const payer = Keypair.generate().publicKey.toBase58();
    const { transaction, quote } = await buildPaymentTransaction(
      req,
      payer,
      USDC_MINT,
    );
    const { tx, ixs } = decode(transaction);

    expect(tx.message.staticAccountKeys[0].toBase58()).toBe(payer); // fee payer
    expect(buildSwap).not.toHaveBeenCalled();
    const transfer = ixs.find(
      (i) => i.program === TOKEN_PROGRAM && i.data[0] === 12,
    )!; // TransferChecked
    expect(transfer).toBeDefined();
    const merchantAta = getAssociatedTokenAddressSync(
      new PublicKey(USDC_MINT),
      new PublicKey(req.to),
      true,
    ).toBase58();
    expect(transfer.accounts[2]).toBe(merchantAta);
    expect(transfer.accounts).toContain(req.ref);
    expect(transfer.data.readBigUInt64LE(1)).toBe(3_688_404n);
    expect(quote.inAmount).toBe("3688404");

    // compute limit = simulated units * 1.2 + 1000
    const limit = ixs.find(
      (i) =>
        i.program === ComputeBudgetProgram.programId.toBase58() &&
        i.data[0] === 2,
    )!;
    expect(limit.data.readUInt32LE(1)).toBe(121_000);
  });

  it("swap payer: re-quotes until the swap's minimum output covers the amount", async () => {
    const req = request();
    const payer = Keypair.generate().publicKey.toBase58();
    const swapProgram = Keypair.generate().publicKey.toBase58();
    const build = (inAmount: bigint, minOut: string) => ({
      inputMint: BONK,
      outputMint: USDC_MINT,
      inAmount: inAmount.toString(),
      outAmount: (BigInt(minOut) + 10_000n).toString(),
      otherAmountThreshold: minOut,
      slippageBps: 100,
      priceImpactPct: "0.001",
      computeBudgetInstructions: [
        fakeIx(ComputeBudgetProgram.programId.toBase58(), [2, 0, 0, 1, 0]), // their limit: dropped
        fakeIx(
          ComputeBudgetProgram.programId.toBase58(),
          [3, 1, 0, 0, 0, 0, 0, 0, 0],
        ), // price: kept
      ],
      setupInstructions: [],
      swapInstruction: fakeIx(swapProgram),
      cleanupInstruction: null,
      otherInstructions: [],
      addressesByLookupTableAddress: {},
    });
    buildSwap
      .mockImplementationOnce(async (p: { amount: bigint }) =>
        build(p.amount, "3000000"),
      )
      .mockImplementationOnce(async (p: { amount: bigint }) =>
        build(p.amount, "3700000"),
      );

    const { transaction, quote } = await buildPaymentTransaction(
      req,
      payer,
      BONK,
    );
    expect(buildSwap).toHaveBeenCalledTimes(2);
    const second = buildSwap.mock.calls[1][0] as {
      amount: bigint;
      taker: string;
    };
    const first = buildSwap.mock.calls[0][0] as { amount: bigint };
    expect(second.amount).toBeGreaterThan(first.amount);
    expect(second.taker).toBe(payer);

    const { ixs } = decode(transaction);
    const order = ixs.map((i) => i.program);
    const cb = ComputeBudgetProgram.programId.toBase58();
    expect(order.filter((p) => p === cb)).toHaveLength(2); // our limit + their price
    expect(order.indexOf(swapProgram)).toBeLessThan(
      ixs.findIndex((i) => i.program === TOKEN_PROGRAM && i.data[0] === 12),
    );
    expect(quote.inputSymbol).toBe("Bonk");
    expect(quote.inputMarketValueNgn).toBeGreaterThan(0);
  });

  const swapBuild =
    (accounts = 1) =>
    async (p: { amount: bigint }) => ({
      inputMint: BONK,
      outputMint: USDC_MINT,
      inAmount: p.amount.toString(),
      outAmount: "3800000",
      otherAmountThreshold: "3700000",
      slippageBps: 100,
      priceImpactPct: "0",
      computeBudgetInstructions: [],
      setupInstructions: [],
      swapInstruction: {
        programId: Keypair.generate().publicKey.toBase58(),
        accounts: Array.from({ length: accounts }, () => ({
          pubkey: Keypair.generate().publicKey.toBase58(),
          isSigner: false,
          isWritable: true,
        })),
        data: "AQ==",
      },
      cleanupInstruction: null,
      otherInstructions: [],
      addressesByLookupTableAddress: {},
    });

  it("steps down Jupiter's account cap when a route won't fit in one transaction", async () => {
    buildSwap
      .mockImplementationOnce(swapBuild(60))
      .mockImplementationOnce(swapBuild(5));
    const { transaction } = await buildPaymentTransaction(
      request(),
      Keypair.generate().publicKey.toBase58(),
      BONK,
    );
    expect(transaction).toBeTruthy();
    expect(
      buildSwap.mock.calls.map(
        (c) => (c[0] as { maxAccounts: number }).maxAccounts,
      ),
    ).toEqual([48, 32]);
  });

  it("reports TOO_LARGE when no route fits", async () => {
    buildSwap.mockImplementation(swapBuild(60));
    await expect(
      buildPaymentTransaction(
        request(),
        Keypair.generate().publicKey.toBase58(),
        BONK,
      ),
    ).rejects.toMatchObject({ code: "TOO_LARGE" });
    expect(sim).not.toHaveBeenCalled();
  });

  it("re-quotes once when the swap fails simulation (price moved)", async () => {
    buildSwap.mockImplementation(swapBuild(5));
    sim.mockResolvedValueOnce({
      value: { err: { InstructionError: [2, { Custom: 6001 }] }, logs: [] },
    });
    await buildPaymentTransaction(
      request(),
      Keypair.generate().publicKey.toBase58(),
      BONK,
    );
    expect(buildSwap).toHaveBeenCalledTimes(2);
  });

  it("gives up after the re-quote also fails simulation", async () => {
    buildSwap.mockImplementation(swapBuild(5));
    sim.mockResolvedValue({
      value: { err: { InstructionError: [2, { Custom: 6001 }] }, logs: [] },
    });
    await expect(
      buildPaymentTransaction(
        request(),
        Keypair.generate().publicKey.toBase58(),
        BONK,
      ),
    ).rejects.toMatchObject({ code: "SIMULATION_FAILED" });
    expect(buildSwap).toHaveBeenCalledTimes(2);
  });

  it("tries a smaller tier when the re-quote after a failed simulation is oversized", async () => {
    buildSwap
      .mockImplementationOnce(swapBuild(5))
      .mockImplementationOnce(swapBuild(60))
      .mockImplementationOnce(swapBuild(5));
    sim.mockResolvedValueOnce({
      value: { err: { InstructionError: [2, { Custom: 6001 }] }, logs: [] },
    });
    await buildPaymentTransaction(
      request(),
      Keypair.generate().publicKey.toBase58(),
      BONK,
    );
    expect(
      buildSwap.mock.calls.map(
        (c) => (c[0] as { maxAccounts: number }).maxAccounts,
      ),
    ).toEqual([48, 48, 32]);
  });

  it("stamps the blockhash after quoting and simulating", async () => {
    const order: string[] = [];
    buildSwap.mockImplementation(async (p: { amount: bigint }) => {
      order.push("quote");
      return swapBuild(5)(p);
    });
    sim.mockImplementation(async () => {
      order.push("simulate");
      return { value: { err: null, unitsConsumed: 100_000, logs: [] } };
    });
    conn.getLatestBlockhash.mockImplementationOnce(async () => {
      order.push("blockhash");
      return {
        blockhash: Keypair.generate().publicKey.toBase58(),
        lastValidBlockHeight: 1,
      };
    });
    await buildPaymentTransaction(
      request(),
      Keypair.generate().publicKey.toBase58(),
      BONK,
    );
    expect(order).toEqual(["quote", "simulate", "blockhash"]);
  });

  it("refuses when simulation fails", async () => {
    sim.mockResolvedValueOnce({
      value: { err: { InstructionError: [3, "x"] }, logs: [] },
    });
    await expect(
      buildPaymentTransaction(
        request(),
        Keypair.generate().publicKey.toBase58(),
        USDC_MINT,
      ),
    ).rejects.toMatchObject({ code: "SIMULATION_FAILED" });
  });

  it("refuses when the wallet can't cover it", async () => {
    conn.getParsedTokenAccountsByOwner.mockResolvedValueOnce({
      value: [
        {
          account: {
            data: { parsed: { info: { tokenAmount: { amount: "1" } } } },
          },
        },
      ],
    });
    await expect(
      buildPaymentTransaction(
        request(),
        Keypair.generate().publicKey.toBase58(),
        USDC_MINT,
      ),
    ).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
  });
});

describe("pickTokenForWalletScan", () => {
  const payer = Keypair.generate().publicKey.toBase58();
  const usdcBalance = (amount: string) =>
    conn.getParsedTokenAccountsByOwner.mockResolvedValueOnce({
      value: [
        {
          account: { data: { parsed: { info: { tokenAmount: { amount } } } } },
        },
      ],
    });

  it("uses USDC when the wallet holds enough", async () => {
    usdcBalance("3688404");
    expect(await pickTokenForWalletScan(request(), payer)).toBe(USDC_MINT);
  });

  it("falls back to SOL when USDC is short", async () => {
    usdcBalance("100");
    expect(await pickTokenForWalletScan(request(), payer)).toBe(WSOL_MINT);
  });
});
