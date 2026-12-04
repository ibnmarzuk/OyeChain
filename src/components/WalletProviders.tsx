"use client";

import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import "@solana/wallet-adapter-react-ui/styles.css";
import type { ReactNode } from "react";
import { DEFAULT_RPC_URL } from "@/lib/solana/constants";

// Wallets are discovered through the Wallet Standard (Phantom, Solflare,
// Backpack...), so no adapter list is needed. The browser never makes RPC
// calls itself: balances, transactions and status all go through our API.
const ENDPOINT = DEFAULT_RPC_URL;

export function WalletProviders({ children }: { children: ReactNode }) {
  return (
    <ConnectionProvider endpoint={ENDPOINT}>
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
