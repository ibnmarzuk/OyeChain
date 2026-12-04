"use client";

import dynamic from "next/dynamic";

// The wallet button reads window state, so render it only in the browser.
export const WalletButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  {
    ssr: false,
    loading: () => <div className="h-12 w-40 rounded-lg bg-neutral-900" />,
  },
);
