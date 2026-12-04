import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { jsonError } from "@/lib/api";
import { USDC_MINT } from "@/lib/solana/constants";
import { getConnection } from "@/lib/solana/rpc";

// Does this wallet already have a USDC account? Wallet-app (transfer
// request) payments may fail without one; the pay page creates it.
export async function GET(_req: Request, ctx: RouteContext<"/api/usdc-account/[address]">) {
  const { address } = await ctx.params;
  let owner: PublicKey;
  try {
    owner = new PublicKey(address);
  } catch {
    return jsonError("Invalid wallet address");
  }
  try {
    const ata = getAssociatedTokenAddressSync(new PublicKey(USDC_MINT), owner, true);
    const info = await getConnection().getAccountInfo(ata);
    return Response.json({ exists: info !== null });
  } catch (err) {
    console.error("[oyechain] usdc account:", err);
    return jsonError("Couldn't check this wallet.", 503);
  }
}
