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

/** El día de hoy en la zona de quien mira, `YYYY-MM-DD` (no el de UTC). */
export const getLocalToday = (): string => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};
