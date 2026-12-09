import type { FiscalRegime } from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";
import type {
  PlatformPaymentMethod,
  SubscriptionStatus,
} from "@/types/dashboard";
import type { ChargeStatus } from "@/types/billing";
import type { StoreStatus } from "@/types/stores";

/**
 * Cómo se nombra y se colorea cada estado.
 *
 * Vive fuera de los componentes porque lo usan el listado y el detalle, y dos
 * tablas que llamen "En mora" y "Vencida" a lo mismo hacen dudar de si son
 * estados distintos.
 */

/** Estado comercial: es el que decide si se cobra o se suspende. */
export const SUBSCRIPTION_LABEL: Record<
  SubscriptionStatus,
  { label: string; tone: ChipTone }
> = {
  TRIAL: { label: "En prueba", tone: "info" },
  ACTIVE: { label: "Al día", tone: "exito" },
  // Vencido pero **operando**: la tienda sigue trabajando y aparece en la lista
  // de mora. No es lo mismo que suspendida (docs/plans-and-billing.md).
  OVERDUE: { label: "En mora", tone: "aviso" },
  SUSPENDED: { label: "Suspendida", tone: "error" },
  CANCELLED: { label: "Cancelada", tone: "neutro" },
};

export const FISCAL_REGIME_LABEL: Record<FiscalRegime, string> = {
  GENERAL: "Régimen general",
  CUOTA_FIJA: "Cuota fija",
};

export const FISCAL_REGIME_UNDECLARED = "Sin declarar";

/** Estado operativo de la tienda, que es otra cosa que el de su suscripción. */
export const STORE_STATUS_LABEL: Record<
  StoreStatus,
  { label: string; tone: ChipTone }
> = {
  ACTIVE: { label: "Activa", tone: "exito" },
  INACTIVE: { label: "Inactiva", tone: "neutro" },
  SUSPENDED: { label: "Suspendida", tone: "error" },
};

/** Sin suscripción todavía: no es un error, es una tienda recién dada de alta. */
export const SIN_SUSCRIPCION = { label: "Sin plan", tone: "neutro" as ChipTone };

/**
 * `2026-08-16T00:00:00Z` → `16 ago 2026`.
 *
 * Las fechas sin hora —`period_start`, `due_date`: columnas `date` de
 * Postgres— se parsean como **locales** y no como UTC. `new Date("2026-08-16")`
 * es medianoche UTC, que en Nicaragua (UTC−6) cae el 15 por la tarde: el
 * período salía empezando un día antes del que se emitió.
 */
export const formatDate = (value: string | null): string => {
  if (!value) return "—";

  const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = soloFecha
    ? new Date(`${value}T12:00:00`)
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

/** Estado de cobro de un cargo. */
export const CHARGE_STATUS_LABEL: Record<
  ChargeStatus,
  { label: string; tone: ChipTone }
> = {
  PENDING: { label: "Pendiente", tone: "info" },
  PARTIAL: { label: "Abonado", tone: "aviso" },
  PAID: { label: "Pagado", tone: "exito" },
  OVERDUE: { label: "Vencido", tone: "error" },
  CANCELLED: { label: "Anulado", tone: "neutro" },
};

/** Forma de cobro. El cobro es presencial: no hay pasarela. */
export const PAYMENT_METHOD_LABEL: Record<PlatformPaymentMethod, string> = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  CHECK: "Cheque",
};

/**
 * Cómo se pinta la antigüedad de una deuda.
 *
 * El corte no es decorativo: a los cinco días vence el cargo, y a partir de un
 * mes la conversación con el cliente es otra.
 */
export const overdueTone = (days: number): ChipTone => {
  if (days <= 0) return "neutro";
  if (days <= 15) return "aviso";
  return "error";
};
