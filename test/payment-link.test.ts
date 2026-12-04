import { Keypair } from "@solana/web3.js";
import { describe, expect, it } from "vitest";
import {
  decodeRequest,
  encodeRequest,
  tryDecodeRequest,
  type PaymentRequest,
} from "@/lib/payment-link";

const base = (): PaymentRequest => ({
  v: 1,
  to: Keypair.generate().publicKey.toBase58(),
  ngn: 5000,
  usdc: "3688404",
  rate: 1355.6,
  ref: Keypair.generate().publicKey.toBase58(),
  ts: 1796386189,
  label: "Jollof x2",
});

describe("payment links", () => {
  it("round-trips", () => {
    const r = base();
    expect(decodeRequest(encodeRequest(r))).toEqual(r);
  });

  it("rejects tampered or malformed links", () => {
    expect(tryDecodeRequest("not-base64-json")).toBeNull();
    const bad = { ...base(), to: "not-a-key" };
    const d = Buffer.from(JSON.stringify(bad)).toString("base64url");
    expect(tryDecodeRequest(d)).toBeNull();
    const zero = Buffer.from(JSON.stringify({ ...base(), usdc: "0" })).toString(
      "base64url",
    );
    expect(tryDecodeRequest(zero)).toBeNull();
  });

  it("drops unknown fields", () => {
    const extra = { ...base(), evil: "<script>" };
    const d = Buffer.from(JSON.stringify(extra)).toString("base64url");
    expect(decodeRequest(d)).not.toHaveProperty("evil");
  });
});

describe("transferRequestUrl", () => {
  it("builds a Solana Pay USDC transfer request", async () => {
    const { transferRequestUrl } = await import("@/lib/payment-link");
    const r = {
      v: 1 as const,
      to: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
      ngn: 100,
      usdc: "73600",
      rate: 1358.5,
      ref: "4a1ux2ecZnjc1Y4518UiLoWJKo6J1ErT7QfbZGKhSHdp",
      ts: 1,
      label: "Jollof rice",
    };
    const url = transferRequestUrl(
      r,
      "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    );
    expect(
      url.startsWith("solana:9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM?"),
    ).toBe(true);
    const q = new URL(url.replace("solana:", "https://x/")).searchParams;
    expect(q.get("amount")).toBe("0.0736");
    expect(q.get("spl-token")).toBe(
      "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    );
    expect(q.get("reference")).toBe(r.ref);
    expect(q.get("message")).toBe("Jollof rice (₦100)");
    expect(url).not.toContain("+");
  });
});
