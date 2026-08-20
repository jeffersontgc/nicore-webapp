import type { RateSource } from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

/**
 * De dónde sale cada tasa.
 *
 * "Oficial" y "del negocio" son las dos que la tienda usa de verdad, y la
 * diferencia entre ellas es el margen con el que cambia. Las otras dos existen
 * en el modelo y se nombran para que una fila importada no aparezca sin
 * etiqueta.
 */
export const RATE_SOURCE: Record<
  RateSource,
  { label: string; short: string; tone: ChipTone }
> = {
  OFFICIAL: { label: "Oficial del BCN", short: "Oficial", tone: "info" },
  COMMERCIAL: { label: "Del negocio", short: "Negocio", tone: "aviso" },
  MANUAL: { label: "Puesta a mano", short: "A mano", tone: "neutro" },
  API: { label: "Importada", short: "Importada", tone: "neutro" },
};

/**
 * Cuánto se movió una tasa.
 *
 * **El color no juzga.** En una tasa de cambio subir no es bueno ni malo: para
 * quien vende en dólares es a favor y para quien compra es en contra. Poner
 * verde o rojo sería afirmar algo que la pantalla no sabe, así que solo la
 * flecha dice la dirección.
 */
export const changeState = (
  change: number | null,
): { label: string; tone: ChipTone } | null => {
  if (change === null) return null;
  if (Math.abs(change) < 0.005) return { label: "sin cambio", tone: "neutro" };
  const arrow = change > 0 ? "▲" : "▼";
  return {
    label: `${arrow} ${Math.abs(change).toFixed(2)} %`,
    tone: "neutro",
  };
};

/**
 * Cómo se lee la brecha entre la oficial y la del negocio.
 *
 * Una brecha negativa es la que importa: significa que el negocio está
 * cambiando por debajo de la oficial, y eso es plata que se va en cada cambio.
 */
export const spreadState = (
  spread: number | null,
): { label: string; tone: ChipTone } | null => {
  if (spread === null) return null;
  if (spread < 0) {
    return {
      label: `${spread.toFixed(2)} % bajo la oficial`,
      tone: "error",
    };
  }
  if (spread < 0.5) {
    return { label: `+${spread.toFixed(2)} % · casi sin margen`, tone: "aviso" };
  }
  return { label: `+${spread.toFixed(2)} % de margen`, tone: "exito" };
};

/**
 * El aviso de que falta la tasa del día.
 *
 * Es lo más útil que esta pantalla puede decir: con el córdoba deslizándose
 * todos los días, operar con la tasa de la semana pasada cuesta plata en cada
 * cambio. El tono sube con los días porque un día de retraso es normal y una
 * semana no.
 */
export const freshnessState = (
  missingToday: boolean,
  daysSinceLast: number | null,
): { label: string; tone: ChipTone } => {
  if (!missingToday) return { label: "Al día", tone: "exito" };
  if (daysSinceLast === null) {
    return { label: "Nunca se ha registrado", tone: "error" };
  }
  if (daysSinceLast === 1) return { label: "Falta la de hoy", tone: "aviso" };
  return {
    label: `Sin actualizar hace ${daysSinceLast} días`,
    tone: daysSinceLast > 6 ? "error" : "aviso",
  };
};

/** Los tramos de días que ofrece el gráfico. */
export const RANGES: Array<{ days: number; label: string }> = [
  { days: 7, label: "7 días" },
  { days: 30, label: "30 días" },
  { days: 90, label: "3 meses" },
  { days: 365, label: "1 año" },
];

/**
 * La tasa con los decimales que hace falta.
 *
 * Seis y no dos: una tasa de 36.6234 redondeada a 36.62 cambia el resultado de
 * convertir cien mil córdobas en varias unidades, y esta pantalla existe para
 * que ese número sea exacto. El máximo de decimales ya recorta los ceros de la
 * derecha, y el mínimo de dos evita que una tasa redonda se lea como "36".
 *
 * El separador lo pone la localidad: en Nicaragua el decimal es el punto y el
 * millar la coma, al contrario que en España.
 */
export const formatRate = (value: number): string =>
  value.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });

/** `12 ago 2026`. */
export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

/** `12 ago`, sin año, para los ejes del gráfico. */
export const formatShortDate = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
  }).format(new Date(iso));

/** `12 ago, 14:05`. */
export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/** Hoy en `YYYY-MM-DD`. */
export const today = (): string => new Date().toISOString().slice(0, 10);
