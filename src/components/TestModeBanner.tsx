import { IS_DEVNET } from "@/lib/solana/constants";

// Shown on every page of a devnet build so nobody mistakes it for the real thing.
export function TestModeBanner() {
  if (!IS_DEVNET) return null;
  return (
    <div className="bg-amber-500 px-4 py-2 text-center text-sm font-medium text-black">
      Test mode: Solana devnet. Tokens here are free and worth nothing. Switch
      your wallet to devnet to pay.
    </div>
  );
}
