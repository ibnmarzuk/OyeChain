// Integer token math. Amounts on Solana are integers in the token's
// smallest unit, so we keep them as bigint and only format at the edge.

export function toBaseUnits(amount: number, decimals: number): bigint {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("amount must be a non-negative finite number");
  }
  // toFixed avoids float noise like 0.1 + 0.2; round half up at `decimals`.
  const [whole, frac = ""] = amount.toFixed(decimals).split(".");
  return BigInt(whole + frac.padEnd(decimals, "0"));
}

export function fromBaseUnits(amount: bigint, decimals: number): number {
  const s = amount.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = s.slice(s.length - decimals);
  return Number(decimals ? `${whole}.${frac}` : whole);
}

// Naira to USDC base units, rounded up so the merchant is never short.
export function ngnToUsdcBaseUnits(ngn: number, ngnPerUsdc: number): bigint {
  if (!(ngnPerUsdc > 0)) throw new Error("rate must be positive");
  const micro = Math.ceil((ngn / ngnPerUsdc) * 1e6 - 1e-6);
  return BigInt(Math.max(micro, 0));
}

// Scale an input amount so the swap's guaranteed minimum output covers
// `target`, plus a small buffer. Pure ratio math on bigints.
export function scaleInput(
  currentIn: bigint,
  minOut: bigint,
  target: bigint,
  bufferBps = 50n,
): bigint {
  if (minOut <= 0n) throw new Error("minOut must be positive");
  const scaled = (currentIn * target * (10_000n + bufferBps)) / (minOut * 10_000n);
  return scaled + 1n;
}
