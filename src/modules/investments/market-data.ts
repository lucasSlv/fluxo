import "server-only";
import { z } from "zod";
import { logger } from "@/lib/logger";

const FREE_TICKERS = new Set(["PETR4", "MGLU3", "VALE3", "ITUB4"]);
const TICKER_PATTERN = /^[A-Z0-9]{4,12}$/;

const quoteResponseSchema = z.object({
  results: z.array(z.object({
    requestedSymbol: z.string(),
    symbol: z.string(),
    data: z.object({
      shortName: z.string().optional(),
      currency: z.string(),
      regularMarketPrice: z.number().nonnegative(),
      regularMarketChangePercent: z.number().optional(),
      regularMarketTime: z.iso.datetime({ offset: true }),
    }),
  })),
  requestedAt: z.string().optional(),
});

export type MarketQuote = {
  ticker: string;
  name: string;
  price: number;
  changePercent: number | null;
  quotedAt: string;
  source: "brapi";
};

export type MarketQuotesResult = {
  quotes: Record<string, MarketQuote>;
  unavailable: string[];
  providerConfigured: boolean;
};

type FetchLike = typeof fetch;

async function fetchQuote(ticker: string, apiKey: string | undefined, request: FetchLike): Promise<MarketQuote> {
  const url = new URL("https://brapi.dev/api/v2/stocks/quote");
  url.searchParams.set("symbols", ticker);
  const response = await request(url, {
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    next: { revalidate: 900 },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`brapi respondeu HTTP ${response.status}`);

  const payload = quoteResponseSchema.parse(await response.json());
  const result = payload.results[0];
  if (!result) throw new Error("brapi não retornou a cotação solicitada");
  return {
    ticker: result.symbol.toUpperCase(),
    name: result.data.shortName ?? result.symbol,
    price: Math.round(result.data.regularMarketPrice * 100),
    changePercent: result.data.regularMarketChangePercent ?? null,
    quotedAt: result.data.regularMarketTime,
    source: "brapi",
  };
}

/** Consulta preços de ativos negociados na B3 sem deixar uma falha externa derrubar a carteira. */
export async function getB3Quotes(tickers: string[], request: FetchLike = fetch): Promise<MarketQuotesResult> {
  const apiKey = process.env.BRAPI_API_KEY?.trim() || undefined;
  const normalized = [...new Set(tickers.map((ticker) => ticker.trim().toUpperCase()).filter((ticker) => TICKER_PATTERN.test(ticker)))];
  const allowed = apiKey ? normalized : normalized.filter((ticker) => FREE_TICKERS.has(ticker));
  const unavailable = apiKey ? [] : normalized.filter((ticker) => !FREE_TICKERS.has(ticker));
  const settled = await Promise.allSettled(allowed.map((ticker) => fetchQuote(ticker, apiKey, request)));
  const quotes: Record<string, MarketQuote> = {};

  settled.forEach((result, index) => {
    const requestedTicker = allowed[index];
    if (result.status === "fulfilled") {
      // Indexamos também pelo código pedido para suportar mudanças de ticker informadas pelo provedor.
      quotes[requestedTicker] = result.value;
    } else {
      unavailable.push(requestedTicker);
      logger.warn("market_quote_failed", { provider: "brapi", ticker: requestedTicker, err: result.reason });
    }
  });

  return { quotes, unavailable, providerConfigured: !!apiKey };
}
