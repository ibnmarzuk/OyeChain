import Link from "next/link";
import { Logo } from "@/components/Logo";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#who", label: "Who it's for" },
  { href: "#prices", label: "Prices" },
  { href: "#faq", label: "FAQ" },
];

/** Round arrow badge used inside dark pill buttons. */
export function ArrowBadge({ small = false }: { small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center rounded-full bg-emerald-400 text-[#0f1712] transition group-hover:rotate-45 ${small ? "h-6 w-6" : "h-7 w-7"}`}
    >
      <svg width="12" height="12" viewBox="0 0 12 12">
        <path
          d="M3 9 9 3M4 3h5v5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Floating pill navigation, used on every page. Section links point at the
 * landing page, so pages other than "/" pass linkPrefix="/".
 */
export function LandingNav({ linkPrefix = "" }: { linkPrefix?: string }) {
  return (
    <header className="sticky top-3 z-30 px-3 sm:top-4">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 rounded-full border border-black/5 bg-white/85 pl-4 pr-2 shadow-[0_8px_30px_rgba(15,23,18,0.08)] backdrop-blur">
        <Link href="/" aria-label="OyeChain home" className="text-[#0f1712]">
          <Logo size={26} accent="text-emerald-600" />
        </Link>

        <nav
          aria-label="Main"
          className="hidden items-center gap-6 text-sm text-neutral-500 md:flex"
        >
          {LINKS.map((l) => (
            <a key={l.href} href={linkPrefix + l.href} className="hover:text-[#0f1712]">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            href="/request/new"
            className="group inline-flex items-center gap-2 rounded-full bg-[#0f1712] py-1.5 pl-4 pr-1.5 text-sm font-semibold text-white hover:bg-black"
          >
            Get paid
            <ArrowBadge small />
          </Link>
          {/* Mobile menu without client JS. */}
          <details className="relative md:hidden">
            <summary
              aria-label="Menu"
              className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full border border-black/10 text-neutral-700 [&::-webkit-details-marker]:hidden"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M2 4h12M2 8h12M2 12h12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </summary>
            <nav
              aria-label="Mobile"
              className="absolute right-0 mt-3 flex w-52 flex-col rounded-2xl border border-black/5 bg-white p-2 text-sm shadow-xl"
            >
              {LINKS.map((l) => (
                <a
                  key={l.href}
                  href={linkPrefix + l.href}
                  className="rounded-xl px-3 py-2 text-neutral-700 hover:bg-neutral-100"
                >
                  {l.label}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
