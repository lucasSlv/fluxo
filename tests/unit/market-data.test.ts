import { afterEach, describe, expect, it, vi } from "vitest";
import { getB3Quotes } from "@/modules/investments/market-data";

afterEach(() => {
  delete process.env.BRAPI_API_KEY;
  vi.restoreAllMocks();
});

function quoteResponse(ticker: string, price: number) {
  return new Response(JSON.stringify({
    results: [{
      requestedSymbol: ticker,
      symbol: ticker,
      data: {
        shortName: "Empresa teste",
        currency: "BRL",
        regularMarketPrice: price,
        regularMarketChangePercent: 1.25,
        regularMarketTime: "2026-11-28T20:10:00.000Z",
      },
    }],
  }), { status: 200, headers: { "content-type": "application/json" } });
}

describe("B3 market data", () => {
  it("uses the public trial tickers without a key and marks the others unavailable", async () => {
    const request = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      void input;
      void init;
      return quoteResponse("PETR4", 42.37);
    });
    const result = await getB3Quotes(["petr4", "BBAS3", "PETR4"], request as typeof fetch);

    expect(request).toHaveBeenCalledOnce();
    expect(String(request.mock.calls[0][0])).toContain("symbols=PETR4");
    expect(result.quotes.PETR4).toMatchObject({ price: 4_237, changePercent: 1.25, source: "brapi" });
    expect(result.unavailable).toEqual(["BBAS3"]);
    expect(result.providerConfigured).toBe(false);
  });

  it("authenticates configured requests and isolates provider failures", async () => {
    process.env.BRAPI_API_KEY = "secret-token";
    const request = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const ticker = new URL(String(input)).searchParams.get("symbols")!;
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer secret-token");
      return ticker === "VALE3" ? quoteResponse(ticker, 68.1) : new Response("error", { status: 503 });
    });

    const result = await getB3Quotes(["VALE3", "BBAS3"], request as typeof fetch);
    expect(result.quotes.VALE3.price).toBe(6_810);
    expect(result.unavailable).toEqual(["BBAS3"]);
    expect(result.providerConfigured).toBe(true);
  });
});
