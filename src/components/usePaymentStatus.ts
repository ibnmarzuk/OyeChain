"use client";

import { useEffect, useState } from "react";

export type ClientStatus =
  | { status: "pending" }
  | { status: "paid"; signature: string; blockTime: number | null }
  | { status: "failed" | "expired"; signature: string };

export type Submitted = { signature: string; blockhash: string };

// Polls our status endpoint until the payment shows up onchain. When the
// customer has just sent a transaction, pass it so we can tell them if it
// failed or expired instead of spinning forever.
export function usePaymentStatus(
  d: string,
  submitted: Submitted | null = null,
  intervalMs = 4000,
) {
  const [state, setState] = useState<{ key: string; status: ClientStatus } | null>(null);
  const key = submitted?.signature ?? "";
  const status: ClientStatus =
    state && (state.status.status === "paid" || state.key === key)
      ? state.status
      : { status: "pending" };
  const done = status.status !== "pending";

  useEffect(() => {
    if (done) return;
    let cancelled = false;
    const qs = new URLSearchParams({ d });
    if (submitted) {
      qs.set("sig", submitted.signature);
      qs.set("bh", submitted.blockhash);
    }
    const tick = async () => {
      try {
        const res = await fetch(`/api/pay/status?${qs}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as ClientStatus;
        if (!cancelled) setState({ key, status: data });
      } catch {
        // Network blip: try again on the next tick.
      }
    };
    tick();
    const id = setInterval(tick, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [d, submitted, key, intervalMs, done]);

  return status;
}
