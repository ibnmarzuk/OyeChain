import { PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { jsonError } from "@/lib/api";
import { fromBaseUnits } from "@/lib/amounts";
import { getNgnPerUsd, getSolanaTokens } from "@/lib/coingecko";
import {
  IS_DEVNET,
  MAINNET_USDC_MINT,
  SOL_DECIMALS,
  USDC_MINT,
  WSOL_MINT,
} from "@/lib/solana/constants";
import { getConnection } from "@/lib/solana/rpc";

const MAX_MINTS = 60;
const LOW_LIQUIDITY_USD = 10_000;

export type WalletToken = {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  decimals: number;
  amount: string;
  uiAmount: number;
  valueNgn: number | null;
  liquidityUsd: number | null;
  lowLiquidity: boolean;
};

// Everything a wallet holds, valued in naira with CoinGecko onchain prices.
export async function GET(_req: Request, ctx: RouteContext<"/api/wallet/[address]/tokens">) {
  const { address } = await ctx.params;
  let owner: PublicKey;
  try {
    owner = new PublicKey(address);
  } catch {
    return jsonError("Invalid wallet address");
  }

  const conn = getConnection();
  const balances = new Map<string, { amount: bigint; decimals: number }>();
  try {
    const [lamports, classic, t22] = await Promise.all([
      conn.getBalance(owner),
      conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID }),
      conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }),
    ]);
    if (lamports > 0) balances.set(WSOL_MINT, { amount: BigInt(lamports), decimals: SOL_DECIMALS });
    for (const { account } of [...classic.value, ...t22.value]) {
      const info = account.data.parsed.info;
      const amount = BigInt(info.tokenAmount.amount as string);
      // Wrapped SOL accounts are skipped: payments spend native SOL, and
      // showing them merged would overstate what can be spent.
      if (amount === 0n || info.mint === WSOL_MINT) continue;
      const prev = balances.get(info.mint)?.amount ?? 0n;
      balances.set(info.mint, { amount: prev + amount, decimals: info.tokenAmount.decimals });
    }
  } catch (err) {
    console.error("[oyechain] wallet balances:", err);
    return jsonError("Couldn't read this wallet from Solana. Try again.", 503);
  }

  // Devnet: only USDC can pay, so only show it. Its price comes from the
  // mainnet USDC listing; devnet mints have no market of their own.
  const mints = (
    IS_DEVNET ? [...balances.keys()].filter((m) => m === USDC_MINT) : [...balances.keys()]
  ).slice(0, MAX_MINTS);
  const lookup = mints.map((m) => (m === USDC_MINT ? MAINNET_USDC_MINT : m));
  let info: Awaited<ReturnType<typeof getSolanaTokens>> = [];
  let ngnPerUsd: number | null = null;
  try {
    [info, ngnPerUsd] = await Promise.all([getSolanaTokens(lookup), getNgnPerUsd()]);
  } catch (err) {
    console.error("[oyechain] token prices:", err);
  }
  const byMint = new Map(info.map((t) => [t.mint === MAINNET_USDC_MINT ? USDC_MINT : t.mint, t]));

  const tokens: WalletToken[] = mints.map((mint) => {
    const { amount, decimals } = balances.get(mint)!;
    const t = byMint.get(mint);
    const uiAmount = fromBaseUnits(amount, decimals);
    const valueNgn =
      t?.priceUsd != null && ngnPerUsd != null ? uiAmount * t.priceUsd * ngnPerUsd : null;
    return {
      mint,
      symbol: mint === WSOL_MINT ? "SOL" : (t?.symbol ?? `${mint.slice(0, 4)}…`),
      name: mint === WSOL_MINT ? "Solana" : (t?.name ?? "Unknown token"),
      imageUrl: t?.imageUrl ?? null,
      decimals,
      amount: amount.toString(),
      uiAmount,
      valueNgn,
      liquidityUsd: t?.liquidityUsd ?? null,
      lowLiquidity: (t?.liquidityUsd ?? 0) < LOW_LIQUIDITY_USD,
    };
  });
  tokens.sort((a, b) => (b.valueNgn ?? -1) - (a.valueNgn ?? -1));
  return Response.json({ tokens, ngnPerUsd });
}
