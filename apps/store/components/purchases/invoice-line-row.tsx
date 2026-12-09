"use client";

import React from "react";
import type { CatalogTax } from "@nicore/data";
import { Trash2 } from "lucide-react";

import Button from "@/components/ui/button";
import {
  differsFromProduct,
  filterTaxedUuids,
  type InvoiceLine,
} from "@/lib/purchase-invoice";
import { asPercent } from "@/lib/config-catalog-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface InvoiceLineRowProps {
  line: InvoiceLine;
  /** Los impuestos con que sale la línea ya resueltos. */
  taxUuids: string[];
  taxes: CatalogTax[];
  /** Los impuestos gravados: lo único que cuenta como "con IVA". */
  taxedUuids: ReadonlySet<string>;
  canTurnOnVat: boolean;
  onFieldChange: (
    variantUuid: string,
    field: "quantity" | "unitCost",
    value: string,
  ) => void;
  onToggleVat: (variantUuid: string) => void;
  onTaxChange: (variantUuid: string, taxUuid: string) => void;
  onRemove: (variantUuid: string) => void;
}

const NUMBER_INPUT =
  "cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-2 text-right text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-xs placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta";

const describeTax = (tax: CatalogTax): string =>
  tax.rate > 0 ? `${tax.name} ${asPercent(tax.rate)}` : tax.name;

/**
 * Una línea de la factura del proveedor.
 *
 * El IVA se alterna con **un toque** (el mismo gesto que marcar el `*` en el
 * papel del proveedor). Si la línea difiere del producto se avisa, pero el
 * producto no se toca: es la factura la que cambia.
 */
const InvoiceLineRow = ({
  line,
  taxUuids,
  taxes,
  taxedUuids,
  canTurnOnVat,
  onFieldChange,
  onToggleVat,
  onTaxChange,
  onRemove,
}: InvoiceLineRowProps) => {
  const hasVat = filterTaxedUuids(taxUuids, taxedUuids).length > 0;
  const productHasVat =
    filterTaxedUuids(line.productTaxUuids, taxedUuids).length > 0;
  const isDifferent = differsFromProduct(line, taxUuids, taxedUuids);
  const canPickTax = hasVat && taxUuids.length === 1 && taxes.length > 1;
  const canToggle = hasVat || canTurnOnVat || productHasVat;

  return (
    <div className="grid gap-2 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5">
      <div className="grid grid-cols-[minmax(0,1fr)_72px_92px_auto_auto] items-center gap-2">
        <TruncatedText className="text-[14.5px] font-medium text-texto">
          {line.productName}
          {productHasVat ? (
            <span
              className="ml-1 text-tenue"
              title="El producto lleva IVA en el catálogo"
            >
              <span aria-hidden="true">*</span>
              <span className="sr-only"> (lleva IVA en el catálogo)</span>
            </span>
          ) : null}
        </TruncatedText>

        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={line.quantity}
          onChange={(e) =>
            onFieldChange(line.variantUuid, "quantity", e.target.value)
          }
          placeholder="cant."
          aria-label={`Cantidad de ${line.productName}`}
          className={NUMBER_INPUT}
        />
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={line.unitCost}
          onChange={(e) =>
            onFieldChange(line.variantUuid, "unitCost", e.target.value)
          }
          placeholder="costo"
          aria-label={`Costo de ${line.productName}`}
          className={NUMBER_INPUT}
        />

        <button
          type="button"
          role="switch"
          aria-checked={hasVat}
          aria-label={`IVA de ${line.productName}`}
          disabled={!canToggle}
          onClick={() => onToggleVat(line.variantUuid)}
          className={`h-[38px] max-sm:h-11 pointer-coarse:h-11 min-w-[76px] rounded-campo border px-3 text-[13px] font-semibold transition-colors disabled:opacity-50 ${FOCUS_RING} ${
            hasVat
              ? "border-violeta bg-violeta-suave text-violeta-texto"
              : "border-borde bg-superficie text-tenue hover:border-violeta"
          }`}
        >
          {hasVat ? "Con IVA" : "Sin IVA"}
        </button>

        <Button
          type="button"
          onClick={() => onRemove(line.variantUuid)}
          aria-label={`Quitar ${line.productName}`}
          variant="dangerGhost"
          size="md"
          iconOnly
        >
          <Trash2 size={16} aria-hidden="true" />
        </Button>
      </div>

      {canPickTax || isDifferent ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {canPickTax ? (
            <select
              value={taxUuids[0]}
              onChange={(e) => onTaxChange(line.variantUuid, e.target.value)}
              aria-label={`Impuesto de ${line.productName}`}
              className="h-[38px] max-sm:h-11 pointer-coarse:h-11 rounded-campo border border-borde bg-superficie px-2 text-[13px] text-texto focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
            >
              {taxes.map((tax) => (
                <option key={tax.uuid} value={tax.uuid}>
                  {describeTax(tax)}
                </option>
              ))}
            </select>
          ) : null}
          {isDifferent ? (
            <span className="text-xs text-tenue">
              Distinto al IVA del producto; el producto no cambia.
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export default InvoiceLineRow;
