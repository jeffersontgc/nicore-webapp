import type { ProductStatus } from "@nicore/data";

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
import { formatDate } from "@/lib/fechas";

export { formatDate };

/** El estado de un producto, dicho como lo diría el dueño. */
export const PRODUCT_STATUS: Record<
  ProductStatus,
  { label: string; tone: ChipTone }
> = {
  ACTIVE: { label: "A la venta", tone: "exito" },
  INACTIVE: { label: "Pausado", tone: "aviso" },
  ARCHIVED: { label: "Archivado", tone: "neutro" },
};

/**
 * Cómo se lee una existencia.
 *
 * El umbral es el mismo que usa la rejilla del punto de venta: por debajo de
 * cinco el número cambia la decisión —hay que comprar, o hay que avisar al
 * cliente— y por encima es ruido.
 */
export const stockTone = (quantity: number): ChipTone => {
  if (quantity <= 0) return "error";
  return quantity <= 5 ? "aviso" : "neutro";
};

export const stockLabel = (quantity: number): string => {
  if (quantity <= 0) return "Agotado";
  return quantity <= 5 ? "Por acabarse" : "En existencia";
};

/**
 * El margen de una variante, en porcentaje sobre el precio de venta.
 *
 * Sobre el precio y no sobre el costo a propósito: es como lo piensa quien
 * vende —"de cada córdoba que entra, cuánto me queda"— y es la cifra que se
 * puede comparar entre productos con costos muy distintos. Devuelve `null` sin
 * costo cargado, que no es lo mismo que un margen del cien por ciento.
 */
export const margin = (basePrice: number, costPrice: number): number | null => {
  if (!costPrice || basePrice <= 0) return null;
  return ((basePrice - costPrice) / basePrice) * 100;
};

/** `Gaseosa 600ml` → `GASEOSA-600ML`. Para sugerir SKU y códigos. */
export const toCode = (value: string, words = 2, max = 40): string =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .split("-")
    .slice(0, words)
    .join("-")
    .slice(0, max);

/** Cantidades con hasta tres decimales: se vende 1,5 lb de arroz. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });
