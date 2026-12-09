import type { CatalogTax } from "@nicore/data";

import { toNumber } from "@/lib/purchase-labels";
import {
  computeLineSubtotal,
  computeLineVat,
  isAdjustmentInRange,
  parseSignedAmount,
  roundMoney,
} from "@/lib/vat";

/** Una línea facturada mientras se escribe. */
export interface InvoiceLine {
  variantUuid: string;
  productName: string;
  unit: string;
  quantity: string;
  unitCost: string;
  /** Los impuestos que el catálogo le da al producto. No se cambian desde acá. */
  productTaxUuids: string[];
  /** Lo que el usuario eligió para esta factura; `null` = no lo tocó. */
  editedTaxUuids: string[] | null;
}

export interface InvoiceTotals {
  subtotal: number;
  /** El IVA con el ajuste ya incluido. */
  taxTotal: number;
  /** El IVA calculado de las líneas; 0 = no hay nada que ajustar. */
  vatBeforeAdjustment: number;
  total: number;
}

/**
 * El IVA con que sale la línea: lo que el usuario eligió y, si no tocó nada, el
 * del producto (o ninguno si el proveedor es de cuota fija, que no traslada).
 */
export const resolveLineTaxUuids = (
  line: InvoiceLine,
  isFixedFeeSupplier: boolean,
): string[] => {
  if (line.editedTaxUuids !== null) return line.editedTaxUuids;
  return isFixedFeeSupplier ? [] : line.productTaxUuids;
};

const haveSameItems = (first: string[], second: string[]): boolean =>
  first.length === second.length && first.every((item) => second.includes(item));

/** Solo los impuestos gravados cuentan como "IVA"; exento y exonerado no. */
export const filterTaxedUuids = (
  taxUuids: string[],
  taxedUuids: ReadonlySet<string>,
): string[] => taxUuids.filter((uuid) => taxedUuids.has(uuid));

/** `true` si la línea lleva un IVA distinto al que el catálogo le da al producto. */
export const differsFromProduct = (
  line: InvoiceLine,
  taxUuids: string[],
  taxedUuids: ReadonlySet<string>,
): boolean =>
  !haveSameItems(
    filterTaxedUuids(taxUuids, taxedUuids),
    filterTaxedUuids(line.productTaxUuids, taxedUuids),
  );

export const buildTaxRateByUuid = (
  taxes: CatalogTax[],
): Map<string, number> => new Map(taxes.map((tax) => [tax.uuid, tax.rate]));

/** Vista previa: la misma cuenta que hace el servidor, línea por línea. */
export const computeInvoiceTotals = (
  lines: InvoiceLine[],
  rateByUuid: Map<string, number>,
  isFixedFeeSupplier: boolean,
  adjustment: number,
): InvoiceTotals => {
  let subtotal = 0;
  let taxTotal = 0;
  for (const line of lines) {
    const lineSubtotal = computeLineSubtotal(
      toNumber(line.quantity),
      toNumber(line.unitCost),
    );
    const rates = resolveLineTaxUuids(line, isFixedFeeSupplier).map(
      (uuid) => rateByUuid.get(uuid) ?? 0,
    );
    subtotal += lineSubtotal;
    taxTotal += computeLineVat(lineSubtotal, rates);
  }
  // El ajuste solo existe si hay IVA que ajustar.
  const vatBeforeAdjustment = roundMoney(taxTotal);
  const appliedAdjustment = vatBeforeAdjustment > 0 ? adjustment : 0;
  const adjustedTaxTotal = roundMoney(vatBeforeAdjustment + appliedAdjustment);
  const roundedSubtotal = roundMoney(subtotal);
  return {
    subtotal: roundedSubtotal,
    taxTotal: adjustedTaxTotal,
    vatBeforeAdjustment,
    total: roundMoney(roundedSubtotal + adjustedTaxTotal),
  };
};

/** El ajuste tecleado, a 2 decimales (el servidor rechaza más). */
export const parseAdjustment = (text: string): number =>
  roundMoney(parseSignedAmount(text));
export const isAdjustmentValid = isAdjustmentInRange;

export interface InvoiceVatNoticeInput {
  isFixedFeeSupplier: boolean;
  hasSupplierTaxId: boolean;
  hasInvoiceNumber: boolean;
  hasVat: boolean;
}

/** Por qué el IVA de esta factura no sería crédito fiscal, si es el caso. */
export const buildVatNotices = ({
  isFixedFeeSupplier,
  hasSupplierTaxId,
  hasInvoiceNumber,
  hasVat,
}: InvoiceVatNoticeInput): string[] => {
  if (!hasVat) return [];
  const notices: string[] = [];
  if (isFixedFeeSupplier) {
    notices.push("El proveedor es de cuota fija: su IVA irá al costo.");
  }
  if (!hasSupplierTaxId) {
    notices.push("El proveedor no tiene RUC: el IVA irá al costo.");
  }
  if (!hasInvoiceNumber) {
    notices.push("Falta el número de la factura: el IVA irá al costo.");
  }
  return notices;
};
