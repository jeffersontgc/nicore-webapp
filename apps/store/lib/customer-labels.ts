import type {
  CreditTransactionType,
  CustomerStatus,
  CustomerType,
} from "@nicore/data";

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
 * El estado de un cliente.
 *
 * "Bloqueado" y "inactivo" no son lo mismo y la tienda los usa distinto:
 * inactivo es "ya no viene"; bloqueado es "no le vendan".
 */
export const CUSTOMER_STATUS: Record<
  CustomerStatus,
  { label: string; tone: ChipTone }
> = {
  ACTIVE: { label: "Activo", tone: "exito" },
  INACTIVE: { label: "Inactivo", tone: "neutro" },
  BLOCKED: { label: "Bloqueado", tone: "error" },
};

export const CUSTOMER_TYPE: Record<CustomerType, string> = {
  PERSON: "Persona",
  BUSINESS: "Negocio",
};

/**
 * Los movimientos del fiado, dichos como en el mostrador.
 *
 * "Fiado" y no "cargo": es la palabra que usa quien lleva el cuaderno, y el
 * estado de cuenta se revisa con el cliente delante.
 */
export const CREDIT_MOVEMENT: Record<
  CreditTransactionType,
  { label: string; tone: ChipTone }
> = {
  CHARGE: { label: "Fiado", tone: "aviso" },
  PAYMENT: { label: "Abono", tone: "exito" },
  ADJUSTMENT: { label: "Ajuste", tone: "info" },
  REFUND: { label: "Devolución", tone: "info" },
  REVERSAL: { label: "Anulación", tone: "neutro" },
};

/**
 * Cómo está la deuda de un cliente.
 *
 * El atraso se dice en días y no en fecha porque es lo que decide a quién se le
 * cobra hoy; "hace 40 días" se entiende de un vistazo y "7 jul" hay que
 * restarlo mentalmente.
 */
export const debtState = (
  balance: number,
  overdue: number,
  oldestDebtDays: number | null,
): { label: string; tone: ChipTone } => {
  if (balance <= 0) return { label: "Al día", tone: "exito" };
  if (overdue > 0) {
    return { label: "Vencido", tone: "error" };
  }
  if (oldestDebtDays !== null && oldestDebtDays > 30) {
    return {
      label: `Debe hace ${oldestDebtDays} días`,
      tone: "aviso",
    };
  }
  return { label: "Debe", tone: "neutro" };
};

/**
 * Cuánto crédito le queda.
 *
 * El disponible en negativo se dice explícitamente: es el caso en que la
 * próxima venta a crédito necesita la autorización del dueño, y enseñarlo como
 * "0" escondería justo eso.
 */
export const availableState = (
  available: number,
  creditEnabled: boolean,
): { label: string; tone: ChipTone } => {
  if (!creditEnabled) return { label: "No se le fía", tone: "neutro" };
  if (available < 0) {
    return { label: "Pasado del límite", tone: "error" };
  }
  if (available === 0) return { label: "Sin margen", tone: "aviso" };
  return { label: "Con margen", tone: "exito" };
};

/**
 * Si el cliente paga cuando dice.
 *
 * Es lo único que distingue al que debe mucho y paga puntual del que debe poco
 * y no aparece, y es la información con la que se decide subirle el límite.
 */
export const paymentHabit = (
  averageDaysToPay: number | null,
): { label: string; tone: ChipTone } | null => {
  if (averageDaysToPay === null) return null;
  const days = Math.round(averageDaysToPay);
  const suffix = `${days} ${days === 1 ? "día" : "días"} en promedio`;
  if (days <= 7) return { label: `Paga rápido · ${suffix}`, tone: "exito" };
  if (days <= 30) return { label: `Paga normal · ${suffix}`, tone: "neutro" };
  return { label: `Se tarda · ${suffix}`, tone: "aviso" };
};

/** Cómo se lee el vencimiento de un fiado. */
export const dueState = (
  daysOverdue: number | null,
): { label: string; tone: ChipTone } | null => {
  if (daysOverdue === null) return null;
  if (daysOverdue > 0) {
    return {
      label: `${daysOverdue} ${daysOverdue === 1 ? "día" : "días"} de atraso`,
      tone: "error",
    };
  }
  if (daysOverdue === 0) return { label: "Vence hoy", tone: "aviso" };
  const left = Math.abs(daysOverdue);
  return {
    label: `En ${left} ${left === 1 ? "día" : "días"}`,
    tone: left <= 3 ? "aviso" : "neutro",
  };
};

/** El color de cada tramo de antigüedad. Lo viejo se ve viejo. */
export const AGING_TONE: Record<string, ChipTone> = {
  "Hasta 7 días": "exito",
  "8 a 30 días": "neutro",
  "31 a 60 días": "aviso",
  "61 a 90 días": "aviso",
  "Más de 90 días": "error",
};

/** "hace 3 días", "hace 2 meses". */
export const timeAgo = (iso: string | null): string => {
  if (!iso) return "nunca";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 30) return `hace ${days} días`;
  const months = Math.round(days / 30);
  if (months < 12) return `hace ${months} ${months === 1 ? "mes" : "meses"}`;
  const years = Math.round(months / 12);
  return `hace ${years} ${years === 1 ? "año" : "años"}`;
};

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/** La fecha de hoy en `YYYY-MM-DD`, para los campos de fecha. */
export const today = (): string => new Date().toISOString().slice(0, 10);

/**
 * Estados de una venta que merecen marca en la lista de compras.
 * Los cobrados con normalidad (PAID, CREDIT…) no llevan chip: se leen por sus montos.
 */
const SALE_STATUS_CHIP: Record<string, { label: string; tone: ChipTone }> = {
  CANCELLED: { label: "Anulada", tone: "error" },
  REFUNDED: { label: "Devuelta", tone: "aviso" },
  PARTIALLY_REFUNDED: { label: "Devolución parcial", tone: "aviso" },
  DRAFT: { label: "Pausada", tone: "neutro" },
};

export const getSaleStatusChip = (
  status: string,
): { label: string; tone: ChipTone } | null => SALE_STATUS_CHIP[status] ?? null;
