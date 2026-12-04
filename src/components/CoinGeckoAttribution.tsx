// Hackathon rule: every screen that shows CoinGecko data must say so.
export function CoinGeckoAttribution() {
  return (
    <p className="text-xs text-neutral-500">
      Data by{" "}
      <a
        href="https://www.coingecko.com/en/api"
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:text-neutral-300"
      >
        CoinGecko API
      </a>
    </p>
  );
}
