import { jsonError } from "@/lib/api";
import { tryDecodeRequest } from "@/lib/payment-link";
import { checkPayment } from "@/lib/solana/verify";

export async function GET(request: Request) {
  const req = tryDecodeRequest(new URL(request.url).searchParams.get("d"));
  if (!req) return jsonError("Invalid payment link");
  try {
    return Response.json(await checkPayment(req));
  } catch (err) {
    console.error("[oyechain] status:", err);
    return jsonError("Couldn't check Solana right now", 503);
  }
}
