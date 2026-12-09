"use client";

import React from "react";
import type { ExpenseAction, ExpenseDetail } from "@nicore/data";
import { Banknote, FileWarning, Layers, Wallet } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import {
  VAT_CREDIT_STATUS_LABEL,
  VAT_CREDIT_STATUS_TONE,
} from "@/lib/fiscal-labels";
import {
  ACTION_LABEL,
  dueState,
  EXPENSE_STATUS,
  formatDate,
  formatDateTime,
  formatQuantity,
} from "@/lib/expense-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  detail: ExpenseDetail | null;
  onClose: () => void;
  onAction: (action: ExpenseAction) => void;
  isBusy: boolean;
  error: string | null;
}

/**
 * La ficha de un gasto.
 *
 * Contesta en este orden: **cuánto y en qué**, **qué falta hacer**, **el
 * detalle línea por línea** y **cómo se ha pagado**.
 *
 * **Los botones salen del servidor.** `allowedActions` viene con la ficha, así
 * que la pantalla nunca ofrece "cancelar" en un gasto que ya tiene plata
 * entregada — ni "pagar" en uno que sigue en borrador.
 *
 * **Cada pago dice si salió de la gaveta.** Es la marca que permite cruzar el
 * gasto con el arqueo del turno: sin ella, un faltante de caja no se puede
 * explicar mirando los gastos.
 */
