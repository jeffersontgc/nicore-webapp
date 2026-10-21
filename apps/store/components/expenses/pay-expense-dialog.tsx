"use client";

import React from "react";
import {
  fetchPaymentMethods,
  type ExpenseRow,
  type PaymentMethod,
} from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { formatDate, toNumber } from "@/lib/expense-labels";

export interface PayValues {
  amount: number;
  paymentMethodUuid?: string;
  reference: string;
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
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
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
  const [amount, setAmount] = React.useState<string>(
    String(expense.outstanding),
  );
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

  const value = toNumber(amount);
  const tooMuch = value > expense.outstanding;
  const left = expense.outstanding - value;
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
              })
            }
            disabled={value <= 0 || tooMuch}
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
            className="rounded-campo border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm font-medium text-error"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
          {[
            ["Total del gasto", expense.total, false],
            ["Ya pagado", expense.paidTotal, false],
            ["Falta pagar", expense.outstanding, true],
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

        {expense.dueDate ? (
          <p className="text-[13px] text-tenue">
            {expense.daysOverdue !== null && expense.daysOverdue > 0 ? (
              <span className="font-medium text-error">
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
            onChange={(e) => setAmount(e.target.value)}
            className={`cifra text-right text-xl font-bold ${FIELD}`}
          />
          {tooMuch ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-error">
              No se puede pagar más de lo que se debe.
            </p>
          ) : left > 0 ? (
            <p className="mt-1.5 text-xs text-tenue">
              Quedarían C$ {left.toFixed(2)} por pagar.
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-exito">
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
          <p className="flex items-start gap-2 rounded-campo border border-aviso/30 bg-aviso/10 px-3.5 py-2.5 text-[13px] text-aviso">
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
