"use client";

import React from "react";
import {
  fetchReceiptLines,
  fetchTaxes,
  fetchVariantTaxDefaults,
  type CatalogTax,
  type InventoryStockRow,
} from "@nicore/data";

import {
  filterTaxedUuids,
  resolveLineTaxUuids,
  type InvoiceLine,
} from "@/lib/purchase-invoice";

interface UseInvoiceLinesParams {
  storeUuid: string;
  /** La recepción que se factura; con ella las líneas vienen puestas. */
  receiptUuid: string | null;
  isFixedFeeSupplier: boolean;
}

type EditableLineField = "quantity" | "unitCost";

const TAX_READ_ERROR =
  "No se pudo leer el IVA de los productos. Revisá el IVA de cada línea antes de registrar.";

const TAXED_CLASSIFICATION = "GRAVADO";

/**
 * Las líneas de la factura del proveedor y el IVA de cada una.
 *
 * El IVA de arranque es el que el catálogo le da al producto, y la línea
 * guarda aparte lo que el usuario cambió: **cambiarlo en una compra no toca el
 * producto**, porque el papel del proveedor manda sobre esta factura y nada más.
 */
export const useInvoiceLines = ({
  storeUuid,
  receiptUuid,
  isFixedFeeSupplier,
}: UseInvoiceLinesParams) => {
  const [lines, setLines] = React.useState<InvoiceLine[]>([]);
  const [taxes, setTaxes] = React.useState<CatalogTax[]>([]);
  const [isLoadingReceipt, setIsLoadingReceipt] = React.useState<boolean>(
    receiptUuid !== null,
  );
  const [taxError, setTaxError] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    let active = true;
    fetchTaxes(storeUuid)
      .then((list) => {
        if (active) setTaxes(list);
      })
      .catch(() => {
        if (active) setTaxError(TAX_READ_ERROR);
      });
    return (): void => {
      active = false;
    };
  }, [storeUuid]);

  // Con recepción, las líneas vienen puestas con lo que entró y su costo: es lo
  // que el proveedor va a facturar, y corregirlo es la excepción.
  React.useEffect((): (() => void) => {
    if (receiptUuid === null) return () => undefined;
    let active = true;

    const loadReceipt = async (): Promise<void> => {
      try {
        const rows = await fetchReceiptLines(storeUuid, receiptUuid);
        const defaults = await fetchVariantTaxDefaults(
          storeUuid,
          rows.map((row) => row.variantUuid),
        ).catch(() => {
          if (active) setTaxError(TAX_READ_ERROR);
          return [];
        });
        if (!active) return;
        const taxUuidsByVariant = new Map(
          defaults.map((item) => [item.variantUuid, item.taxUuids]),
        );
        setLines(
          rows.map((row) => ({
            variantUuid: row.variantUuid,
            productName: row.productName,
            unit: row.unit,
            quantity: String(row.quantity),
            unitCost: String(row.unitCost),
            productTaxUuids: taxUuidsByVariant.get(row.variantUuid) ?? [],
            editedTaxUuids: null,
          })),
        );
      } catch {
        // Sin las líneas el formulario queda vacío y el usuario las agrega a mano.
      } finally {
        if (active) setIsLoadingReceipt(false);
      }
    };
    void loadReceipt();

    return (): void => {
      active = false;
    };
  }, [storeUuid, receiptUuid]);

  /** Los impuestos que son IVA de verdad (gravados). */
  const taxedUuids = React.useMemo<ReadonlySet<string>>(
    () =>
      new Set(
        taxes
          .filter((tax) => tax.classification === TAXED_CLASSIFICATION)
          .map((tax) => tax.uuid),
      ),
    [taxes],
  );

  /** El impuesto gravado con que se enciende el IVA en un producto exento. */
  const primaryTaxUuid = React.useMemo<string | null>(
    () =>
      taxes.find((tax) => tax.classification === TAXED_CLASSIFICATION)?.uuid ??
      null,
    [taxes],
  );

  const addLine = async (row: InventoryStockRow): Promise<void> => {
    const defaults = await fetchVariantTaxDefaults(storeUuid, [
      row.variantUuid,
    ]).catch(() => {
      setTaxError(TAX_READ_ERROR);
      return [];
    });
    const productTaxUuids = defaults[0]?.taxUuids ?? [];
    setLines((current) =>
      current.some((line) => line.variantUuid === row.variantUuid)
        ? current
        : [
            ...current,
            {
              variantUuid: row.variantUuid,
              productName: row.productName,
              unit: row.unit,
              quantity: "",
              unitCost: row.averageCost > 0 ? String(row.averageCost) : "",
              productTaxUuids,
              editedTaxUuids: null,
            },
          ],
    );
  };

  const updateLine = (
    variantUuid: string,
    patch: Partial<InvoiceLine>,
  ): void =>
    setLines((current) =>
      current.map((line) =>
        line.variantUuid === variantUuid ? { ...line, ...patch } : line,
      ),
    );

  const setField = (
    variantUuid: string,
    field: EditableLineField,
    value: string,
  ): void => updateLine(variantUuid, { [field]: value });

  const removeLine = (variantUuid: string): void =>
    setLines((current) =>
      current.filter((line) => line.variantUuid !== variantUuid),
    );

  const clearLines = (): void => setLines([]);

  /** Un toque: con IVA pasa a sin IVA y al revés. */
  const toggleVat = (variantUuid: string): void => {
    const line = lines.find((item) => item.variantUuid === variantUuid);
    if (!line) return;
    const hasVat =
      filterTaxedUuids(resolveLineTaxUuids(line, isFixedFeeSupplier), taxedUuids)
        .length > 0;
    if (hasVat) {
      updateLine(variantUuid, { editedTaxUuids: [] });
      return;
    }
    const productTaxed = filterTaxedUuids(line.productTaxUuids, taxedUuids);
    const turnedOn =
      productTaxed.length > 0
        ? productTaxed
        : primaryTaxUuid !== null
          ? [primaryTaxUuid]
          : [];
    updateLine(variantUuid, { editedTaxUuids: turnedOn });
  };

  const setLineTax = (variantUuid: string, taxUuid: string): void =>
    updateLine(variantUuid, { editedTaxUuids: [taxUuid] });

  return {
    lines,
    taxes,
    taxError,
    isLoadingReceipt,
    taxedUuids,
    canTurnOnVat: primaryTaxUuid !== null,
    addLine,
    setField,
    removeLine,
    clearLines,
    toggleVat,
    setLineTax,
  };
};
