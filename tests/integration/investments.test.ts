import { describe, expect, it } from "vitest";
import { Investment } from "@/models";
import { createInvestment, deleteInvestment, listInvestments, updateInvestment } from "@/modules/investments/service";
import { makeUser } from "../support/factory";

describe("investments", () => {
  it("creates, calculates return, updates and deletes a user investment", async () => {
    const { userId } = await makeUser();
    const { id } = await createInvestment(userId, {
      name: "Tesouro Selic",
      kind: "treasury",
      institution: "Corretora X",
      ticker: "selic 2029",
      investedAmount: 100_000,
      currentAmount: 108_500,
      startDate: "2026-01-10",
      maturityDate: "2029-03-01",
      liquidity: "daily",
      status: "active",
      notes: "Reserva de longo prazo",
    });

    const [created] = await listInvestments(userId);
    expect(created).toMatchObject({ id, ticker: "SELIC 2029", gain: 8_500, returnPct: 8.5 });

    await updateInvestment(userId, id, {
      name: "Tesouro Selic",
      kind: "treasury",
      institution: "Corretora X",
      ticker: "selic 2029",
      investedAmount: 100_000,
      currentAmount: 110_000,
      startDate: "2026-01-10",
      maturityDate: "2029-03-01",
      liquidity: "daily",
      status: "redeemed",
      notes: "Resgatado",
    });
    expect(await Investment.findById(id).lean()).toMatchObject({ currentAmount: 110_000, status: "redeemed" });

    await deleteInvestment(userId, id);
    expect(await Investment.exists({ _id: id })).toBeNull();
  });

  it("keeps investments isolated by user and validates dates", async () => {
    const one = await makeUser();
    const two = await makeUser();
    const { id } = await createInvestment(one.userId, {
      name: "CDB",
      kind: "fixed_income",
      investedAmount: 50_000,
      currentAmount: 50_000,
      startDate: "2026-05-01",
    });

    expect(await listInvestments(two.userId)).toHaveLength(0);
    await expect(deleteInvestment(two.userId, id)).rejects.toThrow(/não encontrado/i);
    await expect(createInvestment(one.userId, {
      name: "Inválido",
      kind: "fixed_income",
      investedAmount: 100,
      currentAmount: 100,
      startDate: "2026-05-01",
      maturityDate: "2026-04-30",
    })).rejects.toThrow();
  });

  it("stores quantity and average purchase price for a quoted B3 position", async () => {
    const { userId } = await makeUser();
    await createInvestment(userId, {
      name: "Petrobras",
      kind: "stocks",
      ticker: "petr4",
      quantity: 125.5,
      averagePrice: 3_200,
      investedAmount: 401_600,
      currentAmount: 401_600,
      startDate: "2026-11-20",
    });

    const [position] = await listInvestments(userId);
    expect(position).toMatchObject({ ticker: "PETR4", quantity: 125.5, averagePrice: 3_200 });

    await expect(createInvestment(userId, {
      name: "Posição incompleta",
      kind: "stocks",
      ticker: "VALE3",
      quantity: 10,
      investedAmount: 5_000,
      currentAmount: 5_000,
      startDate: "2026-11-20",
    })).rejects.toThrow();
  });
});
