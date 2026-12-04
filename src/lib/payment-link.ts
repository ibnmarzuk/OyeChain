// A payment request lives entirely in its link: no database. The merchant's
// status page verifies payment against its own copy of these fields, so a
// customer editing their link can't make the merchant see a fake payment.

import { PublicKey } from "@solana/web3.js";

export type PaymentRequest = {
  v: 1;
  /** Merchant wallet that receives USDC. */
  to: string;
  /** Amount the merchant asked for, in naira. */
  ngn: number;
  /** USDC amount in base units (6 decimals), locked when the link was made. */
  usdc: string;
  /** CoinGecko USDC/NGN market rate used to lock the amount. */
  rate: number;
  /** Solana Pay reference key used to find the payment onchain. */
  ref: string;
  /** Optional note shown to the customer, e.g. "Jollof x2". */
  label?: string;
  /** Unix seconds when the link was created. */
  ts: number;
};

const MAX_LABEL = 60;

function isPublicKey(s: unknown): s is string {
  if (typeof s !== "string") return false;
  try {
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
}

export function validateRequest(x: unknown): PaymentRequest {
  const r = x as Partial<PaymentRequest>;
  if (!r || r.v !== 1) throw new Error("unsupported link version");
  if (!isPublicKey(r.to)) throw new Error("invalid merchant address");
  if (!isPublicKey(r.ref)) throw new Error("invalid reference");
  if (typeof r.ngn !== "number" || !(r.ngn > 0))
    throw new Error("invalid naira amount");
  if (typeof r.usdc !== "string" || !/^[1-9]\d{0,15}$/.test(r.usdc)) {
    throw new Error("invalid USDC amount");
  }
  if (typeof r.rate !== "number" || !(r.rate > 0))
    throw new Error("invalid rate");
  if (typeof r.ts !== "number") throw new Error("invalid timestamp");
  if (
    r.label !== undefined &&
    (typeof r.label !== "string" || r.label.length > MAX_LABEL)
  ) {
    throw new Error("invalid label");
  }
  return {
    v: 1,
    to: r.to,
    ngn: r.ngn,
    usdc: r.usdc,
    rate: r.rate,
    ref: r.ref,
    ts: r.ts,
    ...(r.label ? { label: r.label } : {}),
  };
}

export function encodeRequest(r: PaymentRequest): string {
  return Buffer.from(JSON.stringify(validateRequest(r)), "utf8").toString(
    "base64url",
  );
}

export function decodeRequest(d: string): PaymentRequest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(d, "base64url").toString("utf8"));
  } catch {
    throw new Error("malformed payment link");
  }
  return validateRequest(parsed);
}

export function tryDecodeRequest(
  d: string | undefined | null,
): PaymentRequest | null {
  if (!d) return null;
  try {
    return decodeRequest(d);
  } catch {
    return null;
  }
}

/**
 * Solana Pay *transfer* request for USDC: solana:<merchant>?amount=…. Every
 * major wallet scanner understands these, including send-screen scanners
 * that reject transaction requests (solana:https://…). The wallet adds the
 * reference to its TransferChecked, so the merchant page verifies it the
 * same way as a payment made on the pay page.
 */
export function transferRequestUrl(
  r: PaymentRequest,
  usdcMint: string,
): string {
  const base = BigInt(r.usdc);
  const whole = base / 1_000_000n;
  const frac = (base % 1_000_000n)
    .toString()
    .padStart(6, "0")
    .replace(/0+$/, "");
  const amount = frac ? `${whole}.${frac}` : `${whole}`;
  const params = new URLSearchParams({
    amount,
    "spl-token": usdcMint,
    reference: r.ref,
    label: "OyeChain",
    message: r.label
      ? `${r.label} (₦${r.ngn.toLocaleString("en-NG")})`
      : `₦${r.ngn.toLocaleString("en-NG")}`,
  });
  // URLSearchParams encodes spaces as "+"; the Solana Pay spec uses %20.
  return `solana:${r.to}?${params.toString().replace(/\+/g, "%20")}`;
}
