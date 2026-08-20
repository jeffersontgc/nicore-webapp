import type { ProductStatus } from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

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
export const margin = (
  basePrice: number,
  costPrice: number,
): number | null => {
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

/** `12 ago 2026`. Fecha corta, sin hora: en el catálogo la hora no dice nada. */
export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

/** Cantidades con hasta tres decimales: se vende 1,5 lb de arroz. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });
