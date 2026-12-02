import "server-only";
import { connectDB } from "@/lib/db";
import { Investment } from "@/models";
import { audit } from "@/modules/shared/audit";
import { assertOwned } from "@/modules/shared/ownership";
import { investmentSchema, type InvestmentInput } from "./schemas";

export async function listInvestments(userId: string) {
  await connectDB();
  const rows = await Investment.find({ userId }).sort({ status: 1, kind: 1, createdAt: -1 }).lean();
  return rows.map((row) => {
    const gain = row.currentAmount - row.investedAmount;
    return { ...row, id: String(row._id), gain, returnPct: row.investedAmount ? (gain / row.investedAmount) * 100 : 0 };
  });
}

export async function createInvestment(userId: string, input: InvestmentInput) {
  const data = investmentSchema.parse(input);
  await connectDB();
  const doc = await Investment.create({ ...data, ticker: data.ticker.toUpperCase(), userId });
  await audit(userId, "investment", doc._id, "create", null, doc.toObject());
  return { id: String(doc._id) };
}

export async function updateInvestment(userId: string, id: string, input: InvestmentInput) {
  const data = investmentSchema.parse(input);
  await connectDB();
  const before = await assertOwned(Investment, userId, id, "Investimento");
  const next = { ...data, ticker: data.ticker.toUpperCase() };
  await Investment.updateOne({ _id: id, userId }, { $set: next });
  await audit(userId, "investment", id, "update", before, next);
}

export async function deleteInvestment(userId: string, id: string) {
  await connectDB();
  const before = await assertOwned(Investment, userId, id, "Investimento");
  await Investment.deleteOne({ _id: id, userId });
  await audit(userId, "investment", id, "delete", before, null);
}
