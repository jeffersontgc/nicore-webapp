import type { PaymentMethodKind } from "@nicore/data";

/**
 * Los rótulos de los catálogos **de configuración**.
 *
 * Aparte de `catalog-labels.ts`, que es del catálogo de productos: aquel dice
 * cómo se lee una existencia o el margen de una variante, y este cómo se lee
 * una forma de cobro o una tasa. Los dos hablan de "catálogo" y de dos cosas
 * distintas.
 */

/**
 * Qué clase de cobro es cada tipo, en palabras del mostrador.
 *
 * `hint` dice lo único que de verdad cambia entre uno y otro: **si toca la
 * gaveta**. Solo el efectivo la toca, y por eso solo de él sale vuelto; el
 * resto se concilia con el banco aparte. Sin esa frase, elegir el tipo al dar
 * de alta es adivinar —y elegir mal descuadra el arqueo del turno.
 */
export const PAYMENT_KIND: Record<
  PaymentMethodKind,
  { label: string; hint: string }
> = {
  CASH: {
    label: "Efectivo",
    hint: "Entra a la gaveta y cuenta en el arqueo del turno. Es el único que da vuelto.",
  },
  CARD: {
    label: "Tarjeta",
    hint: "No toca la gaveta. Se concilia con el estado del banco.",
  },
  BANK_TRANSFER: {
    label: "Transferencia",
    hint: "No toca la gaveta. Conviene exigirle el número de la operación.",
  },
  MOBILE_PAYMENT: {
    label: "Billetera móvil",
    hint: "No toca la gaveta. Conviene exigirle el número de la operación.",
  },
  CHECK: {
    label: "Cheque",
    hint: "No toca la gaveta. Se concilia cuando el banco lo hace efectivo.",
  },
  CREDIT: {
    label: "Fiado",
    hint: "No es un cobro: queda como deuda del cliente.",
  },
  OTHER: { label: "Otro", hint: "No toca la gaveta." },
};

/**
 * Los que se pueden dar de alta desde la pantalla, en orden de uso.
 *
 * `CREDIT` no está: el fiado no es una forma de cobro que se elija en el
 * mostrador, es lo que queda sin cobrar, y el punto de venta lo maneja aparte.
 */
export const PAYMENT_KINDS: PaymentMethodKind[] = [
  "CASH",
  "CARD",
  "BANK_TRANSFER",
  "MOBILE_PAYMENT",
  "CHECK",
  "OTHER",
];

/** `0.15` → `15 %`. Como lo dice la gente, no como lo guarda la base. */
export const asPercent = (rate: number): string => {
  const valor = rate * 100;
  const texto = Number.isInteger(valor)
    ? String(valor)
    : valor.toFixed(2).replace(/\.?0+$/, "");
  return `${texto} %`;
};

/**
 * `"15"` o `"15,5"` → `0.155`.
 *
 * Se teclea en porcentaje porque es como se habla; se guarda en fracción
 * porque es como lo espera el servidor. Traducir acá, y no pedirle al dueño que
 * escriba `0.15`, evita el error de un cero de más —que en un impuesto se paga.
 */
export const fromPercent = (texto: string): number => {
  const limpio = texto.replace(",", ".").replace(/[^0-9.]/g, "");
  const valor = Number(limpio);
  if (!Number.isFinite(valor)) return 0;
  return Math.round(valor * 100) / 10000;
};

/** "34 variantes" o "1 variante", según toque. */
export const plural = (n: number, uno: string, varios: string): string =>
  `${n} ${n === 1 ? uno : varios}`;

/** La tasa con que arranca un impuesto según su clasificación, en porcentaje. */
export const DEFAULT_TAXED_PERCENT = "15";

/** Tasa (en texto de porcentaje) que corresponde al cambiar de clasificación. */
export const percentForClassification = (
  classification: string,
  currentPercent: string,
): string => {
  if (classification !== "GRAVADO") return "0";
  return fromPercent(currentPercent) > 0 ? currentPercent : DEFAULT_TAXED_PERCENT;
};

/** `true` si la tasa es válida para esa clasificación (como la valida el servidor). */
export const isTaxRateValid = (
  classification: string,
  rate: number,
): boolean =>
  classification === "GRAVADO" ? rate > 0 && rate <= 1 : rate === 0;
