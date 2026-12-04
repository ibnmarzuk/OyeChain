import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { getNairaQuotes, type NairaQuote } from "@/lib/coingecko";
import { formatNaira, formatPercent, formatUsd } from "@/lib/format";
import { BOARD_TOKENS } from "@/lib/tokens";

async function loadQuotes(): Promise<NairaQuote[] | null> {
  // Render at request time; the CoinGecko call itself is cached.
  await connection();
  try {
    return await getNairaQuotes(BOARD_TOKENS.map((t) => t.id));
  } catch (err) {
    console.error("[oyechain] price board:", err);
    return null;
  }
}

async function PriceRows() {
  const quotes = await loadQuotes();
  if (quotes === null) {
    return (
      <p className="px-4 py-6 text-sm text-red-400">
        Prices are unavailable right now. Try again in a minute.
      </p>
    );
  }
  const byId = new Map(quotes.map((q) => [q.id, q]));
  const updated = quotes.reduce((a, q) => Math.max(a, q.lastUpdatedAt ?? 0), 0);

  return (
    <>
      <ul className="divide-y divide-neutral-900">
        {BOARD_TOKENS.map((t) => {
          const q = byId.get(t.id);
          const change = q?.ngnChange24h;
          return (
            <li key={t.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="font-medium">{t.symbol}</p>
                <p className="text-xs text-neutral-500">{t.name}</p>
              </div>
              <div className="text-right">
                <p className="font-mono tabular-nums">
                  {q ? formatNaira(q.ngn) : "—"}
                </p>
                <p className="text-xs text-neutral-500 tabular-nums">
                  {q ? formatUsd(q.usd) : ""}
                  {change != null && (
                    <span
                      className={
                        change >= 0 ? "ml-2 text-emerald-400" : "ml-2 text-red-400"
                      }
                    >
                      {formatPercent(change)}
                    </span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {updated > 0 && (
        <p className="px-4 pb-3 text-right text-xs text-neutral-500">
          Updated{" "}
          {new Date(updated * 1000).toLocaleTimeString("en-NG", {
            timeZone: "Africa/Lagos",
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          WAT
        </p>
      )}
    </>
  );
}

export default function Home() {
  return (
    <>
    <SiteHeader />
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-4xl font-bold tracking-tight">
          Price in naira. Get paid in any Solana token.
        </h1>
        <p className="text-neutral-400">
          Make a payment link in naira. Your customer pays with SOL, BONK, JUP or almost any
          token they hold, and you receive the exact amount in USDC, settled on Solana in
          seconds.
        </p>
        <Link
          href="/request/new"
          className="self-start rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-500"
        >
          Create a payment link
        </Link>
      </header>

      <section
        aria-labelledby="board-heading"
        className="rounded-2xl border border-neutral-800 bg-neutral-950"
      >
        <div className="flex items-baseline justify-between border-b border-neutral-800 px-4 py-3">
          <h2 id="board-heading" className="font-semibold">
            Price board
          </h2>
          <span className="text-xs text-neutral-500">Market rate, not P2P rate</span>
        </div>

        <Suspense
          fallback={<p className="px-4 py-6 text-sm text-neutral-500">Loading prices…</p>}
        >
          <PriceRows />
        </Suspense>

        <footer className="border-t border-neutral-800 px-4 py-3">
          <CoinGeckoAttribution />
        </footer>
      </section>

      <p className="text-xs leading-relaxed text-neutral-500">
        Naira prices are CoinGecko&apos;s market rate. Rates on P2P desks and
        exchanges are often different, so check before you trade.
      </p>
    </main>
    </>
  );
}
