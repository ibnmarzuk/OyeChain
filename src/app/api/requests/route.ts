import { Keypair, PublicKey } from "@solana/web3.js";
import { jsonError } from "@/lib/api";
import { ngnToUsdcBaseUnits } from "@/lib/amounts";
import { getUsdcNgnRate } from "@/lib/coingecko";
import { encodeRequest, type PaymentRequest } from "@/lib/payment-link";

const MIN_NGN = 100;
const MAX_NGN = 5_000_000;

// Creates a payment link. The USDC amount is locked at CoinGecko's current
// USDC/NGN market rate so the customer and merchant see the same number.
export async function POST(request: Request) {
  let body: { to?: unknown; ngn?: unknown; label?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonError("Send JSON");
  }
  const ngn = Number(body.ngn);
  if (!Number.isFinite(ngn) || ngn < MIN_NGN || ngn > MAX_NGN) {
    return jsonError(`Amount must be between ₦${MIN_NGN} and ₦${MAX_NGN.toLocaleString()}`);
  }
  let to: string;
  try {
    to = new PublicKey(String(body.to ?? "")).toBase58();
  } catch {
    return jsonError("That doesn't look like a Solana wallet address");
  }
  const label = typeof body.label === "string" ? body.label.trim().slice(0, 60) : "";

  let rate: number;
  try {
    rate = await getUsdcNgnRate();
  } catch (err) {
    console.error("[oyechain] rate:", err);
    return jsonError("Couldn't fetch the naira rate. Try again.", 503);
  }

  const req: PaymentRequest = {
    v: 1,
    to,
    ngn: Math.round(ngn * 100) / 100,
    usdc: ngnToUsdcBaseUnits(ngn, rate).toString(),
    rate,
    ref: Keypair.generate().publicKey.toBase58(),
    ts: Math.floor(Date.now() / 1000),
    ...(label ? { label } : {}),
  };
  return Response.json({ d: encodeRequest(req), request: req });
}
