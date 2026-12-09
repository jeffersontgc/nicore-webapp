import type { CatalogTax, ExpenseLineValues } from "@nicore/data";

import { asPercent } from "@/lib/config-catalog-labels";
import { toNumber } from "@/lib/expense-labels";
import type { InvoiceTotals } from "@/lib/purchase-invoice";
import { computeLineSubtotal, computeLineVat, roundMoney } from "@/lib/vat";

/** Una línea del gasto mientras se escribe. */
export interface ExpenseLine {
  key: string;
  categoryUuid: string;
  description: string;
  quantity: string;
  unitAmount: string;
  /** Impuestos del catálogo; `[]` = sin IVA. */
  taxUuids: string[];
}

export const MULTIPLE_TAXES_SEPARATOR = ",";

export const createBlankExpenseLine = (
  key: string,
  categoryUuid: string,
): ExpenseLine => ({
  key,
  categoryUuid,
  description: "",
  quantity: "1",
  unitAmount: "",
  taxUuids: [],
});

export const describeCatalogTax = (tax: CatalogTax): string =>
  tax.rate > 0 ? `${tax.name} ${asPercent(tax.rate)}` : tax.name;

/** El valor del desplegable de impuesto para una línea. */
export const encodeTaxSelection = (taxUuids: string[]): string =>
  taxUuids.join(MULTIPLE_TAXES_SEPARATOR);

export const decodeTaxSelection = (value: string): string[] =>
  value === "" ? [] : value.split(MULTIPLE_TAXES_SEPARATOR);

/** Vista previa del gasto: la misma cuenta del servidor, línea por línea. */
export const computeExpenseTotals = (
  lines: ExpenseLine[],
  rateByUuid: Map<string, number>,
  adjustment: number,
): InvoiceTotals => {
  let subtotal = 0;
  let vat = 0;
  for (const line of lines) {
    const lineSubtotal = computeLineSubtotal(
      toNumber(line.quantity) || 1,
      toNumber(line.unitAmount),
    );
    subtotal += lineSubtotal;
    vat += computeLineVat(
      lineSubtotal,
      line.taxUuids.map((uuid) => rateByUuid.get(uuid) ?? 0),
    );
  }
  const vatBeforeAdjustment = roundMoney(vat);
  const adjustedVat = roundMoney(
    vatBeforeAdjustment + (vatBeforeAdjustment > 0 ? adjustment : 0),
  );
  const roundedSubtotal = roundMoney(subtotal);
  return {
    subtotal: roundedSubtotal,
    taxTotal: adjustedVat,
    vatBeforeAdjustment,
    total: roundMoney(roundedSubtotal + adjustedVat),
  };
};

export const toExpenseLineValues = (lines: ExpenseLine[]): ExpenseLineValues[] =>
  lines.map((line) => ({
    categoryUuid: line.categoryUuid,
    ...(line.description.trim() && { description: line.description.trim() }),
    quantity: toNumber(line.quantity) || 1,
    unitAmount: toNumber(line.unitAmount),
    taxUuids: line.taxUuids,
  }));

/**
 * Lo tecleado en el emisor, o `""` si es igual a lo que ya trae la ficha del
 * proveedor: así el servidor lo sigue copiando de la ficha y no lo congela.
 */
export const resolveTypedVendorValue = (
  typed: string,
  supplierValue: string | null | undefined,
  normalize: (value: string) => string = (value) => value.trim(),
): string => {
  const normalizedTyped = normalize(typed);
  if (normalizedTyped === "") return "";
  return normalizedTyped === normalize(supplierValue ?? "") ? "" : normalizedTyped;
};
