import "server-only";
import { Connection } from "@solana/web3.js";
import { DEFAULT_RPC_URL } from "./constants";

// All RPC traffic goes through the server so a paid RPC URL (which often
// embeds a key) never reaches the browser.
let conn: Connection | null = null;

export function getConnection(): Connection {
  if (!conn) {
    const url = process.env.SOLANA_RPC_URL || DEFAULT_RPC_URL;
    conn = new Connection(url, "confirmed");
  }
  return conn;
}
