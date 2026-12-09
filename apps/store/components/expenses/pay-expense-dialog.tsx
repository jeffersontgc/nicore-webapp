"use client";

import React from "react";
import {
  fetchPaymentMethods,
  type ExpenseRow,
  type IrWithholdingInput,
  type PaymentMethod,
} from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import IrWithholdingField from "@/components/ir-withholdings/ir-withholding-field";
import IrWithholdingPrintButton from "@/components/ir-withholdings/ir-withholding-print-button";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { useIrWithholdingForm } from "@/hooks/use-ir-withholding-form";
import { formatDate, toNumber } from "@/lib/expense-labels";
import { roundMoney } from "@/lib/vat";

export interface PayValues {
  amount: number;
  paymentMethodUuid?: string;
  reference: string;
  /** Nulo = no retener. */
  irWithholding: IrWithholdingInput | null;
}

interface Props {
  storeUuid: string;
  expense: ExpenseRow;
  onClose: () => void;
  onConfirm: (values: PayValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Pagar un gasto.
 *
 * **Viene puesto lo que queda por pagar**, porque pagarlo entero es lo que se
 * hace casi siempre; el abono parcial es la excepción y para eso se borra el
 * número.
 *
 * **Avisa cuando sale de la gaveta.** Es el movimiento que descuadra el arqueo
 * de la noche si nadie lo registró, y decirlo antes de confirmar es más útil
 * que explicarlo después.
 */
const PayExpenseDialog = ({
  storeUuid,
  expense,
  onClose,
  onConfirm,
  isBusy,
  error,
}: Props) => {
  // `null` = no lo tocó: sigue al máximo pagable, que baja si se retiene.
  const [typedAmount, setTypedAmount] = React.useState<string | null>(null);
  const [methodUuid, setMethodUuid] = React.useState<string>("");
  const [reference, setReference] = React.useState<string>("");
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);

  React.useEffect((): (() => void) => {
    let alive = true;
    fetchPaymentMethods(storeUuid)
      .then((list) => {
        // El fiado no es forma de pagar un gasto.
        if (alive) setMethods(list.filter((m) => m.type !== "CREDIT"));
      })
      .catch(() => undefined);
    return (): void => {
      alive = false;
    };
  }, [storeUuid]);

  const existingWithholding = expense.irWithholding;
  const withholding = useIrWithholdingForm({
    storeUuid,
    sourceType: "EXPENSE",
    documentUuid: expense.uuid,
    isOffered: existingWithholding === null,
    defaultChecked: true,
  });
  // `outstanding` ya viene neto de la retención activa; solo falta la nueva.
  const remaining = roundMoney(expense.outstanding - withholding.amount);
  const isWithholdingTooHigh = remaining < 0;
  const maxPayable = Math.max(remaining, 0);
  const amount = typedAmount ?? String(maxPayable);

  const value = toNumber(amount);
  const tooMuch = value > maxPayable;
  // Si no queda nada que pagar pero se retiene, solo se registra la retención.
  const isWithholdingOnly = value === 0 && withholding.amount > 0;
  const left = maxPayable - value;
  const isCash =
    !methodUuid || methods.find((m) => m.uuid === methodUuid)?.type === "CASH";

  return (
    <Modal
      title={`Pagar ${expense.expenseNumber}`}
      subtitle={
        expense.supplierName ??
        expense.categories ??
        expense.description ??
        undefined
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onConfirm({
                amount: value,
                ...(methodUuid && { paymentMethodUuid: methodUuid }),
                reference: reference.trim(),
                irWithholding: withholding.input,
              })
            }
            disabled={
              isWithholdingTooHigh ||
              (value <= 0 && !isWithholdingOnly) ||
              tooMuch ||
              withholding.isBlocking
            }
            loading={isBusy}
            loadingText="Pagando…"
          >
            Registrar el pago
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error-suave px-3.5 py-2.5 text-sm font-medium text-error-texto"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
          {[
            ["Total del gasto", expense.total, false],
            ["Ya pagado", expense.paidTotal, false],
            ...(existingWithholding
              ? [[`Retenido ${existingWithholding.number}`, existingWithholding.amount, false]]
              : []),
            ...(withholding.amount > 0
              ? [["Retención IR de este pago", withholding.amount, false]]
              : []),
            ["Falta pagar", maxPayable, true],
          ].map(([label, figure, strong]) => (
            <div
              key={label as string}
              className={`flex items-baseline justify-between gap-3 px-3.5 py-2.5 ${
                strong ? "bg-superficie-2" : "bg-superficie"
              }`}
            >
              <span
                className={
                  strong
                    ? "text-sm font-semibold text-texto"
                    : "text-sm text-tenue"
                }
              >
                {label}
              </span>
              <b
                className={`cifra ${strong ? "text-lg font-bold" : "font-semibold"} text-texto`}
              >
                <Money amount={figure as number} />
              </b>
            </div>
          ))}
        </div>

        {existingWithholding ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-tenue">
            <span>La retención IR ya está aplicada a este gasto.</span>
            <IrWithholdingPrintButton
              storeUuid={storeUuid}
              withholdingUuid={existingWithholding.uuid}
              number={existingWithholding.number}
            />
          </div>
        ) : (
          <IrWithholdingField form={withholding} idPrefix="pag-withholding" />
        )}

        {expense.dueDate ? (
          <p className="text-[13px] text-tenue">
            {expense.daysOverdue !== null && expense.daysOverdue > 0 ? (
              <span className="font-medium text-error-texto">
                Venció el {formatDate(expense.dueDate)}, hace{" "}
                {expense.daysOverdue}{" "}
                {expense.daysOverdue === 1 ? "día" : "días"}.
              </span>
            ) : (
              <>Vence el {formatDate(expense.dueDate)}.</>
            )}
          </p>
        ) : null}

        <div>
          <label htmlFor="pag-amount" className={LABEL}>
            Cuánto se paga
          </label>
          <input
            id="pag-amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setTypedAmount(e.target.value)}
            className={`cifra text-right text-xl font-bold ${FIELD}`}
          />
          {isWithholdingTooHigh ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-error-texto">
              La retención supera lo pendiente: desmarcala o revisá la base.
            </p>
          ) : tooMuch ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-error-texto">
              No se puede pagar más de lo que se debe.
            </p>
          ) : isWithholdingOnly ? (
            <p className="mt-1.5 text-xs text-tenue">
              Solo se registra la retención.
            </p>
          ) : left > 0 ? (
            <p className="mt-1.5 text-xs text-tenue">
              Quedarían C$ {left.toFixed(2)} por pagar.
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-exito-texto">
              Con esto el gasto queda pagado.
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pag-method" className={LABEL}>
              Con qué se paga
            </label>
            <select
              id="pag-method"
              value={methodUuid}
              onChange={(e) => setMethodUuid(e.target.value)}
              className={FIELD}
            >
              <option value="">Efectivo</option>
              {methods.map((method) => (
                <option key={method.uuid} value={method.uuid}>
                  {method.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pag-reference" className={LABEL}>
              Referencia
            </label>
            <input
              id="pag-reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              autoComplete="off"
              placeholder="Número de transferencia o recibo"
              className={FIELD}
            />
          </div>
        </div>

        {isCash ? (
          <p className="flex items-start gap-2 rounded-campo border border-aviso/30 bg-aviso-suave px-3.5 py-2.5 text-[13px] text-aviso-texto">
            <TriangleAlert
              size={16}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>
              El efectivo sale de la caja abierta y queda como retiro. Hace
              falta un turno abierto: si no, la plata sale de la gaveta sin
              registrar y el arqueo de la noche sale corto.
            </span>
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default PayExpenseDialog;
