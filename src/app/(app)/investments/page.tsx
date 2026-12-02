import { TrendingDown, TrendingUp } from "lucide-react";
import { requireUser } from "@/modules/auth/dal";
import { listInvestments } from "@/modules/investments/service";
import { getB3Quotes } from "@/modules/investments/market-data";
import { INVESTMENT_KIND_LABEL, INVESTMENT_LIQUIDITY_LABEL } from "@/modules/investments/schemas";
import { formatDate, toISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { Stat } from "@/components/ui/stat";
import { DeleteInvestmentButton, InvestmentFormButton } from "./_components/investment-form";

export const metadata = { title: "Investimentos" };

export default async function InvestmentsPage() {
  const user = await requireUser();
  const investments = await listInvestments(user.id);
  const quotedPositions = investments.filter(({ status, kind, ticker, quantity }) =>
    status === "active" && (kind === "stocks" || kind === "real_estate_fund") && ticker && quantity,
  );
  const quotedIds = new Set(quotedPositions.map(({ id }) => id));
  const market = await getB3Quotes(quotedPositions.map(({ ticker }) => ticker));
  const portfolio = investments.map((investment) => {
    const quote = quotedIds.has(investment.id) ? market.quotes[investment.ticker] : undefined;
    const marketAmount = quote && investment.quantity ? Math.round(quote.price * investment.quantity) : null;
    const currentAmount = marketAmount ?? investment.currentAmount;
    const gain = currentAmount - investment.investedAmount;
    return { ...investment, quote, manualAmount: investment.currentAmount, currentAmount, gain, returnPct: investment.investedAmount ? (gain / investment.investedAmount) * 100 : 0 };
  });
  const active = portfolio.filter((investment) => investment.status === "active");
  const invested = active.reduce((sum, investment) => sum + investment.investedAmount, 0);
  const current = active.reduce((sum, investment) => sum + investment.currentAmount, 0);
  const gain = current - invested;
  const returnPct = invested ? (gain / invested) * 100 : 0;
  const currency = user.preferences.currency;
  const dateFormat = user.preferences.dateFormat;

  return (
    <>
      <PageHeader title="Investimentos" description="Acompanhe suas aplicações. Cotações de ações e FIIs são fornecidas pela brapi e podem ter atraso." actions={<InvestmentFormButton />} />
      {market.unavailable.length > 0 && (
        <div className="mb-4 rounded-xl bg-warn-soft px-4 py-3 text-xs text-amber-900">
          Cotação indisponível para {market.unavailable.join(", ")}. Exibindo os valores cadastrados. {!market.providerConfigured && "Configure BRAPI_API_KEY para consultar outros ativos."}
        </div>
      )}
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total aplicado" value={formatMoney(invested, currency)} />
        <Stat label="Valor atual" value={formatMoney(current, currency)} tone={gain >= 0 ? "pos" : "neg"} />
        <Stat label="Resultado" value={formatMoney(gain, currency, { sign: true })} tone={gain > 0 ? "pos" : gain < 0 ? "neg" : undefined} hint={`${returnPct >= 0 ? "+" : ""}${returnPct.toFixed(2).replace(".", ",")}%`} />
        <Stat label="Posições ativas" value={active.length} hint={`${investments.filter((investment) => investment.status === "redeemed").length} resgatadas`} />
      </section>

      {investments.length === 0 ? (
        <EmptyState icon={<TrendingUp size={20} />} title="Nenhum investimento cadastrado" description="Cadastre renda fixa, Tesouro Direto, ações, fundos, FIIs, criptomoedas ou previdência para acompanhar sua carteira." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {portfolio.map((investment) => {
            const positive = investment.gain >= 0;
            return (
              <article key={investment.id} className="flex flex-col rounded-2xl bg-muted p-5">
                <div className="mb-4 flex items-start gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${positive ? "bg-pos-soft text-pos" : "bg-neg-soft text-neg"}`}>
                    {positive ? <TrendingUp size={19} /> : <TrendingDown size={19} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-bold">{investment.name}</p>
                    <p className="truncate text-xs text-ink-3">{[investment.institution, investment.ticker].filter(Boolean).join(" · ") || "Sem instituição informada"}</p>
                  </div>
                  {investment.status === "redeemed" && <Badge>Resgatado</Badge>}
                </div>
                <div className="mb-3">
                  <p className="text-xs text-ink-3">{investment.quote ? "Valor de mercado" : "Valor atual"}</p>
                  <p className="text-2xl font-extrabold tracking-tight tabular">{formatMoney(investment.currentAmount, currency)}</p>
                </div>
                {investment.quote && investment.quantity && (
                  <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-surface px-3 py-2 text-xs">
                    <div>
                      <p className="text-ink-3">Preço médio</p>
                      <p className="font-bold tabular">{formatMoney(investment.averagePrice ?? Math.round(investment.investedAmount / investment.quantity), currency)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-ink-3">Cotação</p>
                      <p className="font-bold tabular">
                        {formatMoney(investment.quote.price, currency)}
                        {investment.quote.changePercent != null && (
                          <span className={investment.quote.changePercent >= 0 ? "text-pos" : "text-neg"}> ({investment.quote.changePercent >= 0 ? "+" : ""}{investment.quote.changePercent.toFixed(2).replace(".", ",")}%)</span>
                        )}
                      </p>
                    </div>
                  </div>
                )}
                <div className="mb-3 flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-xs">
                  <span className="text-ink-3">Aplicado: {formatMoney(investment.investedAmount, currency)}</span>
                  <span className={`font-bold tabular ${investment.gain > 0 ? "text-pos" : investment.gain < 0 ? "text-neg" : "text-ink-2"}`}>
                    {formatMoney(investment.gain, currency, { sign: true })} ({investment.returnPct >= 0 ? "+" : ""}{investment.returnPct.toFixed(2).replace(".", ",")}%)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="info">{INVESTMENT_KIND_LABEL[investment.kind as keyof typeof INVESTMENT_KIND_LABEL]}</Badge>
                  <Badge>{INVESTMENT_LIQUIDITY_LABEL[investment.liquidity as keyof typeof INVESTMENT_LIQUIDITY_LABEL]}</Badge>
                  {investment.quote && <Badge tone="pos">Cotação brapi</Badge>}
                </div>
                <div className="mt-3 space-y-1 text-xs text-ink-3">
                  {investment.quote && investment.quantity && (
                    <p>
                      {new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 8 }).format(investment.quantity)} ativos · cotação de {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(investment.quote.quotedAt))}
                    </p>
                  )}
                  <p>Aplicação: {formatDate(investment.startDate, dateFormat)}</p>
                  {investment.maturityDate && <p>Vencimento: {formatDate(investment.maturityDate, dateFormat)}</p>}
                  {investment.notes && <p className="line-clamp-2">{investment.notes}</p>}
                </div>
                <div className="mt-auto flex justify-end gap-1 pt-4">
                  <InvestmentFormButton initial={{
                    id: investment.id,
                    name: investment.name,
                    kind: investment.kind as keyof typeof INVESTMENT_KIND_LABEL,
                    institution: investment.institution ?? "",
                    ticker: investment.ticker ?? "",
                    quantity: investment.quantity ?? null,
                    averagePrice: investment.averagePrice ?? null,
                    investedAmount: investment.investedAmount,
                    currentAmount: investment.manualAmount,
                    startDate: toISODate(investment.startDate),
                    maturityDate: investment.maturityDate ? toISODate(investment.maturityDate) : "",
                    liquidity: investment.liquidity as keyof typeof INVESTMENT_LIQUIDITY_LABEL,
                    status: investment.status as "active" | "redeemed",
                    notes: investment.notes ?? "",
                  }} />
                  <DeleteInvestmentButton id={investment.id} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
