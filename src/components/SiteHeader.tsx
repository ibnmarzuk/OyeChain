import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 pt-6">
      <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={28} height={28} />
        OyeChain
      </Link>
      <nav className="flex gap-4 text-sm text-neutral-400">
        <Link href="/" className="hover:text-white">
          Prices
        </Link>
        <Link href="/request/new" className="hover:text-white">
          Get paid
        </Link>
      </nav>
    </header>
  );
}
