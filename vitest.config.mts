import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/empty.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // `npm run test:live` hits real CoinGecko, Jupiter and mainnet RPC.
    include: [process.env.LIVE ? "test/live/**/*.live.test.ts" : "test/*.test.ts"],
    fileParallelism: !process.env.LIVE,
  },
});
