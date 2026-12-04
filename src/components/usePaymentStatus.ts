"use client";

import { useEffect, useState } from "react";

export type ClientStatus =
  | { status: "pending" }
  | { status: "paid"; signature: string; blockTime: number | null };

// Polls our status endpoint until the payment shows up onchain.
export function usePaymentStatus(d: string, enabled = true, intervalMs = 4000) {
  const [state, setState] = useState<ClientStatus>({ status: "pending" });
  useEffect(() => {
    if (!enabled || state.status === "paid") return;
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/pay/status?d=${d}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as ClientStatus;
        if (!cancelled) setState(data);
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
  }, [d, enabled, intervalMs, state.status]);
  return state;
}
