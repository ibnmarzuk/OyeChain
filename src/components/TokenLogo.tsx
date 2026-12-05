// Official token logos, stored in /public/tokens (sourced from the
// Trust Wallet assets repository). Unknown symbols fall back to a letter.
const LOGOS = new Set([
  "sol", "usdc", "usdt", "bonk", "jup", "wif", "jto", "pyth", "btc", "eth",
]);

export function hasTokenLogo(symbol: string) {
  return LOGOS.has(symbol.toLowerCase());
}

export function TokenLogo({
  symbol,
  size = 32,
  className = "",
}: {
  symbol: string;
  size?: number;
  className?: string;
}) {
  const key = symbol.toLowerCase();
  if (!LOGOS.has(key)) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size, fontSize: size * 0.42 }}
        className={`flex shrink-0 items-center justify-center rounded-full bg-neutral-200 font-bold text-neutral-700 ${className}`}
      >
        {symbol[0]}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/tokens/${key}.png`}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 rounded-full bg-white object-cover ${className}`}
    />
  );
}
