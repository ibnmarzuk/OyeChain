"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { usePaymentStatus } from "@/components/usePaymentStatus";
import { explorerTxUrl } from "@/lib/solana/constants";

export function MerchantPanel({ d }: { d: string }) {
  const [payUrl, setPayUrl] = useState("");
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const status = usePaymentStatus(d);

  useEffect(() => {
    const url = `${window.location.origin}/pay?d=${d}`;
    QRCode.toDataURL(url, { margin: 1, width: 560, errorCorrectionLevel: "M" }).then((img) => {
      setPayUrl(url);
      setQr(img);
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
      <div className="rounded-2xl bg-white p-3">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR code for the payment link" width={240} height={240} />
        ) : (
          <div className="h-60 w-60" />
        )}
      </div>
      <p className="text-sm text-neutral-400">
        Customer scans with their phone camera or wallet app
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
