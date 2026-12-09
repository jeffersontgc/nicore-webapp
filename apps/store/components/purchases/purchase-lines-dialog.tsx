"use client";

import type { PurchaseLine, PurchasePaymentRow } from "@nicore/data";
import { Banknote } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Table, { type Column } from "@/components/ui/table";
import {
  formatDate,
  formatDateTime,
  formatQuantity,
} from "@/lib/purchase-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  title: string;
  subtitle?: string;
  /** `order` compara pedido contra recibido; el resto solo listan. */
  kind: "order" | "receipt" | "invoice" | "return";
  lines: PurchaseLine[] | null;
  /** Solo en la factura: los pagos aplicados. */
  payments?: PurchasePaymentRow[] | null;
  onClose: () => void;
  footer?: React.ReactNode;
}

/**
 * Las líneas de cualquier documento de compra.
 *
 * Un solo componente para los cuatro porque la tabla es la misma pregunta con
 * otros encabezados: qué producto, cuánto y a cómo. Lo que cambia de verdad es
 * el pedido, que además compara con lo que ya llegó, y la factura, que lleva
 * debajo los pagos aplicados.
 */
const PurchaseLinesDialog = ({
  title,
  subtitle,
  kind,
  lines,
  payments,
  onClose,
  footer,
}: Props) => {
  const isOrder = kind === "order";
  const isReceipt = kind === "receipt";

  const columns: Column<PurchaseLine>[] = [
    {
      key: "producto",
      header: "Producto",
      render: (line) => (
        <div className="min-w-0">
          <TruncatedText className="text-texto">{line.productName}</TruncatedText>
          <p className="cifra truncate text-xs text-tenue">
            {line.sku ?? "—"}
            {/* El lote y el vencimiento solo existen en la recepción, y ahí
                son la razón de mirar la línea. */}
            {line.batchNumber ? ` · lote ${line.batchNumber}` : ""}
            {line.expirationDate
              ? ` · vence ${formatDate(line.expirationDate)}`
              : ""}
          </p>
        </div>
      ),
    },
    {
      key: "cantidad",
      header: isOrder ? "Pedido" : isReceipt ? "Recibido" : "Cantidad",
      align: "right",
      render: (line) => (
        <span className="cifra whitespace-nowrap text-texto">
          {formatQuantity(line.quantity)}{" "}
          <span className="text-xs text-tenue">{line.unit}</span>
        </span>
      ),
    },
    ...(isOrder
      ? [
          {
            key: "recibido",
            header: "Llegó",
            align: "right" as const,
            render: (line: PurchaseLine) => {
              const pending = line.quantity - line.receivedQuantity;
              return (
                <div className="flex flex-col items-end">
                  <b className="cifra font-semibold text-texto">
                    {formatQuantity(line.receivedQuantity)}
                  </b>
                  {pending > 0 ? (
                    <span className="cifra text-[11px] text-aviso-texto">
                      faltan {formatQuantity(pending)}
                    </span>
                  ) : (
                    <span className="text-[11px] text-exito-texto">completo</span>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: "costo",
      header: "Costo",
      align: "right",
      render: (line) => (
        <span className="cifra whitespace-nowrap text-tenue">
          <Money amount={line.unitCost} />
        </span>
      ),
    },
    ...(kind === "invoice"
      ? [
          {
            key: "impuesto",
            header: "Impuesto",
            align: "right" as const,
            hideBelow: "md" as const,
            render: (line: PurchaseLine) =>
              line.taxAmount > 0 ? (
                <span className="cifra whitespace-nowrap text-tenue">
                  <Money amount={line.taxAmount} />
                </span>
              ) : (
                <span className="text-tenue">—</span>
              ),
          },
        ]
      : []),
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (line) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={line.total} />
        </b>
      ),
    },
  ];

  const total = (lines ?? []).reduce((sum, line) => sum + line.total, 0);

  return (
    <Modal
      title={title}
      subtitle={subtitle}
      size="lg"
      onClose={onClose}
      footer={
        footer ?? (
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        )
      }
    >
      {lines === null ? (
        <div className="space-y-2" role="status" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-11 animate-pulse rounded-campo bg-superficie-2"
            />
          ))}
          <span className="sr-only">Cargando las líneas…</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-campo border border-borde">
            <Table
              columns={columns}
              rows={lines}
              rowKey={(line) => line.variantUuid}
              caption="Líneas del documento con su cantidad, costo y total"
              minWidth="42rem"
            />
          </div>

          <div className="flex items-baseline justify-between rounded-campo bg-superficie-2 px-3.5 py-3">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              Total
            </span>
            <b className="cifra text-xl font-bold tracking-tight text-texto">
              <Money amount={total} />
            </b>
          </div>

          {payments !== undefined ? (
            <div>
              <span className="mb-2 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
                Pagos aplicados
              </span>
              {payments === null ? (
                <div className="h-11 animate-pulse rounded-campo bg-superficie-2" />
              ) : payments.length === 0 ? (
                <p className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13px] text-tenue">
                  Todavía no se le ha pagado nada de esta factura.
                </p>
              ) : (
                <ul className="grid gap-2">
                  {payments.map((payment) => (
                    <li
                      key={payment.uuid}
                      className="flex items-center justify-between gap-3 rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <TruncatedText className="text-[14px] text-texto">
                          {payment.methodName ?? "Sin forma de pago"}
                          {payment.fromCashDrawer ? (
                            <span className="ml-2 inline-flex items-center gap-1 text-xs text-aviso-texto">
                              <Banknote size={13} aria-hidden="true" />
                              salió de la gaveta
                            </span>
                          ) : null}
                        </TruncatedText>
                        <TruncatedText className="text-xs text-tenue">
                          {payment.paidAt
                            ? formatDateTime(payment.paidAt)
                            : "—"}
                          {payment.userName ? ` · ${payment.userName}` : ""}
                          {payment.reference ? ` · ${payment.reference}` : ""}
                        </TruncatedText>
                      </div>
                      <b className="cifra shrink-0 font-semibold text-texto">
                        <Money amount={payment.amount} />
                      </b>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
};

export default PurchaseLinesDialog;
