import type { MovementType, TransferStatus } from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

/**
 * Los tipos de movimiento, dichos como los diría el dueño.
 *
 * `MANUAL` y los de reserva no se traducen a jerga interna: quien lee el libro
 * quiere saber qué pasó con la mercadería, no qué constante se guardó.
 */
export const MOVEMENT: Record<
  MovementType,
  { label: string; tone: ChipTone }
> = {
  PURCHASE_IN: { label: "Compra", tone: "exito" },
  SALE_OUT: { label: "Venta", tone: "info" },
  RETURN_IN: { label: "Devolución de cliente", tone: "exito" },
  PURCHASE_RETURN_OUT: { label: "Devolución a proveedor", tone: "aviso" },
  TRANSFER_IN: { label: "Entró por traslado", tone: "exito" },
  TRANSFER_OUT: { label: "Salió por traslado", tone: "aviso" },
  ADJUSTMENT_IN: { label: "Ajuste a favor", tone: "exito" },
  ADJUSTMENT_OUT: { label: "Ajuste en contra", tone: "error" },
  DAMAGE_OUT: { label: "Daño", tone: "error" },
  EXPIRATION_OUT: { label: "Vencimiento", tone: "error" },
  RESERVATION: { label: "Reserva", tone: "neutro" },
  RESERVATION_RELEASE: { label: "Reserva liberada", tone: "neutro" },
  STOCK_COUNT: { label: "Conteo", tone: "neutro" },
  MANUAL: { label: "Manual", tone: "neutro" },
};

/** Los que se pueden elegir en el filtro. El resto casi no aparecen. */
export const FILTERABLE_MOVEMENTS: MovementType[] = [
  "SALE_OUT",
  "PURCHASE_IN",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "TRANSFER_IN",
  "TRANSFER_OUT",
  "RETURN_IN",
];

/**
 * El estado de un traslado.
 *
 * `IN_TRANSIT` se dice "en camino" y no "en tránsito": es lo que se contesta
 * cuando alguien pregunta dónde está la mercadería.
 */
export const TRANSFER_STATUS: Record<
  TransferStatus,
  { label: string; tone: ChipTone }
> = {
  DRAFT: { label: "Sin enviar", tone: "neutro" },
  REQUESTED: { label: "Solicitado", tone: "info" },
  APPROVED: { label: "Aprobado", tone: "info" },
  IN_TRANSIT: { label: "En camino", tone: "aviso" },
  RECEIVED: { label: "Recibido", tone: "exito" },
  CANCELLED: { label: "Cancelado", tone: "error" },
};

/**
 * Cómo se lee una existencia contra su mínimo.
 *
 * El mínimo manda cuando está fijado; si no, se usa cinco, que es el umbral con
 * el que la rejilla del punto de venta avisa. Un mínimo por producto es mejor
 * que un número global, pero exigirlo antes de que la señal sirva la dejaría
 * apagada hasta configurar quinientas variantes.
 */
export const stockState = (
  quantity: number,
  minimumStock: number,
): { label: string; tone: ChipTone } => {
  if (quantity <= 0) return { label: "Agotado", tone: "error" };
  const threshold = minimumStock > 0 ? minimumStock : 5;
  return quantity <= threshold
    ? { label: "Por acabarse", tone: "aviso" }
    : { label: "En existencia", tone: "neutro" };
};

/** `12 ago, 14:05`. */
export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/** `12 ago 2026`. */
export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

/** Cantidades con hasta tres decimales: se maneja 1,5 lb de arroz. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });

/** Cantidad con su signo delante, para el libro. */
export const signedQuantity = (value: number): string =>
  `${value > 0 ? "+ " : value < 0 ? "− " : ""}${formatQuantity(Math.abs(value))}`;

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;
