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
