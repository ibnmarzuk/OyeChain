"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { usePaymentStatus } from "@/components/usePaymentStatus";
import { explorerTxUrl } from "@/lib/solana/constants";

export function MerchantPanel({ d }: { d: string }) {
  const [payUrl, setPayUrl] = useState("");
  const [qrs, setQrs] = useState<{ wallet: string; camera: string } | null>(
    null,
  );
  const [mode, setMode] = useState<"wallet" | "camera">("wallet");
  const [copied, setCopied] = useState(false);
  const status = usePaymentStatus(d);

  useEffect(() => {
    const url = `${window.location.origin}/pay?d=${d}`;
    // Solana Pay transaction request: wallets' scanners only accept solana: links.
    const walletLink = `solana:${encodeURIComponent(
      `${window.location.origin}/api/pay/transaction?d=${d}`,
    )}`;
    const opts = { margin: 1, width: 560, errorCorrectionLevel: "M" as const };
    Promise.all([
      QRCode.toDataURL(walletLink, opts),
      QRCode.toDataURL(url, opts),
    ]).then(([wallet, camera]) => {
      setPayUrl(url);
      setQrs({ wallet, camera });
    });
  }, [d]);

  if (status.status === "paid") {
    return (
      <div className="flex flex-col items-center gap-3 px-5 pb-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-3xl">
          ✓
        </div>
        <p className="text-xl font-semibold">Paid</p>
        <a
          href={explorerTxUrl(status.signature)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-emerald-400 underline"
        >
          View transaction on Solscan
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 px-5 pb-6">
      <div
        role="tablist"
        aria-label="How will they scan?"
        className="flex rounded-full border border-neutral-800 p-1 text-sm"
      >
        {(
          [
            ["wallet", "Wallet app"],
            ["camera", "Phone camera"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full px-4 py-1.5 transition ${mode === m ? "bg-emerald-600 font-semibold text-white" : "text-neutral-400 hover:text-white"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="rounded-2xl bg-white p-3">
        {qrs ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrs[mode]}
            alt={
              mode === "wallet"
                ? "QR code to scan with a Solana wallet app"
                : "QR code to open the payment page"
            }
            width={240}
            height={240}
          />
        ) : (
          <div className="h-60 w-60" />
        )}
      </div>
      <p className="max-w-xs text-center text-sm text-neutral-400">
        {mode === "wallet"
          ? "Customer scans with the scanner in Phantom, Solflare or another Solana wallet. They pay with USDC, or SOL if they don't have enough USDC."
          : "Customer scans with their phone camera and picks any token they hold on the payment page."}
      </p>
      <div className="flex gap-3">
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(payUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-lg border border-neutral-700 px-4 py-2 text-sm hover:border-emerald-600"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`Pay me on OyeChain: ${payUrl}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border border-neutral-700 px-4 py-2 text-sm hover:border-emerald-600"
        >
          Share on WhatsApp
        </a>
      </div>
      <p className="flex items-center gap-2 text-sm text-neutral-500">
        <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
        Waiting for payment…
      </p>
    </div>
  );
}