const ExpenseDetailDialog = ({
  detail,
  onClose,
  onAction,
  isBusy,
  error,
}: Props) => {
  if (!detail) {
    return (
      <Modal title="Gasto" onClose={onClose}>
        <div className="space-y-3" role="status" aria-live="polite">
          <div className="h-16 animate-pulse rounded-tarjeta bg-superficie-2" />
          <div className="h-32 animate-pulse rounded-tarjeta bg-superficie-2" />
          <span className="sr-only">Cargando el gasto…</span>
        </div>
      </Modal>
    );
  }

  const { expense, lines, payments, allowedActions } = detail;
  const due = dueState(expense.daysOverdue, expense.outstanding);
  const chip = EXPENSE_STATUS[expense.status];

  return (
    <Modal
      title={expense.expenseNumber}
      subtitle={`${formatDate(expense.expenseDate)}${
        expense.branchName ? ` · ${expense.branchName}` : " · toda la tienda"
      }`}
      badge={<StatusChip tone={chip.tone} label={chip.label} />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Cerrar
          </Button>
          {allowedActions.map((action) => (
            <Button
              key={action}
              variant={
                action === "PAY"
                  ? "primary"
                  : action === "CANCEL"
                    ? "ghost"
                    : "secondary"
              }
              onClick={() => onAction(action)}
              disabled={isBusy}
            >
              {action === "PAY" ? (
                <Wallet size={16} aria-hidden="true" />
              ) : null}
              {ACTION_LABEL[action]}
            </Button>
          ))}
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

        {/* ─── Cuánto y en qué ─────────────────────────────────────────── */}

        <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
          {[
            ["Subtotal", expense.subtotal, false],
            ["Impuesto", expense.taxTotal, false],
            ["Total", expense.total, true],
            ["Ya pagado", expense.paidTotal, false],
            ...(expense.irWithholding
              ? [[`Retenido ${expense.irWithholding.number}`, expense.withheldAmount, false]]
              : []),
            ["Falta pagar", expense.outstanding, true],
          ].map(([label, figure, strong]) => (
            <div
              key={label as string}
              className={`flex items-baseline justify-between gap-3 px-3.5 py-2 ${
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
                className={`cifra ${strong ? "font-bold" : "font-semibold"} text-texto`}
              >
                <Money amount={figure as number} />
              </b>
            </div>
          ))}
        </div>

        <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-3">
          <div className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              A quién
            </dt>
            <TruncatedText className="mt-0.5 text-[15px] font-semibold text-texto">
              {expense.supplierName ?? expense.employeeName ?? "Sin registrar"}
            </TruncatedText>
            {expense.employeeName ? (
              // Un gasto a nombre de un empleado es plata que puso de su
              // bolsillo: hay que devolvérsela, no pagarle a un proveedor.
              <dd className="text-xs text-aviso-texto">reembolso al empleado</dd>
            ) : null}
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              Vencimiento
            </dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-texto">
              {expense.dueDate ? formatDate(expense.dueDate) : "Sin fecha"}
            </dd>
            {due ? (
              <dd>
                <StatusChip tone={due.tone} label={due.label} />
              </dd>
            ) : null}
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              Comprobante
            </dt>
            <dd className="cifra mt-0.5 truncate text-[15px] font-semibold text-texto">
              {expense.vendorReference ?? "—"}
            </dd>
            {expense.withoutReceipt ? (
              <dd className="flex items-center gap-1 text-xs font-medium text-aviso-texto">
                <FileWarning size={12} aria-hidden="true" />
                sin respaldo
              </dd>
            ) : null}
          </div>
        </dl>

        {expense.description ? (
          <p className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-sm text-tenue">
            {expense.description}
          </p>
        ) : null}

        {/* ─── El detalle ──────────────────────────────────────────────── */}

        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            <Layers size={13} aria-hidden="true" />
            En qué se gastó
          </p>
          <ul className="divide-y divide-borde overflow-hidden rounded-campo border border-borde">
            {lines.map((line, index) => (
              <li
                key={`${line.categoryUuid}-${index}`}
                className="flex items-start justify-between gap-3 bg-superficie px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <TruncatedText className="text-sm font-medium text-texto">
                    {line.categoryName}
                  </TruncatedText>
                  <TruncatedText className="text-xs text-tenue">
                    {line.description ?? ""}
                    {line.quantity !== 1
                      ? `${line.description ? " · " : ""}${formatQuantity(line.quantity)} × ${line.unitAmount.toFixed(2)}`
                      : ""}
                    {line.taxAmount > 0
                      ? ` · impuesto ${line.taxAmount.toFixed(2)}`
                      : ""}
                  </TruncatedText>
                </div>
                <b className="cifra shrink-0 font-semibold text-texto">
                  <Money amount={line.total} />
                </b>
              </li>
            ))}
          </ul>
        </div>

        {/* ─── El documento ────────────────────────────────────────────── */}

        {expense.taxTotal > 0 ||
        expense.vendorTaxId ||
        expense.vendorName ? (
          <div className="grid gap-1.5 rounded-campo border border-borde bg-superficie-2 px-3.5 py-3 text-[13px] text-tenue">
            <p>
              {expense.vendorName ?? "Emisor sin nombre"}
              {expense.vendorTaxId ? ` · RUC ${expense.vendorTaxId}` : ""}
            </p>
            <p>Fecha del documento: {formatDate(expense.vendorDocumentDate)}</p>
            {expense.taxTotal > 0 ? (
              <div>
                <StatusChip
                  tone={VAT_CREDIT_STATUS_TONE[expense.vatCreditStatus]}
                  label={VAT_CREDIT_STATUS_LABEL[expense.vatCreditStatus]}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* ─── Cómo se ha pagado ───────────────────────────────────────── */}

        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            <Banknote size={13} aria-hidden="true" />
            Cómo se ha pagado
          </p>
          {payments.length === 0 ? (
            <p className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
              Todavía no se ha pagado nada.
            </p>
          ) : (
            <ul className="divide-y divide-borde overflow-hidden rounded-campo border border-borde">
              {payments.map((payment) => (
                <li
                  key={payment.uuid}
                  className="flex items-start justify-between gap-3 bg-superficie px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-texto">
                      {payment.methodName ?? "Efectivo"}
                      {payment.fromCashRegister ? (
                        <StatusChip tone="aviso" label="De la gaveta" />
                      ) : null}
                    </p>
                    <p className="cifra truncate text-xs text-tenue">
                      {payment.paidAt ? formatDateTime(payment.paidAt) : "—"}
                      {payment.reference ? ` · ${payment.reference}` : ""}
                      {payment.createdByName
                        ? ` · ${payment.createdByName}`
                        : ""}
                    </p>
                  </div>
                  <b className="cifra shrink-0 font-semibold text-texto">
                    <Money amount={payment.amount} />
                  </b>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="text-xs text-tenue">
          Apuntado por {expense.createdByName ?? "alguien"} el{" "}
          {formatDateTime(expense.createdAt)}
          {expense.approvedByName
            ? ` · aprobado por ${expense.approvedByName}`
            : ""}
          {expense.approvedAt ? ` el ${formatDateTime(expense.approvedAt)}` : ""}
        </p>
      </div>
    </Modal>
  );
};

export default ExpenseDetailDialog;
