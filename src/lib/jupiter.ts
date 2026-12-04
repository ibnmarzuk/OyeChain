import "server-only";

// Jupiter Swap API v2 /build: returns raw swap instructions (ExactIn only)
// that we compose with our own payment instruction in one transaction.
// Docs: https://developers.jup.ag/docs/api-reference/swap/build.md

const BASE = "https://api.jup.ag/swap/v2";

export type JupInstruction = {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string;
};

export type JupBuild = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  slippageBps: number;
  priceImpactPct: string;
  computeBudgetInstructions: JupInstruction[];
  setupInstructions: JupInstruction[];
  swapInstruction: JupInstruction;
  cleanupInstruction: JupInstruction | null;
  otherInstructions: JupInstruction[];
  addressesByLookupTableAddress: Record<string, string[]> | null;
};

export class NoRouteError extends Error {}

export async function buildSwap(params: {
  inputMint: string;
  outputMint: string;
  amount: bigint;
  taker: string;
  slippageBps?: number;
  /** Cap on accounts the route may touch; lower means a smaller transaction. */
  maxAccounts?: number;
}): Promise<JupBuild> {
  const qs = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amount.toString(),
    taker: params.taker,
    slippageBps: String(params.slippageBps ?? 100),
    maxAccounts: String(params.maxAccounts ?? 48), // leave room for our own instructions
  });
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.JUPITER_API_KEY) headers["x-api-key"] = process.env.JUPITER_API_KEY;
  const res = await fetch(`${BASE}/build?${qs}`, { headers, cache: "no-store" });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    if (res.status === 400) throw new NoRouteError(body.slice(0, 200) || "no route");
    throw new Error(`Jupiter responded ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<JupBuild>;
}
