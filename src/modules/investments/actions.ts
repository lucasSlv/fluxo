"use server";

import { authedAction } from "@/modules/auth/dal";
import { createInvestment, deleteInvestment, updateInvestment } from "./service";
import type { InvestmentInput } from "./schemas";

export async function createInvestmentAction(input: InvestmentInput) {
  return authedAction("investment.create", (u) => createInvestment(u.id, input));
}

export async function updateInvestmentAction(id: string, input: InvestmentInput) {
  return authedAction("investment.update", (u) => updateInvestment(u.id, id, input));
}

export async function deleteInvestmentAction(id: string) {
  return authedAction("investment.delete", (u) => deleteInvestment(u.id, id));
}
