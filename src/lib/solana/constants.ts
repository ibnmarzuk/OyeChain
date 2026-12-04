// Network selection. NEXT_PUBLIC_ so the browser bundle and the server
// agree; it's inlined at build time, so changing it needs a redeploy.
//
// NEXT_PUBLIC_SOLANA_NETWORK=devnet runs a free test site: devnet RPC,
// devnet USDC (Circle's faucet hands it out), and USDC-only payments,
// because Jupiter has no devnet liquidity to swap through.
export type SolanaNetwork = "mainnet" | "devnet";
export const NETWORK: SolanaNetwork =
  process.env.NEXT_PUBLIC_SOLANA_NETWORK === "devnet" ? "devnet" : "mainnet";
export const IS_DEVNET = NETWORK === "devnet";

/** Mainnet USDC. Always used to look up USDC's market price on CoinGecko. */
export const MAINNET_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** Circle's devnet USDC: https://faucet.circle.com */
export const DEVNET_USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

/** The USDC mint merchants are paid in on this network. */
export const USDC_MINT = IS_DEVNET
  ? process.env.NEXT_PUBLIC_USDC_MINT || DEVNET_USDC_MINT
  : MAINNET_USDC_MINT;
export const USDC_DECIMALS = 6;
export const WSOL_MINT = "So11111111111111111111111111111111111111112";
export const SOL_DECIMALS = 9;

export const DEFAULT_RPC_URL = IS_DEVNET
  ? "https://api.devnet.solana.com"
  : "https://api.mainnet-beta.solana.com";

export function explorerTxUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}${IS_DEVNET ? "?cluster=devnet" : ""}`;
}
