/**
 * Fechas: la diferencia entre un día y un instante.
 *
 * La API manda las dos cosas por el mismo campo `DateTime`:
 *
 * - Una **fecha de calendario** —el día de un permiso, la de un asiento,
 *   el vencimiento de un contrato— viaja como medianoche UTC. No tiene hora:
 *   el 9 de septiembre es el 9 de septiembre en cualquier parte.
 * - Un **instante** —cuándo se fichó, cuándo se creó un registro— es un
 *   momento real, y tiene que verse en la hora de quien mira.
 *
 * Formatear los dos igual rompe uno de los dos, y en Nicaragua (UTC−6) rompe
 * justo el primero: `new Date("2026-09-09T00:00:00Z")` formateado en local es
 * el **8 de septiembre a las 18:00**, así que un permiso del 9 al 10 se
 * presentaba como «8 sept — 9 sept». Se vio en permisos y estaba igual en
 * contabilidad, entregas, gastos, compras, comisiones y clientes.
 *
 * La regla que los separa, y por qué funciona: **una fecha de calendario es
 * exactamente medianoche UTC**. Un instante lo es una vez cada 86 400, y en
 * ese caso las dos lecturas coinciden de todos modos. No hace falta que cada
 * pantalla se acuerde de cuál es cuál.
 */

/** Si el valor es medianoche UTC, es un día y no un momento. */
const isCalendarDate = (date: Date): boolean =>
  date.getUTCHours() === 0 &&
  date.getUTCMinutes() === 0 &&
  date.getUTCSeconds() === 0 &&
  date.getUTCMilliseconds() === 0;

const formatWith = (
  iso: string,
  options: Intl.DateTimeFormatOptions,
): string => {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("es-NI", {
    ...options,
    ...(isCalendarDate(date) ? { timeZone: "UTC" } : {}),
  }).format(date);
};

/** «9 sept 2026». */
export const formatDate = (iso: string): string =>
  formatWith(iso, { day: "numeric", month: "short", year: "numeric" });

/** «9 sept», sin el año, para rangos y listas. */
export const formatShortDate = (iso: string): string =>
  formatWith(iso, { day: "numeric", month: "short" });

/**
 * «9 sept, 14:30».
 *
 * Siempre en la hora de quien mira: esto es un momento, y si alguien fichó a
 * las dos y media de la tarde tiene que decir las dos y media.
 */
export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/** Zona de último recurso: la de Nicaragua, donde opera el producto. */
export const DEFAULT_TIME_ZONE = "America/Managua";

/** Un formateador por zona: construir `Intl.DateTimeFormat` es caro y esto corre en cada render. `null` = zona inválida. */
const dayFormatterByZone = new Map<string, Intl.DateTimeFormat | null>();

const getDayFormatter = (timeZone: string): Intl.DateTimeFormat | null => {
  if (dayFormatterByZone.has(timeZone)) {
    return dayFormatterByZone.get(timeZone) ?? null;
  }
  let formatter: Intl.DateTimeFormat | null;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    formatter = null;
  }
  dayFormatterByZone.set(timeZone, formatter);
  return formatter;
};

/**
 * La primera zona utilizable de la lista (sucursal, tienda…); vacía o inválida
 * se salta, y si ninguna sirve cae a `America/Managua`.
 */
export const resolveTimeZone = (
  ...candidates: Array<string | null | undefined>
): string =>
  candidates.find(
    (candidate): candidate is string =>
      typeof candidate === "string" &&
      candidate.trim() !== "" &&
      getDayFormatter(candidate) !== null,
  ) ?? DEFAULT_TIME_ZONE;

/**
 * El día de calendario de un instante en `timeZone`, `YYYY-MM-DD`.
 *
 * No depende de la zona del navegador ni de UTC: a las 23:05 en Managua
 * (05:05Z del día siguiente) sigue siendo el día de Managua.
 */
export const dateIn = (
  instant: string | Date,
  timeZone: string | null | undefined,
): string => {
  const formatter = getDayFormatter(resolveTimeZone(timeZone));
  const parts = formatter?.formatToParts(new Date(instant)) ?? [];
  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
};

/** Hoy en `timeZone`. `now` es parámetro para probarlo con instantes fijos. */
export const todayIn = (
  timeZone: string | null | undefined,
  now: Date = new Date(),
): string => dateIn(now, timeZone);

/** Días de calendario entre dos `YYYY-MM-DD` (positivo si `to` es posterior). */
export const daysBetweenDates = (from: string, to: string): number => {
  const toUtcMs = (day: string): number => {
    const [year, month, dayOfMonth] = day.split("-").map(Number);
    return Date.UTC(year, month - 1, dayOfMonth);
  };
  return Math.round((toUtcMs(to) - toUtcMs(from)) / 86_400_000);
};

/** El primer día del mes de un `YYYY-MM-DD`. */
export const getMonthStartOf = (day: string): string => `${day.slice(0, 7)}-01`;

/** Suma días a un `YYYY-MM-DD` sin pasar por la zona del navegador. */
export const addDaysToDate = (day: string, days: number): string => {
  const [year, month, dayOfMonth] = day.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, dayOfMonth + days));
  return result.toISOString().slice(0, 10);
};
