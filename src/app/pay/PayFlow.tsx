"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePaymentStatus, type Submitted } from "@/components/usePaymentStatus";
import { WalletButton } from "@/components/WalletButton";
import type { WalletToken } from "@/app/api/wallet/[address]/tokens/route";
import { formatNaira } from "@/lib/format";
import { explorerTxUrl, IS_DEVNET, USDC_MINT } from "@/lib/solana/constants";
import type { TokenCheck } from "@/lib/token-check";
import { Mini } from "@/components/Icons";
import { TokenLogo } from "@/components/TokenLogo";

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

export function PayFlow({ d, ngn, usdc }: { d: string; ngn: number; usdc: string }) {
  const { publicKey, signTransaction } = useWallet();
  const [loaded, setLoaded] = useState<{
    owner: string;
    tokens: WalletToken[] | null;
    error: string | null;
  } | null>(null);
  const [selected, setSelected] = useState<WalletToken | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [tx, setTx] = useState<{ b64: string; at: number; quote: Quote } | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<Submitted | null>(null);
  const [check, setCheck] = useState<{ mint: string; check: TokenCheck | null } | null>(null);
  const selectedMint = useRef<string | null>(null);
  const status = usePaymentStatus(d, submitted, step === "sent" ? 2000 : 5000);
  const signature = submitted?.signature ?? null;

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
      const fresh = { b64: data.transaction as string, at: Date.now(), quote: data.quote as Quote };
      setTx(fresh);
      return fresh;
    },
    [d, owner],
  );

  async function choose(token: WalletToken) {
    setSelected(token);
    selectedMint.current = token.mint;
    setQuote(null);
    setStep("quoting");
    if (check?.mint !== token.mint) {
      setCheck(null);
      // Runs alongside the quote; a failed check just isn't shown.
      fetch(`/api/token-check/${token.mint}?d=${d}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          // Ignore a slow answer for a token the customer has since swapped out.
          if (selectedMint.current === token.mint) {
            setCheck({ mint: token.mint, check: data?.check ?? null });
          }
        })
        .catch(() => {});
    }
    try {
      await prepare(token);
      setStep("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setStep("pick");
    }
  }

  async function pay() {
    if (!selected || !signTransaction || !quote) return;
    setStep("signing");
    setError(null);
    setNotice(null);
    try {
      let fresh = tx;
      if (!fresh || Date.now() - fresh.at >= QUOTE_TTL_MS) {
        const approvedIn = BigInt(quote.inAmount);
        const rebuilt = await prepare(selected);
        if (!rebuilt) throw new Error("Couldn't prepare the payment");
        // Never ask the wallet to sign for more than the customer reviewed.
        if (BigInt(rebuilt.quote.inAmount) > approvedIn) {
          setNotice("The price moved, so the amount changed. Check it and tap Pay again.");
          setStep("review");
          return;
        }
        fresh = rebuilt;
      }
      const unsigned = VersionedTransaction.deserialize(b64ToBytes(fresh.b64));
      const signed = await signTransaction(unsigned);
      const res = await fetch("/api/pay/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transaction: bytesToB64(signed.serialize()) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Payment failed");
      setSubmitted({ signature: data.signature, blockhash: unsigned.message.recentBlockhash });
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
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Mini.tick size={30} />
        </div>
        <p className="text-xl font-semibold">Payment complete</p>
        <p className="text-sm text-neutral-600">The merchant has received {formatNaira(ngn)} in USDC.</p>
        <a
          href={explorerTxUrl(status.signature)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-emerald-700 underline"
        >
          View on Solscan
        </a>
      </div>
    );
  }

  if (!publicKey) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-6 text-center">
        <p className="text-sm text-neutral-600">
          Connect a Solana wallet such as Phantom or Solflare. You can pay with SOL, USDC or
          most tokens you hold.
        </p>
        <WalletButton />
      </div>
    );
  }

  if (step === "sent" && (status.status === "failed" || status.status === "expired")) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
        <p className="font-medium text-red-600">
          {status.status === "failed"
            ? "The payment didn't go through. Nothing was taken except a small network fee."
            : "The payment expired before it reached the network. Nothing was taken."}
        </p>
        <button
          onClick={() => {
            setSubmitted(null);
            setTx(null);
            if (selected) choose(selected);
          }}
          className="rounded-full bg-[#0f1712] px-6 py-3 font-semibold text-white hover:bg-black"
        >
          Try again
        </button>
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
            href={explorerTxUrl(signature)}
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
          className="inline-flex items-center gap-1.5 self-start text-sm text-neutral-600 hover:text-[#0f1712]"
        >
          <Mini.arrowLeft size={15} /> Pick another token
        </button>
        {step === "quoting" || !quote ? (
          <p className="py-6 text-center text-sm text-neutral-500">
            Finding the best {selected.symbol} to USDC price…
          </p>
        ) : (
          <>
            <div className="rounded-xl border border-black/10 bg-[#f8f7f3] p-4">
              <p className="text-sm text-neutral-600">You pay</p>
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
              <p className="mt-3 text-sm text-neutral-600">Merchant receives</p>
              <p className="font-medium tabular-nums">
                {fmtAmount(quote.usdcAmount, 6)} USDC = {formatNaira(ngn)}
              </p>
            </div>
            {quote.inputSymbol !== "USDC" && (
              <p className="text-xs leading-relaxed text-neutral-500">
                We swap a little extra to protect against price moves during the swap. Any USDC
                left over stays in your wallet.
                {quote.priceImpactPct > 1 && (
                  <span className="text-amber-700">
                    {" "}
                    Swapping this much moves its price by about {quote.priceImpactPct.toFixed(1)}%,
                    so you pay a bit more. SOL or USDC will cost less.
                  </span>
                )}
              </p>
            )}
            {check?.mint === selected.mint && check.check && (
              <TokenCheckBox symbol={selected.symbol} check={check.check} />
            )}
            <button
              onClick={pay}
              disabled={step === "signing"}
              className="rounded-full bg-[#0f1712] py-4 font-semibold text-white hover:bg-black disabled:opacity-50"
            >
              {step === "signing" ? "Approve in your wallet…" : `Pay ${formatNaira(ngn)}`}
            </button>
          </>
        )}
        {notice && <p className="text-sm text-amber-700">{notice}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-5 py-5">
      <div className="flex items-center justify-between">
        <p className="font-medium">Pay with</p>
        <WalletButton />
      </div>
      {IS_DEVNET && (
        <p className="text-sm text-amber-700">
          Test mode only takes devnet USDC. Get free test USDC at faucet.circle.com (pick
          Solana Devnet) and a little devnet SOL for fees at faucet.solana.com.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {tokensError && <p className="text-sm text-red-600">{tokensError}</p>}
      {!tokens && !tokensError && (
        <p className="py-6 text-center text-sm text-neutral-500">Reading your wallet…</p>
      )}
      {tokens?.length === 0 && (
        <p className="py-6 text-center text-sm text-neutral-500">This wallet is empty.</p>
      )}
      <ul className="flex flex-col divide-y divide-black/5">
        {tokens?.map((t) => {
          // USDC needs no swap, so compare exact amounts; swaps need ~1% headroom.
          const enough =
            t.mint === USDC_MINT
              ? BigInt(t.amount) >= BigInt(usdc)
              : t.valueNgn != null && t.valueNgn >= ngn * 1.01;
          const disabled = !enough;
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
                  <TokenLogo symbol={t.symbol} size={32} />
                )}
                <div className="flex-1">
                  <p className="font-medium">{t.symbol}</p>
                  <p className="text-xs text-neutral-500 tabular-nums">
                    {t.uiAmount.toLocaleString("en-NG", { maximumFractionDigits: 4 })}
                    {t.lowLiquidity && t.valueNgn != null && (
                      <span className="ml-2 text-amber-700">small market</span>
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

function TokenCheckBox({ symbol, check }: { symbol: string; check: TokenCheck }) {
  const good = check.verdict === "good";
  return (
    <div
      className={`rounded-xl border p-4 ${good ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}
    >
      <p className={`text-sm font-medium ${good ? "text-emerald-700" : "text-amber-700"}`}>
        {good ? `${symbol} looks fine to pay with` : `Check before paying with ${symbol}`}
      </p>
      <ul className="mt-2 flex flex-col gap-1">
        {check.lines.map((l) => (
          <li key={l.text} className="flex gap-2 text-xs leading-relaxed text-neutral-600">
            <span aria-hidden className={`mt-0.5 ${l.ok ? "text-emerald-700" : "text-amber-700"}`}>
              {l.ok ? <Mini.tick size={14} /> : <Mini.alert size={14} />}
            </span>
            {l.text}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-neutral-500">
        Checked with CoinGecko market data. The merchant always receives USDC.
      </p>
    </div>
  );
}
