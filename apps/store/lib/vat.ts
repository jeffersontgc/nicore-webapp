/*
 * Vista previa del IVA de una compra o un gasto.
 *
 * Es la misma fórmula que usa el servidor (`round2(base × tasa)` sobre la base
 * sin IVA), pero **solo para que el usuario vea cuánto va a salir**: el total que
 * vale es el que responde el servidor al guardar.
 */

/** Tope del ajuste por redondeo del proveedor, por documento, en córdobas. */
export const MAX_VAT_ROUNDING_ADJUSTMENT = 1;

/** Cuántos impuestos acepta el servidor por línea. */
export const MAX_TAXES_PER_LINE = 5;

export const roundMoney = (amount: number): number =>
  Math.round(amount * 100) / 100;

/** Base sin IVA de una línea: `cantidad × costo`, redondeada. */
export const computeLineSubtotal = (
  quantity: number,
  unitAmount: number,
): number => roundMoney(quantity * unitAmount);

/** IVA de una línea: la suma de `round2(base × tasa)` por cada impuesto. */
export const computeLineVat = (
  subtotal: number,
  rates: readonly number[],
): number =>
  rates.reduce((sum, rate) => sum + roundMoney(subtotal * rate), 0);

/**
 * Número con signo, para el ajuste por redondeo (que puede ser negativo).
 * `toNumber` de las etiquetas de compra descarta el signo, por eso no sirve acá.
 */
export const parseSignedAmount = (text: string): number => {
  const value = parseFloat(text.replace(",", ".").replace(/[^\d.-]/g, ""));
  return Number.isFinite(value) ? value : 0;
};

/** `true` si el ajuste cabe en el tope. */
export const isAdjustmentInRange = (adjustment: number): boolean =>
  Math.abs(adjustment) <= MAX_VAT_ROUNDING_ADJUSTMENT;
