import { describe, expect, it } from "vitest";
import { fromBaseUnits, ngnToUsdcBaseUnits, scaleInput, toBaseUnits } from "@/lib/amounts";

describe("amounts", () => {
  it("converts to and from base units without float noise", () => {
    expect(toBaseUnits(0.1 + 0.2, 6)).toBe(300000n);
    expect(toBaseUnits(1.5, 9)).toBe(1_500_000_000n);
    expect(fromBaseUnits(1_234_567n, 6)).toBe(1.234567);
    expect(fromBaseUnits(5n, 6)).toBe(0.000005);
  });

  it("rounds naira to USDC up so the merchant is never short", () => {
    // ₦5,000 at ₦1,355.6/USDC = 3.688403...
    expect(ngnToUsdcBaseUnits(5000, 1355.6)).toBe(3_688_404n);
    expect(ngnToUsdcBaseUnits(1355.6, 1355.6)).toBe(1_000_000n);
  });

  it("scales swap input so the minimum output covers the target", () => {
    const next = scaleInput(1000n, 900n, 1000n);
    // need ~11.1% more input plus a 0.5% buffer
    expect(next).toBeGreaterThan(1111n);
    expect(next).toBeLessThan(1120n);
  });

  it("rejects bad input", () => {
    expect(() => toBaseUnits(-1, 6)).toThrow();
    expect(() => ngnToUsdcBaseUnits(100, 0)).toThrow();
    expect(() => scaleInput(1n, 0n, 1n)).toThrow();
  });
});
