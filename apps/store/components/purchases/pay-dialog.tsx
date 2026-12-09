"use client";

import React from "react";
import {
  fetchPaymentMethods,
  type IrWithholdingInput,
  type PaymentMethod,
  type PurchaseInvoiceRow,
} from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import IrWithholdingField from "@/components/ir-withholdings/ir-withholding-field";
import IrWithholdingPrintButton from "@/components/ir-withholdings/ir-withholding-print-button";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { useIrWithholdingForm } from "@/hooks/use-ir-withholding-form";
import { formatDate, toNumber } from "@/lib/purchase-labels";
import { roundMoney } from "@/lib/vat";

interface Props {
  storeUuid: string;
  invoice: PurchaseInvoiceRow;
  onClose: () => void;
  onConfirm: (values: {
    amount: number;
    paymentMethodUuid?: string;
    reference: string;
    /** Nulo = no retener. */
    irWithholding: IrWithholdingInput | null;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Pagarle al proveedor.
 *
 * **Viene puesto el saldo completo**, porque pagar la factura entera es lo que
 * se hace nueve de cada diez veces. El abono parcial es la excepción, y para eso
 * se borra el número.
 *
 * Avisa cuando el pago sale de la gaveta: es la operación que descuadra el
 * arqueo de la noche si nadie la registró, y decirlo antes de confirmar es más
 * útil que explicarlo después.
 */
const PayDialog = ({
  storeUuid,
  invoice,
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
    let active = true;
    fetchPaymentMethods(storeUuid)
      .then((list) => {
        if (active) setMethods(list.filter((m) => m.type !== "CREDIT"));
      })
      .catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [storeUuid]);

  const existingWithholding = invoice.irWithholding;
  const withholding = useIrWithholdingForm({
    storeUuid,
    sourceType: "PURCHASE",
    documentUuid: invoice.uuid,
    isOffered: existingWithholding === null,
    defaultChecked: true,
  });
  // `pending` ya viene neto de la retención activa; solo falta la nueva.
  const remaining = roundMoney(invoice.pending - withholding.amount);
  const isWithholdingTooHigh = remaining < 0;
  const maxPayable = Math.max(remaining, 0);
  const amount = typedAmount ?? String(maxPayable);

  const value = toNumber(amount);
  const tooMuch = value > maxPayable;
  // Si no queda nada que pagar pero se retiene, solo se registra la retención.
  const isWithholdingOnly = value === 0 && withholding.amount > 0;
  const isCash = methods.find((m) => m.uuid === methodUuid)?.type === "CASH";
  const left = maxPayable - value;

  return (
    <Modal
      title={`Pagar ${invoice.purchaseNumber}`}
      subtitle={`${invoice.supplierName}${invoice.supplierInvoiceNumber ? ` · factura ${invoice.supplierInvoiceNumber}` : ""}`}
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
        <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
          {[
            ["Total de la factura", invoice.total],
            ["Ya pagado", invoice.paidTotal],
            ...(existingWithholding
              ? [[`Retenido ${existingWithholding.number}`, existingWithholding.amount]]
              : []),
            ...(withholding.amount > 0
              ? [["Retención IR de este pago", withholding.amount]]
              : []),
            ["Pendiente", maxPayable],
          ].map(([label, figure], index, rows) => (
            <div
              key={label as string}
              className={`flex items-baseline justify-between gap-3 px-3.5 py-2.5 ${
                index === rows.length - 1 ? "bg-superficie-2" : "bg-superficie"
              }`}
            >
              <span
                className={
                  index === rows.length - 1
                    ? "text-sm font-semibold text-texto"
                    : "text-sm text-tenue"
                }
              >
                {label}
              </span>
              <b
                className={`cifra ${index === rows.length - 1 ? "text-lg font-bold" : "font-semibold"} text-texto`}
              >
                <Money amount={figure as number} />
              </b>
            </div>
          ))}
        </div>

        {existingWithholding ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-tenue">
            <span>La retención IR ya está aplicada a esta factura.</span>
            <IrWithholdingPrintButton
              storeUuid={storeUuid}
              withholdingUuid={existingWithholding.uuid}
              number={existingWithholding.number}
            />
          </div>
        ) : (
          <IrWithholdingField form={withholding} idPrefix="pay-withholding" />
        )}

        {invoice.dueDate ? (
          <p className="text-[13px] text-tenue">
            {invoice.daysOverdue !== null && invoice.daysOverdue > 0 ? (
              <span className="font-medium text-error-texto">
                Venció el {formatDate(invoice.dueDate)}, hace{" "}
                {invoice.daysOverdue}{" "}
                {invoice.daysOverdue === 1 ? "día" : "días"}.
              </span>
            ) : (
              <>Vence el {formatDate(invoice.dueDate)}.</>
            )}
          </p>
        ) : null}

        <div>
          <label htmlFor="pay-amount" className={LABEL}>
            Cuánto se paga
          </label>
          <input
            id="pay-amount"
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
              Quedarían debiéndose C$ {left.toFixed(2)}.
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-exito-texto">
              Con esto la factura queda pagada.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="pay-method" className={LABEL}>
            Con qué se paga
          </label>
          <select
            id="pay-method"
            value={methodUuid}
            onChange={(e) => setMethodUuid(e.target.value)}
            className={FIELD}
          >
            <option value="">Sin especificar</option>
            {methods.map((method) => (
              <option key={method.uuid} value={method.uuid}>
                {method.name}
              </option>
            ))}
          </select>
        </div>

        {isCash ? (
          <p className="rounded-campo bg-aviso-suave px-3.5 py-2.5 text-[13px] font-medium text-aviso-texto">
            El dinero sale de la caja abierta y queda como retiro en el arqueo.
            Hace falta tener la caja abierta.
          </p>
        ) : null}

        <div>
          <label htmlFor="pay-reference" className={LABEL}>
            Referencia (opcional)
          </label>
          <input
            id="pay-reference"
            type="text"
            autoComplete="off"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Número de transferencia, cheque…"
            className={FIELD}
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error-suave px-3.5 py-3 text-sm font-medium text-error-texto"
          >
            <TriangleAlert
              size={17}
              aria-hidden="true"
              className="mt-px shrink-0"
            />
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default PayDialog;
