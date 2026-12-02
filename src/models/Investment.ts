import { Schema, type InferSchemaType } from "mongoose";
import { INVESTMENT_KINDS, INVESTMENT_LIQUIDITIES, INVESTMENT_STATUS } from "@/lib/constants";
import { cents, centsOptional, defineModel } from "./_helpers";

/** Posição de investimento informada pelo usuário. Valores são armazenados em centavos. */
const InvestmentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    kind: { type: String, enum: INVESTMENT_KINDS, required: true },
    institution: { type: String, trim: true, maxlength: 80, default: "" },
    ticker: { type: String, trim: true, uppercase: true, maxlength: 20, default: "" },
    quantity: { type: Number, min: 0, default: null },
    averagePrice: { ...centsOptional, min: 1, default: null },
    investedAmount: { ...cents, min: 1 },
    currentAmount: { ...cents, min: 0 },
    startDate: { type: Date, required: true },
    maturityDate: { type: Date, default: null },
    liquidity: { type: String, enum: INVESTMENT_LIQUIDITIES, default: "daily" },
    status: { type: String, enum: INVESTMENT_STATUS, default: "active" },
    notes: { type: String, maxlength: 500, default: "" },
  },
  { timestamps: true },
);
InvestmentSchema.index({ userId: 1, status: 1, kind: 1 });

export type InvestmentDoc = InferSchemaType<typeof InvestmentSchema>;
export const Investment = defineModel("Investment", InvestmentSchema);
