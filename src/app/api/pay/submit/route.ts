import { VersionedTransaction } from "@solana/web3.js";
import { jsonError } from "@/lib/api";
import { getConnection } from "@/lib/solana/rpc";

// Relays a transaction the customer's wallet already signed, so the browser
// never needs its own RPC connection.
export async function POST(request: Request) {
  let raw: Buffer;
  try {
    const { transaction } = (await request.json()) as { transaction?: string };
    raw = Buffer.from(transaction ?? "", "base64");
    if (raw.length === 0 || raw.length > 1232) throw new Error("size");
    VersionedTransaction.deserialize(raw);
  } catch {
    return jsonError("Invalid transaction");
  }
  try {
    const signature = await getConnection().sendRawTransaction(raw, { maxRetries: 5 });
    return Response.json({ signature });
  } catch (err) {
    console.error("[oyechain] submit:", err);
    return jsonError("The network rejected the transaction. Try again.", 502);
  }
}
