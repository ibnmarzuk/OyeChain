import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LandingNav, ArrowBadge } from "@/components/LandingNav";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { getNairaQuotes, type NairaQuote } from "@/lib/coingecko";
import { formatNaira, formatPercent } from "@/lib/format";
import { BOARD_TOKENS } from "@/lib/tokens";
import { Icon, Mini } from "@/components/Icons";
import { TokenLogo } from "@/components/TokenLogo";
import { PhoneFrame } from "@/components/PhoneFrame";
import { Logo } from "@/components/Logo";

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
      <p className="py-8 text-center text-sm text-red-500">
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
              className="rounded-2xl border border-black/5 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,18,0.04)]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-semibold">
                  <TokenLogo symbol={t.symbol} size={24} />
                  {t.symbol}
                </p>
                {change != null && (
                  <span
                    className={`text-xs tabular-nums ${change >= 0 ? "text-emerald-600" : "text-red-500"}`}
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
    icon: Icon.laptop,
    tone: "bg-sky-100 text-sky-700",
    title: "Freelancers",
    body: "A client abroad wants to pay in crypto. Quote your fee in naira and send one link.",
  },
  {
    icon: Icon.bag,
    tone: "bg-amber-100 text-amber-700",
    title: "Small sellers",
    body: "Food, fashion, gadgets. Show a QR code at your stall or share the link on WhatsApp.",
  },
  {
    icon: Icon.mic,
    tone: "bg-fuchsia-100 text-fuchsia-700",
    title: "Creators",
    body: "Take payment for a shoutout, a class or a tip without asking fans which coin they hold.",
  },
  {
    icon: Icon.wallet,
    tone: "bg-emerald-100 text-emerald-700",
    title: "Everyone else",
    body: "Rent, school fees, event tickets, or a friend paying you back. If you can name a naira price, you can send a link.",
  },
];

const TRUST = [
  {
    icon: Icon.shield,
    title: "You're never underpaid",
    body: "If the conversion comes up even slightly short, the whole payment is cancelled and nothing moves. You get the full amount or nothing.",
  },
  {
    icon: Icon.search,
    title: "Every token is checked first",
    body: "Before your customer pays, we check their token with CoinGecko data and say in plain words if it will cost extra or might fail.",
  },
  {
    icon: Icon.lock,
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


function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <p
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${dark ? "border-white/15 text-emerald-300" : "border-black/10 bg-white text-emerald-700"}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      {children}
    </p>
  );
}

