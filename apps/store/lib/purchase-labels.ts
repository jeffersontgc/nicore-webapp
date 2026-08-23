import type { PurchaseInvoiceStatus, PurchaseOrderStatus } from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

/*
 * Las fechas salen de `lib/fechas.ts`, que distingue un **día** de un
 * **instante**.
 *
 * Estaban definidas acá con `new Date(iso)` formateado en la zona del
 * navegador, y eso corre un día hacia atrás cualquier fecha de calendario: la
 * API las manda como medianoche UTC y en Nicaragua (UTC−6) el 9 se leía como
 * el 8. Se reexportan para no tocar los sitios que ya las importan de este
 * archivo.
 */
import { formatDate, formatDateTime } from "@/lib/fechas";

export { formatDate, formatDateTime };

/**
 * El estado de un pedido, dicho como lo diría el dueño.
 *
 * "Sin enviar" y no "borrador": lo que importa no es que el registro esté
 * incompleto sino que el proveedor todavía no sabe nada.
 */
export const ORDER_STATUS: Record<
  PurchaseOrderStatus,
  { label: string; tone: ChipTone }
> = {
  DRAFT: { label: "Sin enviar", tone: "neutro" },
  SENT: { label: "Enviado", tone: "info" },
  CONFIRMED: { label: "Confirmado", tone: "info" },
  PARTIALLY_RECEIVED: { label: "Llegó a medias", tone: "aviso" },
  RECEIVED: { label: "Completo", tone: "exito" },
  CLOSED: { label: "Cerrado", tone: "neutro" },
  CANCELLED: { label: "Cancelado", tone: "error" },
};

/** El estado de una factura de compra. */
export const INVOICE_STATUS: Record<
  PurchaseInvoiceStatus,
  { label: string; tone: ChipTone }
> = {
  DRAFT: { label: "Borrador", tone: "neutro" },
  RECEIVED: { label: "Recibida", tone: "info" },
  POSTED: { label: "Registrada", tone: "info" },
  PARTIALLY_PAID: { label: "Abonada", tone: "aviso" },
  PAID: { label: "Pagada", tone: "exito" },
  CREDIT: { label: "Por pagar", tone: "aviso" },
  CANCELLED: { label: "Anulada", tone: "error" },
};

/**
 * Cómo se lee el vencimiento de una factura.
 *
 * El número de días importa más que la fecha: "vence en 3 días" se entiende de
 * un vistazo y "12 ago" hay que restarlo mentalmente. Y el atraso se dice en
 * rojo desde el primer día, porque es cuando el proveedor empieza a llamar.
 */
export const dueState = (
  daysOverdue: number | null,
  pending: number,
): { label: string; tone: ChipTone } | null => {
  if (pending <= 0) return null;
  if (daysOverdue === null) return { label: "Sin vencimiento", tone: "neutro" };
  if (daysOverdue > 0) {
    return {
      label: `${daysOverdue} ${daysOverdue === 1 ? "día" : "días"} de atraso`,
      tone: "error",
    };
  }
  const left = Math.abs(daysOverdue);
  if (left === 0) return { label: "Vence hoy", tone: "aviso" };
  return {
    label: `En ${left} ${left === 1 ? "día" : "días"}`,
    tone: left <= 3 ? "aviso" : "neutro",
  };
};

/** Los estados que se pueden elegir en el filtro de pedidos. */
export const ORDER_FILTERS: PurchaseOrderStatus[] = [
  "DRAFT",
  "SENT",
  "CONFIRMED",
  "PARTIALLY_RECEIVED",
  "RECEIVED",
  "CLOSED",
  "CANCELLED",
];

/** Cantidades con hasta tres decimales. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/** La fecha de hoy en `YYYY-MM-DD`, para los campos de fecha. */
export const today = (): string => new Date().toISOString().slice(0, 10);
