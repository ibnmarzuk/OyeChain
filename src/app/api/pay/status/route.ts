import { jsonError } from "@/lib/api";
import { tryDecodeRequest } from "@/lib/payment-link";
import { checkPayment } from "@/lib/solana/verify";

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,90}$/;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const req = tryDecodeRequest(params.get("d"));
  if (!req) return jsonError("Invalid payment link");
  const sig = params.get("sig");
  const bh = params.get("bh");
  const submitted = sig && bh && B58.test(sig) && B58.test(bh) ? { signature: sig, blockhash: bh } : undefined;
  try {
    return Response.json(await checkPayment(req, submitted));
  } catch (err) {
    console.error("[oyechain] status:", err);
    return jsonError("Couldn't check Solana right now", 503);
  }
}
