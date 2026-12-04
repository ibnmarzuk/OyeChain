import "server-only";
import { cacheLife } from "next/cache";

// CoinGecko is only ever called from the server so the API key never
// reaches the browser. Set COINGECKO_API_KEY (and optionally
// COINGECKO_API_PLAN=pro) in .env.local or your host's env settings.

const PLAN = process.env.COINGECKO_API_PLAN === "pro" ? "pro" : "demo";
const BASE_URL =
  PLAN === "pro"
    ? "https://pro-api.coingecko.com/api/v3"
    : "https://api.coingecko.com/api/v3";
const KEY_HEADER = PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

async function cg<T>(path: string): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set");
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { accept: "application/json", [KEY_HEADER]: key },
  });
  if (!res.ok) {
    throw new Error(`CoinGecko responded ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export type NairaQuote = {
  id: string;
  ngn: number;
  usd: number;
  ngnChange24h: number | null;
  lastUpdatedAt: number | null;
};

type SimplePrice = Record<
  string,
  {
    ngn?: number;
    usd?: number;
    ngn_24h_change?: number;
    last_updated_at?: number;
  }
>;

// Cached for about a minute so a busy page doesn't burn the
// Demo plan's rate limit. Failures throw and are not cached.
export async function getNairaQuotes(ids: string[]): Promise<NairaQuote[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  const params = new URLSearchParams({
    ids: ids.join(","),
    vs_currencies: "ngn,usd",
    include_24hr_change: "true",
    include_last_updated_at: "true",
  });
  const data = await cg<SimplePrice>(`/simple/price?${params}`);
  return ids.flatMap((id) => {
    const q = data[id];
    if (!q || typeof q.ngn !== "number" || typeof q.usd !== "number") {
      return [];
    }
    return [
      {
        id,
        ngn: q.ngn,
        usd: q.usd,
        ngnChange24h: q.ngn_24h_change ?? null,
        lastUpdatedAt: q.last_updated_at ?? null,
      },
    ];
  });
}

type ExchangeRates = { rates: Record<string, { value: number }> };

// Naira per US dollar, derived from CoinGecko's BTC-based exchange rates.
export async function getNgnPerUsd(): Promise<number> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const { rates } = await cg<ExchangeRates>("/exchange_rates");
  const ngn = rates.ngn?.value;
  const usd = rates.usd?.value;
  if (!(ngn > 0) || !(usd > 0)) throw new Error("NGN/USD rate unavailable");
  return ngn / usd;
}

// Naira per 1 USDC at market rate. This is what payment links lock in.
export async function getUsdcNgnRate(): Promise<number> {
  const [q] = await getNairaQuotes(["usd-coin"]);
  if (!q) throw new Error("USDC/NGN rate unavailable");
  return q.ngn;
}

export type OnchainToken = {
  mint: string;
  name: string;
  symbol: string;
  decimals: number;
  imageUrl: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  coingeckoId: string | null;
};

type OnchainMulti = {
  data: Array<{
    attributes: {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
      image_url: string | null;
      price_usd: string | null;
      total_reserve_in_usd: string | null;
      volume_usd?: { h24?: string | null };
      coingecko_coin_id: string | null;
    };
  }>;
};

const num = (s: string | null | undefined) => {
  const n = s == null ? NaN : Number(s);
  return Number.isFinite(n) ? n : null;
};

const ONCHAIN_BATCH = 30; // Demo plan limit for multi-address lookups

// Long-tail token data from CoinGecko's onchain (GeckoTerminal) endpoints:
// works for any Solana mint with a DEX pool, not just listed coins.
export async function getSolanaTokens(mints: string[]): Promise<OnchainToken[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  const unique = [...new Set(mints)];
  const out: OnchainToken[] = [];
  for (let i = 0; i < unique.length; i += ONCHAIN_BATCH) {
    const batch = unique.slice(i, i + ONCHAIN_BATCH);
    const res = await cg<OnchainMulti>(
      `/onchain/networks/solana/tokens/multi/${batch.join(",")}`,
    );
    for (const { attributes: a } of res.data ?? []) {
      out.push({
        mint: a.address,
        name: a.name,
        symbol: a.symbol,
        decimals: a.decimals,
        imageUrl: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
        priceUsd: num(a.price_usd),
        liquidityUsd: num(a.total_reserve_in_usd),
        volume24hUsd: num(a.volume_usd?.h24),
        coingeckoId: a.coingecko_coin_id,
      });
    }
  }
  return out;
}
