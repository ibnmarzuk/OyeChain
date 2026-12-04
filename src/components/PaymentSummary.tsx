import { fromBaseUnits } from "@/lib/amounts";
import { formatNaira } from "@/lib/format";
import type { PaymentRequest } from "@/lib/payment-link";
import { USDC_DECIMALS } from "@/lib/solana/constants";

export function PaymentSummary({ req }: { req: PaymentRequest }) {
  const usdc = fromBaseUnits(BigInt(req.usdc), USDC_DECIMALS);
  const locked = new Date(req.ts * 1000).toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div className="flex flex-col items-center gap-1 px-5 py-8 text-center">
      {req.label && <p className="text-sm text-neutral-400">{req.label}</p>}
      <p className="text-5xl font-bold tracking-tight tabular-nums">
        {formatNaira(req.ngn)}
      </p>
      <p className="text-neutral-400 tabular-nums">= {usdc.toFixed(2)} USDC</p>
      <p className="mt-2 text-xs text-neutral-500">
        Market rate {formatNaira(req.rate)} per USDC, locked {locked} WAT. Not a
        P2P rate.
      </p>
      <p className="font-mono text-xs text-neutral-600">
        To {req.to.slice(0, 4)}…{req.to.slice(-4)}
      </p>
    </div>
  );
}
