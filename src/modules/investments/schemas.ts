import { z } from "zod";
import { INVESTMENT_KINDS, INVESTMENT_LIQUIDITIES, INVESTMENT_STATUS } from "@/lib/constants";
import { amountCents, centsAllowZero, dateOnlyString, optionalDate, text } from "@/modules/shared/validation";

export const INVESTMENT_KIND_LABEL: Record<(typeof INVESTMENT_KINDS)[number], string> = {
  fixed_income: "Renda fixa",
  treasury: "Tesouro Direto",
  stocks: "Ações",
  funds: "Fundos de investimento",
  real_estate_fund: "Fundos imobiliários (FII)",
  crypto: "Criptomoedas",
  pension: "Previdência privada",
  other: "Outro",
};

export const INVESTMENT_LIQUIDITY_LABEL: Record<(typeof INVESTMENT_LIQUIDITIES)[number], string> = {
  daily: "Liquidez diária",
  maturity: "No vencimento",
  restricted: "Liquidez restrita",
};

export const investmentSchema = z
  .object({
    name: text(80).min(1, "Informe o nome"),
    kind: z.enum(INVESTMENT_KINDS),
    institution: text(80).optional().default(""),
    ticker: text(20).optional().default(""),
    quantity: z.number().positive("A quantidade deve ser maior que zero").max(1_000_000_000, "Quantidade muito alta").nullable().optional().default(null),
    averagePrice: amountCents.nullable().optional().default(null),
    investedAmount: amountCents,
    currentAmount: centsAllowZero,
    startDate: dateOnlyString,
    maturityDate: optionalDate,
    liquidity: z.enum(INVESTMENT_LIQUIDITIES).default("daily"),
    status: z.enum(INVESTMENT_STATUS).default("active"),
    notes: text(500).optional().default(""),
  })
  .refine((v) => (v.quantity == null) === (v.averagePrice == null), {
    path: ["averagePrice"],
    message: "Informe a quantidade e o preço médio juntos",
  })
  .refine((v) => !v.maturityDate || v.maturityDate >= v.startDate, { path: ["maturityDate"], message: "Deve ser após a data da aplicação" });

export type InvestmentInput = z.input<typeof investmentSchema>;
