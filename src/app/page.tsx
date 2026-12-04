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

const AUDIENCE = [
  {
    title: "Freelancers",
    body: "A client abroad wants to pay you in crypto. Quote your fee in naira, send one link, and get the exact amount.",
  },
  {
    title: "Small sellers",
    body: "Food, fashion, gadgets, data bundles. Show a QR code at your stall or send a link on WhatsApp.",
  },
  {
    title: "Creators",
    body: "Fans and brands who hold crypto can pay for a shoutout, a class or a tip without asking which coin you take.",
  },
];

const STEPS = [
  {
    title: "Create a link in naira",
    body: "Type the amount, like ₦5,000, and your Solana wallet address. We lock the dollar amount at today's market rate.",
  },
  {
    title: "Your customer pays with what they hold",
    body: "SOL, BONK, JUP, USDC or most Solana tokens. We change it to USDC in the same payment, so they never leave the page.",
  },
  {
    title: "You get the exact amount in USDC",
    body: "A digital dollar, straight to your wallet in seconds. Your page turns green the moment it lands.",
  },
];

const PROMISES = [
  {
    title: "Never underpaid",
    body: "If the conversion comes up even slightly short, the whole payment is cancelled and nothing moves. You get the full amount or nothing.",
  },
  {
    title: "Checked before paying",
    body: "Before your customer pays, we check their token with CoinGecko data and say in plain words if it will cost them extra or might fail.",
  },
  {
    title: "Nobody holds your money",
    body: "Payments go straight from your customer's wallet to yours. OyeChain never touches the funds and charges no fee.",
  },
];

const FAQ = [
  {
    q: "What is USDC?",
    a: "A digital dollar. One USDC is meant to be worth one US dollar, so what you receive doesn't swing in value like other crypto.",
  },
  {
    q: "What do I need to start?",
    a: "A free Solana wallet app such as Phantom or Solflare. Copy your wallet address into the form. There's no account and no sign-up.",
  },
  {
    q: "What does it cost?",
    a: "OyeChain is free. Your customer pays a small Solana network fee, usually a few naira, and their wallet shows it before they approve. If they pay with a token other than USDC, the price they see already includes the small cost of changing it.",
  },
  {
    q: "Is this the rate I'll get at a P2P desk?",
    a: "No. We use CoinGecko's market rate. P2P and exchange rates in Nigeria are often different, so check before you sell.",
  },
  {
    q: "How do I turn USDC into naira?",
    a: "OyeChain doesn't cash out for you. You can keep the USDC, or sell it for naira on an exchange or a P2P desk you trust.",
  },
];

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-xl font-semibold">
      {children}
    </h2>
  );
}

function CardGrid({ items, numbered = false }: { items: { title: string; body: string }[]; numbered?: boolean }) {
  const Tag = numbered ? "ol" : "ul";
  return (
    <Tag className="grid gap-3 sm:grid-cols-3">
      {items.map((s, i) => (
        <li
          key={s.title}
          className="flex flex-col gap-2 rounded-2xl border border-neutral-800 bg-neutral-950 p-4"
        >
          {numbered && (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold">
              {i + 1}
            </span>
          )}
          <p className="font-medium">{s.title}</p>
          <p className="text-sm text-neutral-400">{s.body}</p>
        </li>
      ))}
    </Tag>
  );
}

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
            OyeChain is a free payment link for Nigerians who get paid in crypto. You set the
            price in naira. Your customer pays with whatever Solana token they already have, and
            you receive digital dollars (USDC) for the exact amount you asked for.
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

        <section aria-labelledby="who-heading" className="flex flex-col gap-4">
          <SectionHeading id="who-heading">Who it&apos;s for</SectionHeading>
          <CardGrid items={AUDIENCE} />
        </section>

        <section aria-labelledby="how-heading" className="flex flex-col gap-4">
          <SectionHeading id="how-heading">How it works</SectionHeading>
          <CardGrid items={STEPS} numbered />
        </section>

        <section aria-labelledby="why-heading" className="flex flex-col gap-4">
          <SectionHeading id="why-heading">Why you can trust it</SectionHeading>
          <CardGrid items={PROMISES} />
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

        <section aria-labelledby="faq-heading" className="flex flex-col gap-4">
          <SectionHeading id="faq-heading">Questions</SectionHeading>
          <div className="flex flex-col divide-y divide-neutral-900 rounded-2xl border border-neutral-800 bg-neutral-950">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-4 py-3">
                <summary className="cursor-pointer list-none font-medium marker:hidden">
                  <span className="mr-2 inline-block text-neutral-500 transition group-open:rotate-90">
                    ›
                  </span>
                  {f.q}
                </summary>
                <p className="mt-2 text-sm text-neutral-400">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="text-xs leading-relaxed text-neutral-500">
          Naira prices are CoinGecko&apos;s market rate. Rates on P2P desks and exchanges are
          often different, so check before you trade.
        </p>
      </main>
    </>
  );
}
