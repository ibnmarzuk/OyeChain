import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => {} }));

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const RATES = { rates: { ngn: { value: 1_366_000 }, usd: { value: 1000 } } };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("COINGECKO_API_KEY", "test-key");
  vi.stubEnv("COINGECKO_API_PLAN", "");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const hosts = () => fetchMock.mock.calls.map((c) => new URL(c[0] as string).host);
const header = (i: number) => (fetchMock.mock.calls[i][1] as { headers: Record<string, string> }).headers;

describe("CoinGecko plan detection", () => {
  it("switches to the Pro URL and header when a Pro key hits the demo URL", async () => {
    fetchMock
      .mockResolvedValueOnce(json(400, { error_code: 10010, status: { error_message: "use pro" } }))
      .mockImplementation(async () => json(200, RATES));
    const { getNgnPerUsd } = await import("@/lib/coingecko");
    expect(await getNgnPerUsd()).toBe(1366);
    await getNgnPerUsd(); // remembered: goes straight to pro
    expect(hosts()).toEqual(["api.coingecko.com", "pro-api.coingecko.com", "pro-api.coingecko.com"]);
    expect(header(1)["x-cg-pro-api-key"]).toBe("test-key");
  });

  it("concurrent first calls both land on pro", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      new URL(url).host === "api.coingecko.com"
        ? json(400, { error_code: 10010 })
        : json(200, url.includes("exchange_rates") ? RATES : { data: [] }),
    );
    const { getNgnPerUsd, getSolanaTokens } = await import("@/lib/coingecko");
    const [rate] = await Promise.all([getNgnPerUsd(), getSolanaTokens(["x"])]);
    expect(rate).toBe(1366);
    await getNgnPerUsd();
    expect(hosts().at(-1)).toBe("pro-api.coingecko.com");
  });

  it("stays on demo for a Demo key", async () => {
    fetchMock.mockImplementation(async () => json(200, RATES));
    const { getNgnPerUsd } = await import("@/lib/coingecko");
    await getNgnPerUsd();
    expect(hosts()).toEqual(["api.coingecko.com"]);
    expect(header(0)["x-cg-demo-api-key"]).toBe("test-key");
  });

  it("honours a pinned plan and doesn't switch", async () => {
    vi.stubEnv("COINGECKO_API_PLAN", "pro");
    fetchMock.mockImplementation(async () => json(401, { status: { error_code: 10011 } }));
    const { getNgnPerUsd } = await import("@/lib/coingecko");
    await expect(getNgnPerUsd()).rejects.toThrow("401");
    expect(hosts()).toEqual(["pro-api.coingecko.com"]);
  });

  it("doesn't switch on ordinary errors", async () => {
    fetchMock.mockImplementation(async () => json(429, { status: { error_code: 429 } }));
    const { getNgnPerUsd } = await import("@/lib/coingecko");
    await expect(getNgnPerUsd()).rejects.toThrow("429");
    expect(hosts()).toEqual(["api.coingecko.com"]);
  });
});
