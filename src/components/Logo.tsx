/** OyeChain mark (naira N with chain-link strokes) plus wordmark. */
export function Logo({
  size = 28,
  accent = "text-emerald-400",
}: {
  size?: number;
  accent?: string;
}) {
  return (
    <span className="flex items-center gap-2 font-bold tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={size} height={size} />
      <span>
        Oye<span className={accent}>Chain</span>
      </span>
    </span>
  );
}
