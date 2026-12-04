// Plain-language checks shown before a customer pays with a token. The
// customer is selling this token for USDC, so what matters to them is
// whether the swap will be cheap and go through. The merchant always
// receives USDC, so they carry none of this token's risk.

import { formatNaira } from "@/lib/format";
import type { TokenSafety } from "@/lib/coingecko";

export type CheckLine = { ok: boolean; text: string };
export type TokenCheck = { verdict: "good" | "careful"; lines: CheckLine[] };

/** A payment bigger than this share of the token's market moves its price. */
export const MAX_MARKET_SHARE = 0.02;
export const SMALL_MARKET_USD = 10_000;
/** Below this market size we also show the creator-control checks. */
export const SAFETY_CHECK_BELOW_USD = 1_000_000;
export const CONCENTRATED_TOP10_PCT = 70;

export function checkToken(input: {
  symbol: string;
  paymentUsd: number;
  ngnPerUsd: number;
  liquidityUsd: number | null;
  safety: TokenSafety | null;
}): TokenCheck {
  const { symbol, paymentUsd, ngnPerUsd, liquidityUsd, safety } = input;
  const lines: CheckLine[] = [];

  if (liquidityUsd == null || liquidityUsd <= 0) {
    lines.push({
      ok: false,
      text: `We found no trading data for ${symbol}, so swapping it may fail or cost more.`,
    });
  } else {
    const market = formatNaira(liquidityUsd * ngnPerUsd);
    if (paymentUsd / liquidityUsd > MAX_MARKET_SHARE) {
      lines.push({
        ok: false,
        text: `${symbol} has a small market (about ${market} available to trade). This payment is big enough to push its price, so SOL or USDC will cost you less.`,
      });
    } else if (liquidityUsd < SMALL_MARKET_USD) {
      lines.push({
        ok: false,
        text: `${symbol} has a small market (about ${market} available to trade). The swap may cost a little more than usual.`,
      });
    } else {
      lines.push({
        ok: true,
        text: `Easy to swap: about ${market} of ${symbol} is available to trade.`,
      });
    }
  }

  const small = liquidityUsd == null || liquidityUsd < SAFETY_CHECK_BELOW_USD;
  if (small && safety) {
    if (safety.freezeAuthority) {
      lines.push({
        ok: false,
        text: `Its creator can freeze ${symbol}, which could stop this payment from going through.`,
      });
    }
    if (safety.mintAuthority) {
      lines.push({
        ok: false,
        text: `Its creator can still make more ${symbol}, so its price can drop quickly.`,
      });
    }
    if (safety.top10HoldersPct != null && safety.top10HoldersPct >= CONCENTRATED_TOP10_PCT) {
      lines.push({
        ok: false,
        text: `${Math.round(safety.top10HoldersPct)}% of all ${symbol} sits in 10 wallets, so its price can swing hard.`,
      });
    }
  }

  return { verdict: lines.every((l) => l.ok) ? "good" : "careful", lines };
}
