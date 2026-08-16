import type { ChipTone } from "@/components/ui/status-chip";
import type { SubscriptionStatus } from "@/types/dashboard";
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

/** `2026-08-16T00:00:00Z` → `16 ago 2026`. */
export const formatDate = (value: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};
