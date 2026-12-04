import { PublicKey } from "@solana/web3.js";
import { jsonError } from "@/lib/api";
import { tryDecodeRequest } from "@/lib/payment-link";
import { USDC_MINT } from "@/lib/solana/constants";
import { buildPaymentTransaction, PaymentError } from "@/lib/solana/payment-tx";
import { formatNaira } from "@/lib/format";

// Follows the Solana Pay transaction-request shape (GET -> label/icon,
// POST {account} -> {transaction, message}) so phone wallets can use it too.

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return Response.json({ label: "OyeChain", icon: `${origin}/icon.svg` });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const req = tryDecodeRequest(url.searchParams.get("d"));
  if (!req) return jsonError("Invalid payment link");
  const mint = url.searchParams.get("mint") || USDC_MINT;
  try {
    new PublicKey(mint);
  } catch {
    return jsonError("Invalid token");
  }

  let account: string;
  try {
    const body = (await request.json()) as { account?: string };
    account = new PublicKey(body.account ?? "").toBase58();
  } catch {
    return jsonError("Invalid account");
  }
  if (account === req.to) return jsonError("You can't pay your own payment link");

  try {
    const { transaction, quote } = await buildPaymentTransaction(req, account, mint);
    return Response.json({
      transaction,
      quote,
      message: `Pay ${formatNaira(req.ngn)}${req.label ? ` for ${req.label}` : ""}`,
    });
  } catch (err) {
    if (err instanceof PaymentError) return jsonError(err.message, 422, err.code);
    console.error("[oyechain] build tx:", err);
    return jsonError("Couldn't prepare the payment. Try again.", 503);
  }
}
