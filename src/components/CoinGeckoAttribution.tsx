// Every screen that shows CoinGecko data says so, using one of the text
// forms in CoinGecko's attribution guide
// (https://brand.coingecko.com/resources/attribution-guide), linked back.
export function CoinGeckoAttribution({
  light = false,
}: {
  light?: boolean;
}) {
  return (
    <p className="text-xs text-neutral-500">
      Price data by{" "}
      <a
        href="https://www.coingecko.com/en/api"
        target="_blank"
        rel="noopener noreferrer"
        className={`underline ${light ? "hover:text-neutral-800" : "hover:text-neutral-300"}`}
      >
        CoinGecko
      </a>
    </p>
  );
}
