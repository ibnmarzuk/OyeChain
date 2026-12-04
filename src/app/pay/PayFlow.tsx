"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";
import { usePaymentStatus } from "@/components/usePaymentStatus";
import { WalletButton } from "@/components/WalletButton";
import type { WalletToken } from "@/app/api/wallet/[address]/tokens/route";
import { formatNaira } from "@/lib/format";

type Quote = {
  inputSymbol: string;
  inputDecimals: number;
  inAmount: string;
  usdcAmount: string;
  expectedUsdcOut: string;
  inputMarketValueNgn: number | null;
  priceImpactPct: number;
};

type Step = "pick" | "quoting" | "review" | "signing" | "sent";

const QUOTE_TTL_MS = 25_000; // blockhash and price both go stale quickly

function fmtAmount(base: string, decimals: number) {
  const n = Number(base) / 10 ** decimals;
  return n.toLocaleString("en-NG", { maximumFractionDigits: n < 1 ? 6 : 4 });
}

function b64ToBytes(b64: string) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
function bytesToB64(bytes: Uint8Array) {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

export function PayFlow({ d, ngn }: { d: string; ngn: number }) {
  const { publicKey, signTransaction } = useWallet();
  const [loaded, setLoaded] = useState<{
    owner: string;
    tokens: WalletToken[] | null;
    error: string | null;
  } | null>(null);
  const [selected, setSelected] = useState<WalletToken | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [tx, setTx] = useState<{ b64: string; at: number } | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const status = usePaymentStatus(d, true, step === "sent" ? 2000 : 5000);

  const owner = publicKey?.toBase58();
  const current = loaded && loaded.owner === owner ? loaded : null;
  const tokens = current?.tokens ?? null;
  const tokensError = current?.error ?? null;

  useEffect(() => {
    if (!owner) return;
    let cancelled = false;
    fetch(`/api/wallet/${owner}/tokens`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Couldn't load your tokens");
        if (!cancelled) setLoaded({ owner, tokens: data.tokens, error: null });
      })
      .catch((e) => {
        if (!cancelled) setLoaded({ owner, tokens: null, error: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [owner]);

  const prepare = useCallback(
    async (token: WalletToken) => {
      if (!owner) return null;
      setError(null);
      const res = await fetch(`/api/pay/transaction?d=${d}&mint=${token.mint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ account: owner }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't prepare the payment");
      setQuote(data.quote);
      const fresh = { b64: data.transaction as string, at: Date.now() };
      setTx(fresh);
      return fresh;
    },
    [d, owner],
  );

  async function choose(token: WalletToken) {
    setSelected(token);
    setQuote(null);
    setStep("quoting");
    try {
      await prepare(token);
      setStep("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setStep("pick");
    }
  }

  async function pay() {
    if (!selected || !signTransaction) return;
    setStep("signing");
    setError(null);
    try {
      const fresh = tx && Date.now() - tx.at < QUOTE_TTL_MS ? tx : await prepare(selected);
      if (!fresh) throw new Error("Couldn't prepare the payment");
      const signed = await signTransaction(VersionedTransaction.deserialize(b64ToBytes(fresh.b64)));
      const res = await fetch("/api/pay/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transaction: bytesToB64(signed.serialize()) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Payment failed");
      setSignature(data.signature);
      setStep("sent");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Payment failed";
      setError(/reject|cancel/i.test(msg) ? "You cancelled in your wallet." : msg);
      setStep("review");
    }
  }

  if (status.status === "paid") {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-3xl">
          ✓
        </div>
        <p className="text-xl font-semibold">Payment complete</p>
        <p className="text-sm text-neutral-400">The merchant has received {formatNaira(ngn)} in USDC.</p>
        <a
          href={`https://solscan.io/tx/${status.signature}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-emerald-400 underline"
        >
          View on Solscan
        </a>
      </div>
    );
  }

  if (!publicKey) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-6 text-center">
        <p className="text-sm text-neutral-400">
          Connect a Solana wallet such as Phantom or Solflare. You can pay with SOL, USDC or
          most tokens you hold.
        </p>
        <WalletButton />
      </div>
    );
  }

  if (step === "sent") {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
        <span className="h-3 w-3 animate-pulse rounded-full bg-amber-400" />
        <p className="font-medium">Confirming on Solana…</p>
        {signature && (
          <a
            href={`https://solscan.io/tx/${signature}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-neutral-500 underline"
          >
            {signature.slice(0, 8)}…
          </a>
        )}
      </div>
    );
  }

  if (selected && (step === "review" || step === "signing" || step === "quoting")) {
    const premium =
      quote?.inputMarketValueNgn != null ? (quote.inputMarketValueNgn / ngn - 1) * 100 : null;
    return (
      <div className="flex flex-col gap-4 px-5 py-5">
        <button
          onClick={() => {
            setSelected(null);
            setStep("pick");
            setError(null);
          }}
          className="self-start text-sm text-neutral-400 hover:text-white"
        >
          ← Pick another token
        </button>
        {step === "quoting" || !quote ? (
          <p className="py-6 text-center text-sm text-neutral-500">
            Finding the best {selected.symbol} → USDC price…
          </p>
        ) : (
          <>
            <div className="rounded-xl border border-neutral-800 bg-black p-4">
              <p className="text-sm text-neutral-400">You pay</p>
              <p className="text-2xl font-semibold tabular-nums">
                {fmtAmount(quote.inAmount, quote.inputDecimals)} {quote.inputSymbol}
              </p>
              {quote.inputMarketValueNgn != null && (
                <p className="text-sm text-neutral-500">
                  Market value {formatNaira(quote.inputMarketValueNgn)}
                  {premium != null && premium > 0.05 && (
                    <> ({premium.toFixed(1)}% above the price, to cover the swap)</>
                  )}
                </p>
              )}
              <p className="mt-3 text-sm text-neutral-400">Merchant receives</p>
              <p className="font-medium tabular-nums">
                {fmtAmount(quote.usdcAmount, 6)} USDC = {formatNaira(ngn)}
              </p>
            </div>
            {quote.inputSymbol !== "USDC" && (
              <p className="text-xs leading-relaxed text-neutral-500">
                We swap a little extra to protect against price moves during the swap. Any USDC
                left over stays in your wallet.
                {quote.priceImpactPct > 1 && (
                  <span className="text-amber-400">
                    {" "}
                    Price impact is {quote.priceImpactPct.toFixed(1)}%. A more liquid token will
                    cost less.
                  </span>
                )}
              </p>
            )}
            <button
              onClick={pay}
              disabled={step === "signing"}
              className="rounded-xl bg-emerald-600 py-4 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {step === "signing" ? "Approve in your wallet…" : `Pay ${formatNaira(ngn)}`}
            </button>
          </>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-5 py-5">
      <div className="flex items-center justify-between">
        <p className="font-medium">Pay with</p>
        <WalletButton />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {tokensError && <p className="text-sm text-red-400">{tokensError}</p>}
      {!tokens && !tokensError && (
        <p className="py-6 text-center text-sm text-neutral-500">Reading your wallet…</p>
      )}
      {tokens?.length === 0 && (
        <p className="py-6 text-center text-sm text-neutral-500">This wallet is empty.</p>
      )}
      <ul className="flex flex-col divide-y divide-neutral-900">
        {tokens?.map((t) => {
          const enough = t.valueNgn != null && t.valueNgn >= ngn * 1.01;
          const disabled = t.valueNgn == null || !enough;
          return (
            <li key={t.mint}>
              <button
                disabled={disabled}
                onClick={() => choose(t)}
                className="flex w-full items-center gap-3 py-3 text-left disabled:opacity-40"
              >
                {t.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.imageUrl} alt="" width={32} height={32} className="rounded-full" />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-neutral-800" />
                )}
                <div className="flex-1">
                  <p className="font-medium">{t.symbol}</p>
                  <p className="text-xs text-neutral-500 tabular-nums">
                    {t.uiAmount.toLocaleString("en-NG", { maximumFractionDigits: 4 })}
                    {t.lowLiquidity && t.valueNgn != null && (
                      <span className="ml-2 text-amber-400">low liquidity</span>
                    )}
                  </p>
                </div>
                <div className="text-right text-sm tabular-nums">
                  {t.valueNgn != null ? formatNaira(t.valueNgn) : "No price"}
                  {t.valueNgn != null && !enough && (
                    <p className="text-xs text-neutral-500">Not enough</p>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
