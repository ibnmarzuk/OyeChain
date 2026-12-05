import { SiteHeader } from "@/components/SiteHeader";

/** Shown the instant a link is tapped, while the next page loads. */
export function PageSkeleton() {
  return (
    <>
      <SiteHeader />
      <main
        aria-busy="true"
        aria-label="Loading"
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8"
      >
        <div className="h-8 w-56 animate-pulse rounded-lg bg-black/5" />
        <div className="h-5 w-80 max-w-full animate-pulse rounded-lg bg-black/5" />
        <div className="flex flex-col gap-4 rounded-2xl border border-black/5 bg-white shadow-[0_1px_2px_rgba(15,23,18,0.04)] p-5">
          <div className="h-14 animate-pulse rounded-xl bg-black/5" />
          <div className="h-12 animate-pulse rounded-xl bg-black/5" />
          <div className="h-12 animate-pulse rounded-xl bg-black/5" />
          <div className="h-12 animate-pulse rounded-xl bg-emerald-100" />
        </div>
      </main>
    </>
  );
}
