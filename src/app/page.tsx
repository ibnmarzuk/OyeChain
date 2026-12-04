import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { getNairaQuotes, type NairaQuote } from "@/lib/coingecko";
import { formatNaira, formatPercent } from "@/lib/format";
import { BOARD_TOKENS } from "@/lib/tokens";

// ---------- Live prices (compact) ----------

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

async function PriceGrid() {
  const quotes = await loadQuotes();
  if (quotes === null) {
    return (
      <p className="py-8 text-center text-sm text-red-400">
        Prices are unavailable right now. Try again in a minute.
      </p>
    );
  }
  const byId = new Map(quotes.map((q) => [q.id, q]));
  const updated = quotes.reduce((a, q) => Math.max(a, q.lastUpdatedAt ?? 0), 0);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {BOARD_TOKENS.map((t) => {
          const q = byId.get(t.id);
          const change = q?.ngnChange24h;
          return (
            <li
              key={t.id}
              className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold">{t.symbol}</p>
                {change != null && (
                  <span
                    className={`text-xs tabular-nums ${change >= 0 ? "text-emerald-400" : "text-red-400"}`}
                  >
                    {formatPercent(change)}
                  </span>
                )}
              </div>
              <p className="mt-1 truncate font-mono text-lg tabular-nums">
                {q ? formatNaira(q.ngn) : "—"}
              </p>
              <p className="text-xs text-neutral-500">{t.name}</p>
            </li>
          );
        })}
      </ul>
      {updated > 0 && (
        <p className="mt-3 text-right text-xs text-neutral-500">
          Updated{" "}
          {new Date(updated * 1000).toLocaleTimeString("en-NG", {
            timeZone: "Africa/Lagos",
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          WAT · 24h change
        </p>
      )}
    </>
  );
}

// ---------- Content ----------

const STEPS = [
  {
    title: "Create a link in naira",
    body: "Type the amount, like ₦5,000, and paste your Solana wallet address. You get a link and a QR code.",
  },
  {
    title: "Your customer pays with what they have",
    body: "They open the link, connect a wallet like Phantom and pick any token they hold: SOL, BONK, JUP, USDC and more.",
  },
  {
    title: "You receive the exact amount",
    body: "We change their token into digital dollars (USDC) in the same payment. Your page turns green the moment it lands.",
  },
];

const AUDIENCE = [
  {
    icon: "💻",
    title: "Freelancers",
    body: "A client abroad wants to pay in crypto. Quote your fee in naira and send one link.",
  },
  {
    icon: "🛍️",
    title: "Small sellers",
    body: "Food, fashion, gadgets. Show a QR code at your stall or share the link on WhatsApp.",
  },
  {
    icon: "🎙️",
    title: "Creators",
    body: "Take payment for a shoutout, a class or a tip without asking fans which coin they hold.",
  },
];

const TRUST = [
  {
    title: "You're never underpaid",
    body: "If the conversion comes up even slightly short, the whole payment is cancelled and nothing moves. You get the full amount or nothing.",
  },
  {
    title: "Every token is checked first",
    body: "Before your customer pays, we check their token with CoinGecko data and say in plain words if it will cost extra or might fail.",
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
    a: "OyeChain is free. Your customer pays a small Solana network fee, usually a few naira, and sees it in their wallet before they approve. If they pay with a token other than USDC, the amount they see already includes the small cost of changing it.",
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

// ---------- Building blocks ----------

function Section({
  id,
  eyebrow,
  title,
  intro,
  tinted = false,
  children,
}: {
  id?: string;
  tinted?: boolean;
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={`scroll-mt-20 py-14 sm:py-20 ${tinted ? "border-y border-neutral-900 bg-neutral-950/60" : ""}`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-emerald-400">
          {eyebrow}
        </p>
        <h2
          id={id ? `${id}-title` : undefined}
          className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl"
        >
          {title}
        </h2>
        {intro && (
          <p className="mt-4 max-w-2xl text-lg text-neutral-400">{intro}</p>
        )}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

function PrimaryButton({ children }: { children: ReactNode }) {
  return (
    <Link
      href="/request/new"
      className="inline-flex items-center justify-center rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-500"
    >
      {children}
    </Link>
  );
}

/** An illustration of the customer's payment screen, not live data. */
function PaymentMockup() {
  const rows = [
    {
      sym: "SOL",
      note: "Easy to swap",
      value: "₦41,300",
      ok: true,
      color: "bg-violet-600",
    },
    {
      sym: "BONK",
      note: "Easy to swap",
      value: "₦12,800",
      ok: true,
      color: "bg-orange-500",
    },
    {
      sym: "USDC",
      note: "No swap needed",
      value: "₦2,700",
      ok: false,
      color: "bg-blue-600",
    },
  ];
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-emerald-500/10 blur-2xl" />
      <div className="relative rounded-3xl border border-neutral-800 bg-neutral-950 p-5 shadow-2xl">
        <p className="text-center text-sm text-neutral-400">Jollof rice x2</p>
        <p className="text-center text-4xl font-bold tracking-tight">₦5,000</p>
        <p className="text-center text-sm text-neutral-500">
          Paid to Mama Put&apos;s wallet in USDC
        </p>
        <p className="mt-5 text-xs font-medium uppercase tracking-wider text-neutral-500">
          Pay with
        </p>
        <ul className="mt-2 divide-y divide-neutral-900">
          {rows.map((r) => (
            <li
              key={r.sym}
              className={`flex items-center justify-between py-2.5 ${r.ok ? "" : "opacity-40"}`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white ${r.color}`}
                >
                  {r.sym[0]}
                </span>
                <div>
                  <p className="text-sm font-medium">{r.sym}</p>
                  <p className="text-xs text-neutral-500">
                    {r.ok ? r.note : "Not enough"}
                  </p>
                </div>
              </div>
              <p className="text-sm tabular-nums">{r.value}</p>
            </li>
          ))}
        </ul>
        <div className="mt-3 rounded-xl border border-emerald-900 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300">
          ✓ SOL looks fine to pay with
        </div>
        <div className="mt-3 rounded-xl bg-emerald-600 py-3 text-center text-sm font-semibold text-white">
          Pay ₦5,000
        </div>
      </div>
      <p className="relative mt-3 text-center text-xs text-neutral-600">
        Example of the payment screen
      </p>
    </div>
  );
}

// ---------- Page ----------

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-gradient-to-b from-emerald-950/40 to-transparent" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-20 lg:grid-cols-2 lg:pb-24">
            <div>
              <p className="inline-flex rounded-full border border-neutral-800 px-3 py-1 text-xs text-neutral-400">
                Free · No sign-up · Built on Solana
              </p>
              <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
                Price it in naira.
                <br />
                <span className="text-emerald-400">Get paid in crypto.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-neutral-400">
                Send your customer one link. They pay with whatever crypto they
                already have, and you receive the exact naira amount in digital
                dollars.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <PrimaryButton>Create a payment link</PrimaryButton>
                <a
                  href="#how"
                  className="inline-flex items-center justify-center rounded-full border border-neutral-700 px-6 py-3 font-semibold text-neutral-200 hover:border-neutral-500"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-4 text-sm text-neutral-500">
                Paying someone? Just open the link they sent you.
              </p>
            </div>
            <PaymentMockup />
          </div>
        </section>

        {/* Problem */}
        <section className="border-y border-neutral-900 bg-neutral-950/60">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-2 md:items-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Your customer has crypto. Just not the one you asked for.
            </h2>
            <div className="flex flex-col gap-3 text-neutral-400">
              <p>
                You think in naira. Their wallet shows SOL, BONK or some other
                coin. Asking them to &ldquo;send 3.68 USDC&rdquo; means they
                first have to go and buy USDC.
              </p>
              <p className="text-neutral-200">
                With OyeChain they pay with what they hold, and you still get
                exactly what you charged.
              </p>
            </div>
          </div>
        </section>

        <Section
          id="how"
          eyebrow="How it works"
          title="Three steps. About a minute."
        >
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="relative rounded-2xl border border-neutral-800 bg-neutral-950 p-6"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 font-bold">
                  {i + 1}
                </span>
                <p className="mt-4 text-lg font-semibold">{s.title}</p>
                <p className="mt-2 text-neutral-400">{s.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section
          eyebrow="Who it's for"
          title="For Nigerians who get paid in crypto."
        >
          <ul className="grid gap-4 md:grid-cols-3">
            {AUDIENCE.map((a) => (
              <li
                key={a.title}
                className="rounded-2xl border border-neutral-800 bg-neutral-950 p-6"
              >
                <span className="text-3xl" aria-hidden="true">
                  {a.icon}
                </span>
                <p className="mt-3 text-lg font-semibold">{a.title}</p>
                <p className="mt-2 text-neutral-400">{a.body}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          eyebrow="Safe by design"
          tinted
          title="Built so nobody gets burned."
          intro="Crypto can be confusing. OyeChain handles the hard parts and tells your customer what they need to know, in plain words."
        >
          <ul className="grid gap-4 md:grid-cols-3">
            {TRUST.map((t) => (
              <li
                key={t.title}
                className="rounded-2xl border border-neutral-800 bg-neutral-950 p-6"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-950 text-emerald-400">
                  ✓
                </span>
                <p className="mt-4 text-lg font-semibold">{t.title}</p>
                <p className="mt-2 text-neutral-400">{t.body}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          id="prices"
          eyebrow="Live prices"
          title="What crypto is worth in naira, right now."
          intro="CoinGecko's market rate. P2P and exchange rates are often different, so check before you trade."
        >
          <Suspense
            fallback={
              <p className="py-8 text-center text-sm text-neutral-500">
                Loading prices…
              </p>
            }
          >
            <PriceGrid />
          </Suspense>
          <div className="mt-2">
            <CoinGeckoAttribution />
          </div>
        </Section>

        <Section id="faq" eyebrow="Questions" title="Good to know.">
          <div className="divide-y divide-neutral-900 rounded-2xl border border-neutral-800 bg-neutral-950">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="text-xl text-neutral-500 transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-neutral-400">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* Closing call to action */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <div className="rounded-3xl bg-gradient-to-br from-emerald-700 to-emerald-900 px-6 py-12 text-center sm:py-16">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to get paid?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-emerald-100">
              Make your first payment link in under a minute. No account needed.
            </p>
            <Link
              href="/request/new"
              className="mt-8 inline-flex rounded-full bg-white px-6 py-3 font-semibold text-emerald-900 hover:bg-emerald-50"
            >
              Create a payment link
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-neutral-500 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2 text-neutral-300">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={24} height={24} />
            <span className="font-semibold">OyeChain</span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/request/new" className="hover:text-white">
              Get paid
            </Link>
            <a href="#how" className="hover:text-white">
              How it works
            </a>
            <a href="#prices" className="hover:text-white">
              Prices
            </a>
            <a href="#faq" className="hover:text-white">
              FAQ
            </a>
            <a
              href="https://github.com/ibnmarzuk/OyeChain"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white"
            >
              GitHub
            </a>
          </nav>
          <div className="flex flex-col gap-1 md:items-end">
            <CoinGeckoAttribution />
            <p className="text-xs">Payments settle on Solana.</p>
          </div>
        </div>
      </footer>
    </>
  );
}
