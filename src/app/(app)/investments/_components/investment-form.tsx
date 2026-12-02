"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { MoneyInput } from "@/components/ui/money-input";
import { useAction } from "@/hooks/use-action";
import type { ActionResult } from "@/lib/errors";
import { createInvestmentAction, deleteInvestmentAction, updateInvestmentAction } from "@/modules/investments/actions";
import { INVESTMENT_KIND_LABEL, INVESTMENT_LIQUIDITY_LABEL } from "@/modules/investments/schemas";

const todayISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export type InvestmentFormValue = {
  id?: string;
  name: string;
  kind: keyof typeof INVESTMENT_KIND_LABEL;
  institution: string;
  ticker: string;
  quantity: number | null;
  averagePrice: number | null;
  investedAmount: number | null;
  currentAmount: number | null;
  startDate: string;
  maturityDate: string;
  liquidity: keyof typeof INVESTMENT_LIQUIDITY_LABEL;
  status: "active" | "redeemed";
  notes: string;
};

const blankInvestment = (): InvestmentFormValue => ({
  name: "",
  kind: "fixed_income",
  institution: "",
  ticker: "",
  quantity: null,
  averagePrice: null,
  investedAmount: null,
  currentAmount: null,
  startDate: todayISO(),
  maturityDate: "",
  liquidity: "daily",
  status: "active",
  notes: "",
});

export function InvestmentFormButton({ initial }: { initial?: InvestmentFormValue }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<InvestmentFormValue>(initial ?? blankInvestment());
  const editing = !!initial?.id;
  const supportsMarketQuote = v.kind === "stocks" || v.kind === "real_estate_fund";
  const set = <K extends keyof InvestmentFormValue>(key: K, value: InvestmentFormValue[K]) => setV((state) => ({ ...state, [key]: value }));
  const { run, pending, fieldErrors: err } = useAction<InvestmentFormValue, unknown>(
    (input): Promise<ActionResult<unknown>> => {
      const payload = { ...input, investedAmount: input.investedAmount ?? 0, currentAmount: input.currentAmount ?? input.investedAmount ?? 0 };
      delete (payload as { id?: string }).id;
      return editing ? updateInvestmentAction(initial!.id!, payload) : createInvestmentAction(payload);
    },
    {
      success: editing ? "Investimento atualizado" : "Investimento cadastrado",
      onSuccess: () => {
        setOpen(false);
        if (!editing) setV(blankInvestment());
      },
    },
  );

  return (
    <>
      {editing ? (
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <Pencil size={14} /> Editar
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus size={16} strokeWidth={2.5} /> Novo investimento
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Editar investimento" : "Novo investimento"} description="Cadastre a posição atual. O registro não altera o saldo das suas contas." size="lg">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(v);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome" error={err.name} className="sm:col-span-2">
              <Input value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: CDB Reserva ou Ações Petrobras" autoFocus invalid={!!err.name} />
            </Field>
            <Field label="Tipo" error={err.kind}>
              <Select
                value={v.kind}
                onChange={(e) => {
                  const kind = e.target.value as InvestmentFormValue["kind"];
                  const quoted = kind === "stocks" || kind === "real_estate_fund";
                  setV((state) => ({ ...state, kind, quantity: quoted ? state.quantity : null, averagePrice: quoted ? state.averagePrice : null }));
                }}
                invalid={!!err.kind}
              >
                {Object.entries(INVESTMENT_KIND_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Instituição" error={err.institution}>
              <Input value={v.institution} onChange={(e) => set("institution", e.target.value)} placeholder="Ex.: Banco ou corretora" invalid={!!err.institution} />
            </Field>
            <Field label="Código ou ticker (opcional)" error={err.ticker}>
              <Input value={v.ticker} onChange={(e) => set("ticker", e.target.value.toUpperCase())} placeholder="Ex.: PETR4" maxLength={20} invalid={!!err.ticker} />
            </Field>
            <Field label="Liquidez" error={err.liquidity}>
              <Select value={v.liquidity} onChange={(e) => set("liquidity", e.target.value as InvestmentFormValue["liquidity"])} invalid={!!err.liquidity}>
                {Object.entries(INVESTMENT_LIQUIDITY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </Field>
            {supportsMarketQuote && (
              <>
                <Field label="Quantidade" error={err.quantity} hint="Aceita quantidades fracionárias.">
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0.00000001"
                    step="any"
                    value={v.quantity ?? ""}
                    onChange={(e) => set("quantity", e.target.value ? Number(e.target.value) : null)}
                    placeholder="Ex.: 100"
                    invalid={!!err.quantity}
                  />
                </Field>
                <Field label="Preço médio de compra" error={err.averagePrice} hint="Usado para comparar com a cotação da B3.">
                  <MoneyInput value={v.averagePrice} onChange={(value) => set("averagePrice", value)} invalid={!!err.averagePrice} />
                </Field>
              </>
            )}
            <Field label="Total aplicado" error={err.investedAmount}>
              <MoneyInput value={v.investedAmount} onChange={(value) => set("investedAmount", value)} invalid={!!err.investedAmount} />
            </Field>
            <Field label={supportsMarketQuote ? "Valor atual manual" : "Valor atual"} error={err.currentAmount} hint={supportsMarketQuote ? "Usado se a cotação estiver indisponível." : "Se ficar vazio, será igual ao valor aplicado."}>
              <MoneyInput value={v.currentAmount} onChange={(value) => set("currentAmount", value)} invalid={!!err.currentAmount} />
            </Field>
            <Field label="Data da aplicação" error={err.startDate}>
              <Input type="date" value={v.startDate} onChange={(e) => set("startDate", e.target.value)} invalid={!!err.startDate} />
            </Field>
            <Field label="Vencimento (opcional)" error={err.maturityDate}>
              <Input type="date" value={v.maturityDate} onChange={(e) => set("maturityDate", e.target.value)} invalid={!!err.maturityDate} />
            </Field>
            {editing && (
              <Field label="Status">
                <Select value={v.status} onChange={(e) => set("status", e.target.value as InvestmentFormValue["status"])}>
                  <option value="active">Ativo</option>
                  <option value="redeemed">Resgatado</option>
                </Select>
              </Field>
            )}
            <Field label="Observações" className="sm:col-span-2" error={err.notes}>
              <Textarea rows={2} value={v.notes} onChange={(e) => set("notes", e.target.value)} maxLength={500} invalid={!!err.notes} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" loading={pending}>{editing ? "Salvar" : "Cadastrar"}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function DeleteInvestmentButton({ id }: { id: string }) {
  return (
    <ConfirmButton action={() => deleteInvestmentAction(id)} title="Excluir investimento?" description="O cadastro será removido definitivamente. Nenhum saldo de conta será alterado." confirmLabel="Excluir" success="Investimento excluído">
      <Trash2 size={14} />
    </ConfirmButton>
  );
}
