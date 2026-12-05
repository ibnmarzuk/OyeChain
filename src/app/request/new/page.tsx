import { connection } from "next/server";
import { Suspense } from "react";
import { Card } from "@/components/Card";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { SiteHeader } from "@/components/SiteHeader";
import { WalletProviders } from "@/components/WalletProviders";
import { getUsdcNgnRate } from "@/lib/coingecko";
import { RequestForm } from "./RequestForm";

export const metadata = { title: "Get paid in naira · OyeChain" };

async function FormWithRate() {
  await connection();
  const rate = await getUsdcNgnRate().catch(() => null);
  return <RequestForm rate={rate} />;
}

export default function NewRequestPage() {
  return (
    <WalletProviders>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
        <div>
          <h1 className="text-4xl tracking-tight sm:text-5xl">
            <span className="font-light">Get paid in </span>
            <span className="font-bold">naira</span>
          </h1>
          <p className="mt-3 text-neutral-600">
            Set a price in naira. Your customer pays with any Solana token they hold. You
            receive the exact amount in USDC.
          </p>
        </div>
        <Card>
          <Suspense fallback={<p className="p-5 text-sm text-neutral-500">Loading…</p>}>
            <FormWithRate />
          </Suspense>
          <footer className="border-t border-black/10 px-5 py-3">
            <CoinGeckoAttribution light />
          </footer>
        </Card>
      </main>
    </WalletProviders>
  );
}
