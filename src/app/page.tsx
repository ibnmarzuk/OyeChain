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

const STEPS = [
  {
    title: "Create a link in naira",
    body: "Type the amount, like ₦5,000, and your Solana wallet address. We lock the USDC amount at CoinGecko's market rate.",
  },
  {
    title: "Your customer pays with what they hold",
    body: "SOL, BONK, JUP, USDC or most Solana tokens. We swap it to USDC in the same transaction, so they never leave the page.",
  },
  {
    title: "You get the exact amount in USDC",
    body: "A dollar stablecoin, straight to your wallet in seconds. Your page turns green the moment it lands.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-12 px-4 py-10">
        <section className="flex flex-col gap-4">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Charge in naira. Get paid in crypto.
          </h1>
          <p className="text-lg text-neutral-400">
            Send a customer one link. They pay with any Solana token they already have, and you
            receive dollars (USDC) for the exact naira amount you asked for.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/request/new"
              className="rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-500"
            >
              Get paid: create a link
            </Link>
            <a
              href="#prices"
              className="rounded-xl border border-neutral-700 px-6 py-3 font-semibold text-neutral-200 hover:border-neutral-500"
            >
              See naira prices
            </a>
          </div>
          <p className="text-sm text-neutral-500">
            Paying someone? Open the link they sent you. You&apos;ll connect a wallet like
            Phantom and pick a token.
          </p>
        </section>

        <section aria-labelledby="how-heading" className="flex flex-col gap-4">
          <h2 id="how-heading" className="text-xl font-semibold">
            How it works
          </h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="flex flex-col gap-2 rounded-2xl border border-neutral-800 bg-neutral-950 p-4"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold">
                  {i + 1}
                </span>
                <p className="font-medium">{s.title}</p>
                <p className="text-sm text-neutral-400">{s.body}</p>
              </li>
            ))}
          </ol>
          <p className="text-sm text-neutral-500">
            No account and no sign-up. Payments settle on Solana; OyeChain never holds your money.
          </p>
        </section>

        <section
          id="prices"
          aria-labelledby="board-heading"
          className="scroll-mt-6 rounded-2xl border border-neutral-800 bg-neutral-950"
        >
          <div className="flex items-baseline justify-between border-b border-neutral-800 px-4 py-3">
            <h2 id="board-heading" className="font-semibold">
              Live prices in naira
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
          Naira prices are CoinGecko&apos;s market rate. Rates on P2P desks and exchanges are
          often different, so check before you trade.
        </p>
      </main>
    </>
  );
}