function Section({
  id,
  eyebrow,
  title,
  intro,
  dark = false,
  children,
}: {
  id?: string;
  dark?: boolean;
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={`scroll-mt-24 py-16 sm:py-24 ${dark ? "bg-[#0f1712] text-white" : ""}`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
        <h2
          id={id ? `${id}-title` : undefined}
          className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl"
        >
          {title}
        </h2>
        {intro && (
          <p
            className={`mt-4 max-w-2xl text-lg ${dark ? "text-neutral-400" : "text-neutral-600"}`}
          >
            {intro}
          </p>
        )}
        <div className="mt-10 sm:mt-12">{children}</div>
      </div>
    </section>
  );
}

function PrimaryButton({ children }: { children: ReactNode }) {
  return (
    <Link
      href="/request/new"
      className="group inline-flex items-center justify-center gap-3 rounded-full bg-[#0f1712] py-2 pl-6 pr-2 font-semibold text-white shadow-lg shadow-black/10 transition hover:bg-black active:scale-[0.97]"
    >
      {children}
      <ArrowBadge />
    </Link>
  );
}

const TOKENS = ["SOL", "BONK", "JUP", "WIF"];

function TokenDot({ sym, size = 40 }: { sym: string; size?: number }) {
  return (
    <span className="rounded-full bg-white p-0.5 shadow-md ring-2 ring-white">
      <TokenLogo symbol={sym} size={size} />
    </span>
  );
}

/** A small status card that floats around the hero phone. */
function StatusCard({
  icon,
  title,
  sub,
  className,
  highlight = false,
}: {
  icon: ReactNode;
  title: ReactNode;
  sub: string;
  className: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`absolute z-20 flex items-center gap-2.5 rounded-2xl border px-3 py-2 shadow-[0_12px_30px_rgba(15,23,18,0.12)] sm:px-3.5 sm:py-2.5 ${highlight ? "border-emerald-500/30 bg-emerald-50" : "border-black/5 bg-white"} ${className}`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold sm:h-8 sm:w-8 ${highlight ? "bg-emerald-600 text-white" : "bg-[#0f1712] text-emerald-300"}`}
      >
        {icon}
      </span>
      <div className="leading-tight">
        <p className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0f1712] sm:text-sm">
          {title}
        </p>
        <p className="whitespace-nowrap text-[11px] text-neutral-500 sm:text-xs">{sub}</p>
      </div>
    </div>
  );
}

/** The customer's payment screen, drawn after the real /pay page. Not live data. */
function PhoneScreen() {
  const rows = [
    { sym: "SOL", note: "Easy to swap", value: "₦41,300", ok: true },
    { sym: "BONK", note: "Easy to swap", value: "₦12,800", ok: true },
    { sym: "USDC", note: "Not enough", value: "₦2,700", ok: false },
  ];
  return (
    <PhoneFrame className="z-10 w-[224px] sm:w-[256px]">
      <div className="flex h-full flex-col px-3 pb-5 pt-[44px] text-[#0f1712]">
        <div className="flex items-center justify-between rounded-full bg-white py-1 pl-2.5 pr-1 shadow-sm">
          <span className="flex items-center gap-1 text-[10px] font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={14} height={14} />
            Oye<span className="-ml-1 text-emerald-600">Chain</span>
          </span>
          <span className="rounded-full bg-[#0f1712] px-2 py-0.5 text-[8px] font-semibold text-white">
            Get paid
          </span>
        </div>
        <div className="mt-2.5 flex flex-1 flex-col rounded-[1.4rem] bg-white px-3 py-3 shadow-[0_1px_2px_rgba(15,23,18,0.06)]">
          <p className="text-center text-[10px] text-neutral-500">Jollof rice x2</p>
          <p className="text-center text-[28px] font-bold leading-tight tracking-tight">₦5,000</p>
          <p className="text-center text-[10px] text-neutral-500">= 3.68 USDC</p>
          <p className="mt-0.5 text-center text-[8px] text-neutral-400">
            Market rate, locked · Not a P2P rate
          </p>
          <p className="mt-3 text-[10px] font-semibold">Pay with</p>
          <ul className="mt-1 divide-y divide-black/5">
            {rows.map((r) => (
              <li
                key={r.sym}
                className={`flex items-center justify-between py-1.5 ${r.ok ? "" : "opacity-40"}`}
              >
                <div className="flex items-center gap-2">
                  <TokenLogo
                    symbol={r.sym}
                    size={22}
                    className={r.sym === "SOL" ? "ring-2 ring-emerald-500 ring-offset-1" : ""}
                  />
                  <div className="leading-tight">
                    <p className="text-[10px] font-semibold">{r.sym}</p>
                    <p className="text-[8px] text-neutral-500">{r.note}</p>
                  </div>
                </div>
                <p className="text-[10px] tabular-nums">{r.value}</p>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex items-center justify-between border-t border-black/5 pt-2 text-[9px] text-neutral-500">
            <span>Merchant receives</span>
            <span className="font-semibold text-[#0f1712]">₦5,000 in USDC</span>
          </div>
          <div className="mt-2 flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[9px] font-medium text-emerald-700">
            <Mini.tick size={10} /> SOL looks fine to pay with
          </div>
          <div className="mt-auto rounded-full bg-[#0f1712] py-2 text-center text-[11px] font-semibold text-white">
            Pay ₦5,000
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
}

/** Hero visual: the real payment screen, a dotted sphere, and status cards. */
function HeroVisual() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto flex h-[520px] w-full max-w-[540px] items-center justify-center sm:h-[600px]"
    >
      {/* Dotted sphere */}
      <svg
        viewBox="0 0 400 400"
        className="absolute h-[340px] w-[340px] sm:h-[440px] sm:w-[440px]"
      >
        <defs>
          <radialGradient id="sphere" cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#1f7a55" />
            <stop offset="0.55" stopColor="#0f4a33" />
            <stop offset="1" stopColor="#0a2e21" />
          </radialGradient>
          <pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="5" r="1.4" fill="#6ee7b7" />
          </pattern>
          <radialGradient id="dotfade" cx="40%" cy="35%" r="65%">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.05" />
          </radialGradient>
          <mask id="dotmask">
            <circle cx="200" cy="200" r="168" fill="url(#dotfade)" />
          </mask>
        </defs>
        <circle cx="200" cy="200" r="168" fill="url(#sphere)" />
        <rect width="400" height="400" fill="url(#dots)" mask="url(#dotmask)" />
        <ellipse
          cx="200"
          cy="200"
          rx="196"
          ry="70"
          fill="none"
          stroke="#34d399"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          transform="rotate(-18 200 200)"
        />
        <circle cx="22" cy="258" r="5" fill="#a7f3d0" />
        <circle cx="22" cy="258" r="11" fill="#34d399" fillOpacity="0.25" />
        <circle cx="380" cy="140" r="5" fill="#a7f3d0" />
        <circle cx="380" cy="140" r="11" fill="#34d399" fillOpacity="0.25" />
      </svg>

      <div className="float-y relative z-10">
        <PhoneScreen />
      </div>

      <StatusCard
        icon={<Mini.link size={15} />}
        title="Link sent"
        sub="₦5,000 · Jollof rice x2"
        className="left-0 top-4 sm:-left-6 sm:top-10"
      />
      <StatusCard
        icon={<Mini.swap size={15} />}
        title={
          <>
            <TokenLogo symbol="BONK" size={16} /> BONK
            <Mini.arrowRight size={13} className="text-neutral-400" />
            <TokenLogo symbol="USDC" size={16} /> USDC
          </>
        }
        sub="In the same payment"
        className="hidden sm:-right-10 sm:top-[26%] sm:flex"
      />
      <StatusCard
        icon={<Mini.shield size={15} />}
        title="Token checked"
        sub="With CoinGecko data"
        className="bottom-[30%] left-0 hidden sm:flex sm:-left-12"
      />
      <StatusCard
        icon={<Mini.tick size={15} />}
        title="Paid"
        sub="+3.68 USDC in your wallet"
        highlight
        className="bottom-0 right-0 sm:-right-4 sm:bottom-8"
      />
    </div>
  );
}

type Job = [job: string, price: string, token: string];

const JOBS_A: Job[] = [
  ["Logo design", "₦45,000", "BONK"],
  ["Jollof tray", "₦18,500", "SOL"],
  ["Ankara dress", "₦32,000", "USDT"],
  ["Wedding shoot", "₦250,000", "JUP"],
  ["Maths lessons", "₦15,000", "WIF"],
  ["Phone repair", "₦9,000", "USDC"],
];
const JOBS_B: Job[] = [
  ["Shoutout", "₦20,000", "WIF"],
  ["Hair braiding", "₦12,000", "SOL"],
  ["Event ticket", "₦7,500", "BONK"],
  ["Website", "₦350,000", "JUP"],
  ["Rent share", "₦120,000", "USDC"],
  ["Voice-over", "₦40,000", "JTO"],
];

function JobRow({ jobs, reverse = false }: { jobs: Job[]; reverse?: boolean }) {
  const all = [...jobs, ...jobs];
  return (
    <div className="flex overflow-hidden">
      <ul className={`flex shrink-0 gap-3 pr-3 ${reverse ? "marquee-reverse" : "marquee"}`}>
        {all.map(([job, price, token], k) => (
          <li
            key={k}
            className="flex items-center gap-3 whitespace-nowrap rounded-full border border-black/5 bg-white py-1.5 pl-5 pr-1.5 shadow-[0_1px_2px_rgba(15,23,18,0.05)]"
          >
            <span className="text-sm text-neutral-700 sm:text-base">{job}</span>
            <span className="font-mono text-sm font-semibold text-[#0f1712] sm:text-base">
              {price}
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-[#f4f3ee] py-1 pl-1 pr-3 text-xs text-neutral-600">
              <TokenLogo symbol={token} size={22} />
              paid in {token}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Real naira jobs, each paid with a different coin: the promise in one strip. */
function JobStrip() {
  return (
    <section aria-labelledby="jobs-title" className="pb-8 pt-4 sm:pb-10 sm:pt-2">
      <h2
        id="jobs-title"
        className="mx-auto max-w-4xl px-4 text-center text-3xl tracking-tight sm:text-4xl"
      >
        <span className="font-light">Any job. Any naira price.</span>
        <br />
        <span className="font-bold">Paid with any coin.</span>
      </h2>
      <div
        aria-hidden="true"
        className="mt-6 flex flex-col gap-3 [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)] sm:mt-8"
      >
        <JobRow jobs={JOBS_A} />
        <JobRow jobs={JOBS_B} reverse />
      </div>
    </section>
  );
}

/** Any token in, exact naira amount out: the idea in one picture. */
function FlowDiagram() {
  return (
    <div
      aria-label="Your customer's token is swapped to USDC in one payment, and you receive the exact naira amount"
      role="img"
      className="grid items-center gap-4 rounded-3xl border border-black/5 bg-gradient-to-br from-white to-emerald-50 p-6 shadow-[0_1px_2px_rgba(15,23,18,0.04)] sm:p-8 md:grid-cols-[1fr_auto_1fr_auto_1fr]"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex -space-x-3">
          {TOKENS.map((t) => (
            <TokenDot key={t} sym={t} />
          ))}
        </div>
        <p className="font-semibold">Any token they hold</p>
        <p className="text-sm text-neutral-500">SOL, BONK, JUP, WIF…</p>
      </div>
      <span className="mx-auto rotate-90 text-neutral-400 md:rotate-0">{Icon.arrow}</span>
      <div className="flex flex-col items-center gap-3 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon.svg"
          alt=""
          width={48}
          height={48}
          className="rounded-xl shadow-lg shadow-emerald-900/20"
        />
        <p className="font-semibold">Changed in one payment</p>
        <p className="text-sm text-neutral-500">Checked first, never short</p>
      </div>
      <span className="mx-auto rotate-90 text-neutral-400 md:rotate-0">{Icon.arrow}</span>
      <div className="flex flex-col items-center gap-3 text-center">
        <TokenDot sym="USDC" size={48} />
        <p className="font-semibold">₦5,000 in your wallet</p>
        <p className="text-sm text-neutral-500">As digital dollars (USDC)</p>
      </div>
    </div>
  );
}

/** Tiny picture of each step, drawn with the app's own UI pieces. */
function StepVisual({ step }: { step: number }) {
  const frame =
    "flex h-28 flex-col justify-center gap-2 rounded-xl bg-[#0f1712] p-3 text-neutral-100";
  if (step === 0) {
    return (
      <div aria-hidden="true" className={frame}>
        <div className="rounded-lg border border-white/10 px-3 py-1.5 text-lg font-semibold tabular-nums">
          ₦ 5,000
        </div>
        <div className="flex items-center gap-2">
          <span className="flex-1 truncate rounded-full bg-emerald-950 px-3 py-1 text-xs text-emerald-300">
            oyechain.vercel.app/pay?d=…
          </span>
          <span className="grid h-7 w-7 grid-cols-3 gap-px rounded bg-white p-1">
            {[1, 0, 1, 0, 1, 0, 1, 1, 0].map((on, k) => (
              <span key={k} className={on ? "bg-black" : "bg-white"} />
            ))}
          </span>
        </div>
      </div>
    );
  }
  if (step === 1) {
    return (
      <div aria-hidden="true" className={frame}>
        <div className="flex items-center gap-2">
          {TOKENS.map((t, k) => (
            <TokenLogo
              key={t}
              symbol={t}
              size={32}
              className={k === 0 ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0f1712]" : "opacity-60"}
            />
          ))}
        </div>
        <div className="rounded-lg bg-emerald-600 py-1.5 text-center text-sm font-semibold text-white">
          Pay ₦5,000
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className={`${frame} items-center`}>
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-lg text-white">
        <Mini.tick size={20} />
      </span>
      <p className="text-sm font-semibold text-emerald-300">Paid · +3.68 USDC</p>
    </div>
  );
}

const CARD =
  "rounded-3xl border border-black/5 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,18,0.04)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(15,23,18,0.08)]";

// ---------- Page ----------

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip bg-[#f4f3ee] text-[#0f1712] [color-scheme:light]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-72 right-[-18%] h-[760px] w-[760px] rounded-full bg-[radial-gradient(circle,rgba(110,231,183,0.32)_0%,rgba(110,231,183,0.12)_40%,transparent_70%)]"
      />
      <LandingNav />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative">
          <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-4 pb-8 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.15fr_1fr] lg:gap-6">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-1 text-xs text-neutral-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Free · No sign-up · Built on Solana
              </p>
              <h1 className="mt-6 text-5xl leading-[0.98] tracking-tighter sm:text-7xl lg:text-[4.6rem]">
                <span className="font-light">Price it in </span>
                <span className="font-bold">naira.</span>
                <br />
                <span className="font-light">Get paid in </span>
                <span className="font-bold text-emerald-700">crypto.</span>
              </h1>
              <p className="mt-6 max-w-md text-lg text-neutral-600">
                Send your customer one link. They pay with whatever crypto they
                already have, and you receive the exact naira amount in digital
                dollars.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <PrimaryButton>Create a payment link</PrimaryButton>
                <a
                  href="#how"
                  className="inline-flex items-center justify-center rounded-full border border-black/10 bg-white px-6 py-3 font-semibold text-[#0f1712] transition hover:border-black/25 active:scale-[0.97]"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-4 text-sm text-neutral-500">
                Paying someone? Just open the link they sent you.
              </p>
            </div>
            <HeroVisual />
          </div>
        </section>

        <JobStrip />

        {/* Problem */}
        <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 md:items-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Your customer has crypto.{" "}
            <span className="font-light text-neutral-500">Just not the one you asked for.</span>
          </h2>
          <div className="flex flex-col gap-3 text-lg text-neutral-600">
            <p>
              You think in naira. Their wallet shows SOL, BONK or some other
              coin. Asking them to &ldquo;send 3.68 USDC&rdquo; means they first
              have to go and buy USDC.
            </p>
            <p className="font-medium text-[#0f1712]">
              With OyeChain they pay with what they hold, and you still get
              exactly what you charged.
            </p>
          </div>
        </section>

        <Section id="how" eyebrow="How it works" title="Three steps. About a minute.">
          <FlowDiagram />
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className={`flex flex-col ${CARD}`}>
                <StepVisual step={i} />
                <span className="mt-5 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                  {i + 1}
                </span>
                <p className="mt-4 text-lg font-semibold">{s.title}</p>
                <p className="mt-2 text-neutral-600">{s.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section
          id="who"
          eyebrow="Who it's for"
          title="Anyone who charges in naira can use it."
          intro="If someone wants to pay you in crypto, OyeChain works for you. A few examples:"
        >
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {AUDIENCE.map((a) => (
              <li key={a.title}>
                <Link
                  href="/request/new"
                  className={`group flex h-full flex-col ${CARD} active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-emerald-600`}
                >
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${a.tone}`}>
                    {a.icon}
                  </span>
                  <p className="mt-3 text-lg font-semibold">{a.title}</p>
                  <p className="mt-2 flex-1 text-neutral-600">{a.body}</p>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
                    Create your link
                    <Mini.arrowRight size={15} className="transition group-hover:translate-x-1" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          eyebrow="Safe by design"
          dark
          title="Built so nobody gets burned."
          intro="Crypto can be confusing. OyeChain handles the hard parts and tells your customer what they need to know, in plain words."
        >
          <ul className="grid gap-4 md:grid-cols-3">
            {TRUST.map((t) => (
              <li
                key={t.title}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 transition duration-200 hover:-translate-y-1 hover:border-emerald-500/40"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
                  {t.icon}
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
              <p className="py-8 text-center text-sm text-neutral-500">Loading prices…</p>
            }
          >
            <PriceGrid />
          </Suspense>
          <div className="mt-2">
            <CoinGeckoAttribution light />
          </div>
        </Section>

        <Section id="faq" eyebrow="Questions" title="Good to know.">
          <div className="divide-y divide-black/5 rounded-3xl border border-black/5 bg-white">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f4f3ee] text-lg text-neutral-600 transition group-open:rotate-45">
                    <Mini.plus size={14} />
                  </span>
                </summary>
                <p className="mt-3 text-neutral-600">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* Closing call to action */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] bg-[#0f1712] px-6 py-14 text-center text-white sm:py-20">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-32 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-emerald-500/30 blur-3xl"
            />
            <h2 className="relative text-4xl tracking-tighter sm:text-6xl">
              <span className="font-light">Ready to </span>
              <span className="font-bold">get paid?</span>
            </h2>
            <p className="relative mx-auto mt-4 max-w-md text-neutral-400">
              Make your first payment link in under a minute. No account needed.
            </p>
            <Link
              href="/request/new"
              className="group relative mt-8 inline-flex items-center gap-3 rounded-full bg-white py-2 pl-6 pr-2 font-semibold text-[#0f1712] hover:bg-emerald-50"
            >
              Create a payment link
              <ArrowBadge />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/5">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-neutral-500 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="text-[#0f1712]">
            <Logo size={24} accent="text-emerald-600" />
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/request/new" className="hover:text-[#0f1712]">
              Get paid
            </Link>
            <a href="#how" className="hover:text-[#0f1712]">
              How it works
            </a>
            <a href="#prices" className="hover:text-[#0f1712]">
              Prices
            </a>
            <a href="#faq" className="hover:text-[#0f1712]">
              FAQ
            </a>
            <a
              href="https://github.com/ibnmarzuk/OyeChain"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0f1712]"
            >
              GitHub
            </a>
          </nav>
          <div className="flex flex-col gap-1 md:items-end">
            <CoinGeckoAttribution light />
            <p className="text-xs">Payments settle on Solana.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
