import { PublicKey } from "@solana/web3.js";
import { jsonError } from "@/lib/api";
import { getNgnPerUsd, getSolanaTokens, getTokenSafety } from "@/lib/coingecko";
import { tryDecodeRequest } from "@/lib/payment-link";
import { IS_DEVNET, USDC_DECIMALS, USDC_MINT } from "@/lib/solana/constants";
import { checkToken } from "@/lib/token-check";

// Plain-language check of the token a customer is about to pay with, from
// CoinGecko onchain market and token security data.
export async function GET(request: Request, ctx: RouteContext<"/api/token-check/[mint]">) {
  const { mint } = await ctx.params;
  try {
    new PublicKey(mint);
  } catch {
    return jsonError("Invalid token");
  }
  const req = tryDecodeRequest(new URL(request.url).searchParams.get("d"));
  if (!req) return jsonError("Invalid payment link");
  // USDC needs no swap, and devnet only takes USDC.
  if (mint === USDC_MINT || IS_DEVNET) return Response.json({ check: null });

  try {
    const [[token], ngnPerUsd, safety] = await Promise.all([
      getSolanaTokens([mint]),
      getNgnPerUsd(),
      // Security data is a bonus: a missing field or a plan limit
      // shouldn't hide the market check.
      getTokenSafety(mint).catch((err) => {
        console.error("[oyechain] token safety:", err);
        return null;
      }),
    ]);
    const check = checkToken({
      symbol: token?.symbol ?? `${mint.slice(0, 4)}…`,
      // Size by the USDC amount locked into the link, which is what gets swapped.
      paymentUsd: Number(req.usdc) / 10 ** USDC_DECIMALS,
      ngnPerUsd,
      liquidityUsd: token?.liquidityUsd ?? null,
      safety,
    });
    return Response.json({ check });
  } catch (err) {
    console.error("[oyechain] token check:", err);
    return jsonError("Couldn't check this token right now.", 503);
  }
}
