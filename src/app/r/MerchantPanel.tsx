"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { usePaymentStatus } from "@/components/usePaymentStatus";
import { explorerTxUrl } from "@/lib/solana/constants";
import { Mini } from "@/components/Icons";

export function MerchantPanel({
  d,
  recipient,
  walletLink,
}: {
  d: string;
  recipient: string;
  /** Solana Pay transfer request, built on the server. */
  walletLink: string;
}) {
  const [payUrl, setPayUrl] = useState("");
  const [qrs, setQrs] = useState<{ wallet: string; camera: string } | null>(
    null,
  );
  const [mode, setMode] = useState<"wallet" | "camera">("wallet");
  const [noUsdcAccount, setNoUsdcAccount] = useState(false);
  const [copied, setCopied] = useState(false);
  const status = usePaymentStatus(d);

  useEffect(() => {
    const url = `${window.location.origin}/pay?d=${d}`;
    // Solana Pay transfer request (USDC). Wallet scanners, including
    // Solflare's and Phantom's send screens, accept these; some reject
    // transaction requests (solana:https://…).
    fetch(`/api/usdc-account/${recipient}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.exists === false) {
          setNoUsdcAccount(true);
          setMode("camera");
        }
      })
      .catch(() => {});
    const opts = { margin: 1, width: 560, errorCorrectionLevel: "M" as const };
    Promise.all([
      QRCode.toDataURL(walletLink, opts),
      QRCode.toDataURL(url, opts),
    ]).then(([wallet, camera]) => {
      setPayUrl(url);
      setQrs({ wallet, camera });
    });
  }, [d, recipient, walletLink]);

  if (status.status === "paid") {
    return (
      <div className="flex flex-col items-center gap-3 px-5 pb-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Mini.tick size={30} />
        </div>
        <p className="text-xl font-semibold">Paid</p>
        <a
          href={explorerTxUrl(status.signature)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-emerald-700 underline"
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
        className="flex rounded-full border border-black/10 p-1 text-sm"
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
            className={`rounded-full px-4 py-1.5 transition ${mode === m ? "bg-[#0f1712] font-semibold text-white" : "text-neutral-600 hover:text-[#0f1712]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="rounded-2xl border border-black/10 bg-white p-3">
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
      <p className="max-w-xs text-center text-sm text-neutral-600">
        {mode === "wallet"
          ? "Customer scans with the scanner in any Solana wallet, such as Phantom or Solflare, and pays in USDC. To pay with SOL or another token, use the Phone camera code."
          : "Customer scans with their phone camera and picks any token they hold on the payment page."}
      </p>
      {noUsdcAccount && (
        <p className="max-w-xs rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
          Your wallet hasn&apos;t received USDC before, so wallet scanners may
          refuse the first payment. Use the Phone camera code for it. After
          that, both codes work.
        </p>
      )}
      <div className="flex gap-3">
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(payUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-full border border-black/15 bg-white px-4 py-2 text-sm hover:border-emerald-600"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`Pay me on OyeChain: ${payUrl}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full border border-black/15 bg-white px-4 py-2 text-sm hover:border-emerald-600"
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
