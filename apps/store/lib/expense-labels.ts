import type { ExpenseStatus } from "@nicore/data";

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
 * Los estados de un gasto, dichos como en la tienda.
 *
 * "Sin aprobar" y no "borrador": lo primero dice qué falta hacer, lo segundo
 * describe el registro. La diferencia importa porque esa es la única cola de
 * trabajo que tiene esta pantalla.
 */
export const EXPENSE_STATUS: Record<
  ExpenseStatus,
  { label: string; tone: ChipTone }
> = {
  DRAFT: { label: "Sin aprobar", tone: "aviso" },
  APPROVED: { label: "Por pagar", tone: "info" },
  POSTED: { label: "Contabilizado", tone: "info" },
  PARTIALLY_PAID: { label: "Abonado", tone: "aviso" },
  PAID: { label: "Pagado", tone: "exito" },
  CANCELLED: { label: "Cancelado", tone: "neutro" },
};

/** Los grupos con los que se filtra la lista de un toque. */
export const STATUS_GROUPS: Array<{
  id: string;
  label: string;
  statuses: ExpenseStatus[];
}> = [
  {
    id: "todo",
    label: "Todos",
    statuses: [],
  },
  {
    id: "aprobar",
    label: "Sin aprobar",
    statuses: ["DRAFT"],
  },
  {
    id: "pagar",
    label: "Por pagar",
    statuses: ["APPROVED", "POSTED", "PARTIALLY_PAID"],
  },
  {
    id: "pagados",
    label: "Pagados",
    statuses: ["PAID"],
  },
  {
    id: "cancelados",
    label: "Cancelados",
    statuses: ["CANCELLED"],
  },
];

/** Cómo se dice cada acción en el botón que la da. */
export const ACTION_LABEL: Record<string, string> = {
  EDIT: "Corregir",
  APPROVE: "Aprobar",
  PAY: "Pagar",
  CANCEL: "Cancelar",
};

/**
 * Cómo se lee el vencimiento de un gasto.
 *
 * El atraso se dice en días y no en fecha porque es lo que decide a quién se le
 * paga hoy; "12 ago" hay que restarlo mentalmente.
 */
export const dueState = (
  daysOverdue: number | null,
  outstanding: number,
): { label: string; tone: ChipTone } | null => {
  if (outstanding <= 0) return null;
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

/**
 * Cuánto cambió el gasto respecto del periodo anterior.
 *
 * En un gasto, subir es malo: el color va al revés que en las ventas, y eso es
 * exactamente la clase de detalle que se pinta mal si no se decide aquí.
 */
export const changeState = (
  change: number | null,
): { label: string; tone: ChipTone } | null => {
  if (change === null) return null;
  if (Math.abs(change) < 0.5)
    return { label: "Igual que antes", tone: "neutro" };
  const sign = change > 0 ? "+" : "−";
  return {
    label: `${sign}${Math.abs(change).toFixed(1)} % vs. antes`,
    tone: change > 0 ? "error" : "exito",
  };
};

/** El color de cada tramo del reparto, por su peso. */
export const shareTone = (share: number): ChipTone => {
  if (share >= 40) return "error";
  if (share >= 20) return "aviso";
  return "neutro";
};

/** `agosto 2026` a partir de `2026-08`. */
export const formatMonth = (label: string): string => {
  const [year, month] = label.split("-");
  if (!year || !month) return label;
  return new Intl.DateTimeFormat("es-NI", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
};

/** Cantidades con hasta tres decimales. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/** Hoy en `YYYY-MM-DD`. */
export const today = (): string => new Date().toISOString().slice(0, 10);

/** El primer día del mes en curso, para el rango por omisión del resumen. */
export const monthStart = (): string => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
};
