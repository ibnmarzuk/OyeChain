import "server-only";
import { Connection } from "@solana/web3.js";
import { DEFAULT_RPC_URL, IS_DEVNET } from "./constants";

// All RPC traffic goes through the server so a paid RPC URL (which often
// embeds a key) never reaches the browser.
let conn: Connection | null = null;

export function getConnection(): Connection {
  if (!conn) {
    // Each network has its own override, so a mainnet SOLANA_RPC_URL shared
    // across environments can't leak into a devnet build.
    const override = IS_DEVNET ? process.env.SOLANA_DEVNET_RPC_URL : process.env.SOLANA_RPC_URL;
    const url = override || DEFAULT_RPC_URL;
    conn = new Connection(url, "confirmed");
  }
  return conn;
}
