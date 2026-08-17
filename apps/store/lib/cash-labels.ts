import type { CashMovementType } from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

/**
 * Los siete asientos de la gaveta, con su nombre y su signo.
 *
 * El signo es el que usa el servidor para calcular el esperado y está escrito
 * aquí porque la pantalla necesita el mismo criterio para pintar el saldo
 * corrido: `OPENING`, `SALE`, `CREDIT_PAYMENT` y `DEPOSIT` suman; `REFUND` y
 * `WITHDRAWAL` se guardan positivos y restan; `ADJUSTMENT` viene con su signo;
 * `CLOSING` es el asiento de la diferencia y **no cuenta como dinero movido**.
 *
 * Si esto se desviara del backend, el libro dejaría de cuadrar con el arqueo y
 * nadie sabría cuál de los dos miente. Ver docs/cash-register.md § 8.
 */
export interface MovementKind {
  label: string;
  /** `1` suma, `-1` resta, `0` no toca la cuenta, `null` trae su propio signo. */
  sign: 1 | -1 | 0 | null;
  tone: ChipTone;
}

export const MOVEMENT: Record<CashMovementType, MovementKind> = {
  OPENING: { label: "Fondo inicial", sign: 1, tone: "info" },
  SALE: { label: "Venta en efectivo", sign: 1, tone: "exito" },
  CREDIT_PAYMENT: { label: "Abono a fiado", sign: 1, tone: "exito" },
  DEPOSIT: { label: "Ingreso de cambio", sign: 1, tone: "info" },
  WITHDRAWAL: { label: "Retiro", sign: -1, tone: "aviso" },
  REFUND: { label: "Devolución", sign: -1, tone: "error" },
  ADJUSTMENT: { label: "Ajuste", sign: null, tone: "neutro" },
  CLOSING: { label: "Cierre", sign: 0, tone: "neutro" },
};

/** Lo que este asiento le suma o le resta a la gaveta. */
export const drawerEffect = (
  type: CashMovementType,
  amount: number,
): number => {
  const { sign } = MOVEMENT[type];
  if (sign === null) return amount;
  return amount * sign;
};

/** El estado de un turno, dicho como lo diría el dueño. */
export const SHIFT_STATUS: Record<string, { label: string; tone: ChipTone }> = {
  OPEN: { label: "Abierto", tone: "exito" },
  CLOSED: { label: "Cerrado", tone: "neutro" },
};

/**
 * Cómo se lee una diferencia de cierre.
 *
 * Cero es "cuadró" y no "sin diferencia": es la palabra que usa quien cierra la
 * caja, y la que quiere ver al final de la noche.
 */
export const differenceLabel = (
  difference: number,
): { label: string; tone: ChipTone } => {
  if (difference === 0) return { label: "Cuadró", tone: "exito" };
  return difference < 0
    ? { label: "Faltante", tone: "error" }
    : { label: "Sobrante", tone: "aviso" };
};

/** `12 ago, 14:05`. Fecha corta con hora, para el historial. */
export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/** El nombre de quien hizo algo, o un guion si el usuario ya no está. */
export const userName = (
  user: { firstname: string | null; lastname: string | null } | null,
): string =>
  user
    ? [user.firstname, user.lastname].filter(Boolean).join(" ").trim() || "—"
    : "—";
