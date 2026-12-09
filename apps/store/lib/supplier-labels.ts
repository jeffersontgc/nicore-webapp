import type {
  SupplierStatus,
  SupplierTransactionType,
  SupplierType,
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
 * El estado de un proveedor.
 *
 * "Bloqueado" y no "inactivo": son cosas distintas y la tienda las usa
 * distinto. Inactivo es "ya no le compramos"; bloqueado es "no le compren".
 */
export const SUPPLIER_STATUS: Record<
  SupplierStatus,
  { label: string; tone: ChipTone }
> = {
  ACTIVE: { label: "Activo", tone: "exito" },
  INACTIVE: { label: "Inactivo", tone: "neutro" },
  BLOCKED: { label: "Bloqueado", tone: "error" },
};

export const SUPPLIER_TYPE: Record<SupplierType, string> = {
  BUSINESS: "Negocio",
  PERSON: "Persona",
};

/**
 * Los movimientos del estado de cuenta.
 *
 * La devolución tiene su propia palabra y no se llama "abono": no se le pagó
 * nada, se le devolvió mercadería, y quien revisa el estado de cuenta con el
 * proveedor delante necesita poder decir cuál fue cuál.
 */
export const TRANSACTION_TYPE: Record<
  SupplierTransactionType,
  { label: string; tone: ChipTone }
> = {
  PURCHASE: { label: "Factura", tone: "aviso" },
  PAYMENT: { label: "Pago", tone: "exito" },
  RETURN: { label: "Devolución", tone: "info" },
  REVERSAL: { label: "Anulación", tone: "neutro" },
  ADJUSTMENT: { label: "Ajuste", tone: "neutro" },
  WITHHOLDING: { label: "Retención IR", tone: "info" },
  WITHHOLDING_VOID: { label: "Retención IR anulada", tone: "neutro" },
};

/**
 * Cómo se lee el atraso de un proveedor.
 *
 * El atraso se dice en días y no en fecha porque es lo que decide a quién se le
 * paga hoy. Y se dice en rojo desde el primer día: es cuando empieza a llamar.
 */
export const debtState = (
  balance: number,
  overdue: number,
  worstDaysOverdue: number | null,
): { label: string; tone: ChipTone } => {
  if (balance <= 0) return { label: "Al día", tone: "exito" };
  if (overdue <= 0) return { label: "Al corriente", tone: "neutro" };
  if (worstDaysOverdue === null) return { label: "Vencido", tone: "error" };
  return {
    label: `${worstDaysOverdue} ${worstDaysOverdue === 1 ? "día" : "días"} de atraso`,
    tone: "error",
  };
};

/**
 * Si la tienda cumple el plazo que le dieron.
 *
 * Es la comparación que el proveedor hace de su lado antes de subir o bajar el
 * crédito, así que conviene que la tienda la vea antes que él.
 */
export const paymentHabit = (
  averageDaysToPay: number | null,
  paymentTermsDays: number,
): { label: string; tone: ChipTone } | null => {
  if (averageDaysToPay === null) return null;
  const days = Math.round(averageDaysToPay);
  const suffix = `${days} ${days === 1 ? "día" : "días"} en promedio`;
  if (paymentTermsDays <= 0) return { label: suffix, tone: "neutro" };
  if (averageDaysToPay <= paymentTermsDays) {
    return { label: `Dentro del plazo · ${suffix}`, tone: "exito" };
  }
  return { label: `Fuera de plazo · ${suffix}`, tone: "aviso" };
};

/**
 * Cuánto subió o bajó el costo respecto de la vez anterior.
 *
 * Devuelve `null` cuando no hay con qué comparar: un "0 %" inventado se lee
 * como "no subió", que es una afirmación distinta de "no sé".
 */
export const costChange = (
  current: number | null,
  previous: number | null,
): { label: string; tone: ChipTone } | null => {
  if (!current || !previous || previous === 0) return null;
  const change = ((current - previous) / previous) * 100;
  if (Math.abs(change) < 0.5) return { label: "Igual", tone: "neutro" };
  const sign = change > 0 ? "+" : "−";
  return {
    label: `${sign}${Math.abs(change).toFixed(1)} %`,
    tone: change > 0 ? "error" : "exito",
  };
};

/** Cantidades con hasta tres decimales. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });

/** "hace 3 días", "hace 2 meses". Para la última compra. */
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
