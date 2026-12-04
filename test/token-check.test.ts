import { describe, expect, it } from "vitest";
import { checkToken } from "@/lib/token-check";

const base = { symbol: "WIF", paymentUsd: 3.7, ngnPerUsd: 1358, safety: null };
const risky = {
  mintAuthority: true,
  freezeAuthority: true,
  top10HoldersPct: 91.2,
  holderCount: 40,
};

describe("checkToken", () => {
  it("passes a deep market", () => {
    const c = checkToken({ ...base, liquidityUsd: 2_500_000 });
    expect(c.verdict).toBe("good");
    expect(c.lines).toHaveLength(1);
    expect(c.lines[0].text).toMatch(/^Easy to swap/);
  });

  it("warns when the payment is a big share of the market", () => {
    const c = checkToken({ ...base, paymentUsd: 500, liquidityUsd: 20_000 });
    expect(c.verdict).toBe("careful");
    expect(c.lines[0].text).toMatch(/push its price/);
  });

  it("warns on a small market even for a small payment", () => {
    const c = checkToken({ ...base, liquidityUsd: 5_000 });
    expect(c.verdict).toBe("careful");
    expect(c.lines[0].text).toMatch(/cost a little more/);
  });

  it("warns when there is no market data", () => {
    const c = checkToken({ ...base, liquidityUsd: null });
    expect(c.verdict).toBe("careful");
    expect(c.lines[0].text).toMatch(/no trading data/);
  });

  it("adds creator-control warnings for small tokens", () => {
    const c = checkToken({ ...base, liquidityUsd: 50_000, safety: risky });
    expect(c.lines.map((l) => l.text).join(" ")).toMatch(/freeze.*make more.*91% .*10 wallets/s);
  });

  it("skips creator-control warnings for large markets", () => {
    const c = checkToken({ ...base, liquidityUsd: 5_000_000, safety: risky });
    expect(c.verdict).toBe("good");
    expect(c.lines).toHaveLength(1);
  });

  it("uses no jargon in any line", () => {
    const all = [
      checkToken({ ...base, liquidityUsd: null, safety: risky }),
      checkToken({ ...base, paymentUsd: 500, liquidityUsd: 20_000, safety: risky }),
    ].flatMap((c) => c.lines.map((l) => l.text));
    for (const t of all) expect(t).not.toMatch(/liquidity|authority|slippage|mint\b|DEX|pool/i);
  });
});
