import type { ChipTone } from "@/components/ui/status-chip";

/**
 * Etiquetas y formatos de los reportes.
 *
 * Viven fuera de los componentes por lo mismo que `audit-labels.ts`: dos
 * pantallas que llamen "En mora" y "Vencida" a lo mismo hacen dudar de si son
 * estados distintos.
 */

/**
 * Símbolo de la moneda de la tienda.
 *
 * El backend devuelve el código ISO (`NIO`, `USD`) y `Money` espera el símbolo.
 * Lo que no esté en la tabla se muestra con su código: es feo, pero es honesto
 * y no inventa un símbolo que podría ser el de otra moneda.
 */
const SYMBOL: Record<string, string> = {
  NIO: "C$",
  USD: "$",
  EUR: "€",
};

export const currencySymbol = (code: string): string => SYMBOL[code] ?? code;

/** `0 domingo … 6 sábado`, como `EXTRACT(DOW)` de Postgres. */
export const WEEKDAY_LABEL: string[] = [
  "Dom",
  "Lun",
  "Mar",
  "Mié",
  "Jue",
  "Vie",
  "Sáb",
];

const MONTH_LABEL: string[] = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

/** `2026-08` → `ago`. Se corta a tres letras: doce etiquetas no caben enteras. */
export const shortMonth = (month: string): string =>
  MONTH_LABEL[Number(month.slice(5, 7)) - 1] ?? month;

/** `2026-08-16` → `16 ago`. */
export const shortDay = (day: string): string =>
  `${Number(day.slice(8, 10))} ${MONTH_LABEL[Number(day.slice(5, 7)) - 1] ?? ""}`;

/** `2026-08-16` → `sáb 16 ago`, para el pie de un gráfico o un tooltip. */
export const longDay = (day: string): string => {
  // Al mediodía y no a medianoche: `new Date("2026-08-16")` es medianoche UTC,
  // que en Nicaragua es el día anterior, y saldría el día equivocado.
  const date = new Date(`${day}T12:00:00`);
  return `${WEEKDAY_LABEL[date.getDay()].toLowerCase()} ${shortDay(day)}`;
};

/** `2026-08-16T05:48:00Z` → `16/08/26 23:48` en la hora del navegador. */
export const formatDateTime = (value: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

/**
 * `2026-08-10` → `10/08/26`.
 *
 * Se ancla **al mediodía local**, no a medianoche. El backend manda las fechas
 * sin hora como `2026-08-10T00:00:00Z`, y eso en Nicaragua es el día anterior a
 * las seis de la tarde: sin el ancla, un vencimiento del 20 se muestra como 19.
 */
export const formatDate = (value: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));

/** Cantidades: hasta tres decimales, porque se vende 1,5 lb de arroz. */
export const formatQuantity = (value: number): string =>
  new Intl.NumberFormat("es-NI", { maximumFractionDigits: 3 }).format(value);

export const formatPercent = (value: number): string =>
  `${new Intl.NumberFormat("es-NI", { maximumFractionDigits: 1 }).format(value)} %`;

/** `14` → `2 p. m.`, para el gráfico de horas punta. */
export const formatHour = (hour: number): string => {
  const suffix = hour < 12 ? "am" : "pm";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}${suffix}`;
};

// ─── Antigüedad del fiado ────────────────────────────────────────────────────

interface AgingLabel {
  label: string;
  tone: ChipTone;
  /** Orden de presentación: del más sano al más viejo. */
  order: number;
}

/**
 * Los seis tramos de antigüedad.
 *
 * El tono es información, no adorno: verde es "está al día", ámbar "revisá
 * esto" y rojo "esto lleva demasiado". Ver docs/brand.md.
 */
export const AGING_LABEL: Record<string, AgingLabel> = {
  AL_DIA: { label: "Al día", tone: "exito", order: 0 },
  SIN_FECHA: { label: "Sin fecha de pago", tone: "neutro", order: 1 },
  D1_30: { label: "1 a 30 días", tone: "aviso", order: 2 },
  D31_60: { label: "31 a 60 días", tone: "aviso", order: 3 },
  D61_90: { label: "61 a 90 días", tone: "error", order: 4 },
  D90_MAS: { label: "Más de 90 días", tone: "error", order: 5 },
};

export const agingOrder = (bucket: string): number =>
  AGING_LABEL[bucket]?.order ?? 99;

// ─── Formas de pago ──────────────────────────────────────────────────────────

/** `payment_method_type` del backend. */
export const PAYMENT_TYPE_LABEL: Record<string, string> = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  BANK_TRANSFER: "Transferencia",
  MOBILE_PAYMENT: "Pago móvil",
  CHECK: "Cheque",
  CREDIT: "Fiado",
  OTHER: "Otro",
};

// ─── Turnos de caja ──────────────────────────────────────────────────────────

export const SESSION_STATUS: Record<string, { label: string; tone: ChipTone }> =
  {
    OPEN: { label: "Abierto", tone: "info" },
    CLOSED: { label: "Cerrado", tone: "neutro" },
    CANCELLED: { label: "Anulado", tone: "error" },
  };

/**
 * El tono de una diferencia de caja.
 *
 * Cero es "cuadró" y va en verde; cualquier otra cosa pide mirarla. El
 * sobrante no es una buena noticia: significa que algo no se registró.
 */
export const differenceTone = (value: number | null): ChipTone => {
  if (value === null) return "neutro";
  if (value === 0) return "exito";
  return value < 0 ? "error" : "aviso";
};
