"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { WalletButton } from "@/components/WalletButton";
import { formatNaira } from "@/lib/format";

export function RequestForm({ rate }: { rate: number | null }) {
  const router = useRouter();
  const { publicKey } = useWallet();
  const [to, setTo] = useState("");
  const [ngn, setNgn] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const amount = Number(ngn.replace(/,/g, ""));
  const usdcPreview = rate && amount > 0 ? amount / rate : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: to.trim(), ngn: amount, label }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      router.push(`/r?d=${data.d}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 p-5">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">How much, in naira?</span>
        <div className="flex items-center rounded-xl border border-black/10 bg-[#f8f7f3] px-4 focus-within:border-emerald-600">
          <span className="text-2xl text-neutral-500">₦</span>
          <input
            inputMode="decimal"
            required
            value={ngn}
            onChange={(e) => setNgn(e.target.value.replace(/[^\d.,]/g, ""))}
            placeholder="5,000"
            className="w-full bg-transparent px-2 py-4 text-2xl font-semibold outline-none"
          />
        </div>
        <span className="text-xs text-neutral-500">
          {usdcPreview != null
            ? `You receive ${usdcPreview.toFixed(2)} USDC at ${formatNaira(rate!)} per USDC (market rate)`
            : "You'll receive USDC, a digital dollar, at the market rate."}
        </span>
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">What&apos;s it for? (optional)</span>
        <input
          value={label}
          maxLength={60}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Jollof rice x2"
          className="rounded-xl border border-black/10 bg-[#f8f7f3] px-4 py-3 outline-none focus:border-emerald-600"
        />
      </label>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Your Solana wallet address</span>
        <input
          required
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="Paste your wallet address"
          spellCheck={false}
          className="rounded-xl border border-black/10 bg-[#f8f7f3] px-4 py-3 font-mono text-sm outline-none focus:border-emerald-600"
        />
        <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
          {publicKey ? (
            <button
              type="button"
              onClick={() => setTo(publicKey.toBase58())}
              className="rounded-full border border-black/15 bg-white px-3 py-2 text-[#0f1712] hover:border-emerald-600"
            >
              Use my connected wallet
            </button>
          ) : (
            <>
              <span>or</span>
              <WalletButton />
            </>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={busy || !(amount > 0) || !to}
        className="rounded-full bg-[#0f1712] py-4 font-semibold text-white hover:bg-black disabled:opacity-40"
      >
        {busy ? "Creating link…" : "Create payment link"}
      </button>
    </form>
  );
}
