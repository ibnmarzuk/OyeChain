import { Suspense } from "react";
import { Card } from "@/components/Card";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { PaymentSummary } from "@/components/PaymentSummary";
import { SiteHeader } from "@/components/SiteHeader";
import { WalletProviders } from "@/components/WalletProviders";
import { tryDecodeRequest } from "@/lib/payment-link";
import { PayFlow } from "./PayFlow";

export const metadata = { title: "Pay · OyeChain" };

async function Pay({ searchParams }: { searchParams: PageProps<"/pay">["searchParams"] }) {
  const { d } = await searchParams;
  const raw = typeof d === "string" ? d : null;
  const req = tryDecodeRequest(raw);
  if (!req || !raw) {
    return (
      <p className="p-6 text-center text-neutral-400">
        This payment link is broken. Ask the merchant for a new one.
      </p>
    );
  }
  return (
    <>
      <PaymentSummary req={req} />
      <div className="border-t border-neutral-800">
        <PayFlow d={raw} ngn={req.ngn} usdc={req.usdc} />
      </div>
    </>
  );
}

export default function PayPage(props: PageProps<"/pay">) {
  return (
    <WalletProviders>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
        <Card>
          <Suspense fallback={<p className="p-6 text-sm text-neutral-500">Loading…</p>}>
            <Pay searchParams={props.searchParams} />
          </Suspense>
          <footer className="border-t border-neutral-800 px-5 py-3">
            <CoinGeckoAttribution />
          </footer>
        </Card>
      </main>
    </WalletProviders>
  );
}
