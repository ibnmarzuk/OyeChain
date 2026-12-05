import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/Card";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { PaymentSummary } from "@/components/PaymentSummary";
import { SiteHeader } from "@/components/SiteHeader";
import { transferRequestUrl, tryDecodeRequest } from "@/lib/payment-link";
import { USDC_MINT } from "@/lib/solana/constants";
import { MerchantPanel } from "./MerchantPanel";

export const metadata = { title: "Payment request · OyeChain" };

async function Merchant({ searchParams }: { searchParams: PageProps<"/r">["searchParams"] }) {
  const { d } = await searchParams;
  const raw = typeof d === "string" ? d : null;
  const req = tryDecodeRequest(raw);
  if (!req || !raw) {
    return (
      <p className="p-6 text-center text-neutral-600">
        This payment link is broken.{" "}
        <Link href="/request/new" className="text-emerald-700 underline">
          Create a new one
        </Link>
      </p>
    );
  }
  return (
    <>
      <PaymentSummary req={req} />
      <MerchantPanel
        d={raw}
        recipient={req.to}
        walletLink={transferRequestUrl(req, USDC_MINT)}
      />
    </>
  );
}

export default function MerchantPage(props: PageProps<"/r">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
        <Card>
          <Suspense fallback={<p className="p-6 text-sm text-neutral-500">Loading…</p>}>
            <Merchant searchParams={props.searchParams} />
          </Suspense>
          <footer className="border-t border-black/10 px-5 py-3">
            <CoinGeckoAttribution light />
          </footer>
        </Card>
        <p className="text-center text-xs text-neutral-500">
          Keep this page open. It turns green when the payment lands on Solana.
        </p>
      </main>
    </>
  );
}
