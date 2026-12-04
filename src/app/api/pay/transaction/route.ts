import { PublicKey } from "@solana/web3.js";
import { jsonError } from "@/lib/api";
import { tryDecodeRequest } from "@/lib/payment-link";
import {
  buildPaymentTransaction,
  PaymentError,
  pickTokenForWalletScan,
} from "@/lib/solana/payment-tx";
import { formatNaira } from "@/lib/format";

// A Solana Pay transaction request (GET -> label/icon, POST {account} ->
// {transaction, message}). The merchant's QR code encodes
// solana:<this URL>, so Phantom, Solflare and other wallets can scan it.
// The web pay page passes ?mint=; wallet scans don't, so we pick a token.

const CORS = { "access-control-allow-origin": "*" };

export function OPTIONS() {
  return new Response(null, {
    headers: {
      ...CORS,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    },
  });
}

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return Response.json(
    { label: "OyeChain", icon: `${origin}/icon.svg` },
    { headers: CORS },
  );
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const req = tryDecodeRequest(url.searchParams.get("d"));
  if (!req) return jsonError("Invalid payment link");
  const mintParam = url.searchParams.get("mint");
  if (mintParam) {
    try {
      new PublicKey(mintParam);
    } catch {
      return jsonError("Invalid token");
    }
  }

  let account: string;
  try {
    const body = (await request.json()) as { account?: string };
    account = new PublicKey(body.account ?? "").toBase58();
  } catch {
    return jsonError("Invalid account");
  }
  if (account === req.to)
    return jsonError("You can't pay your own payment link");

  try {
    const mint = mintParam || (await pickTokenForWalletScan(req, account));
    const { transaction, quote } = await buildPaymentTransaction(
      req,
      account,
      mint,
    );
    return Response.json(
      {
        transaction,
        quote,
        message: `Pay ${formatNaira(req.ngn)}${req.label ? ` for ${req.label}` : ""}`,
      },
      { headers: CORS },
    );
  } catch (err) {
    if (err instanceof PaymentError)
      return jsonError(err.message, 422, err.code);
    console.error("[oyechain] build tx:", err);
    return jsonError("Couldn't prepare the payment. Try again.", 503);
  }
}
