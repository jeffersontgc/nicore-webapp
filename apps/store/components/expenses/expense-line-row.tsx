"use client";

import React from "react";
import type { CatalogTax, ExpenseCategoryItem } from "@nicore/data";
import { Trash2 } from "lucide-react";

import {
  decodeTaxSelection,
  describeCatalogTax,
  encodeTaxSelection,
  type ExpenseLine,
} from "@/lib/expense-document";

interface ExpenseLineRowProps {
  line: ExpenseLine;
  index: number;
  categories: ExpenseCategoryItem[];
  taxes: CatalogTax[];
  canRemove: boolean;
  onPatch: (index: number, patch: Partial<ExpenseLine>) => void;
  onRemove: (index: number) => void;
}

const SELECT_CLASS =
  "w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base";
const NUMBER_CLASS =
  "cifra px-2 text-right h-[38px] rounded-campo border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base";
const SMALL_LABEL = "mb-1 block text-[10px] font-semibold text-tenue uppercase";

/** Una línea del gasto: categoría, detalle, cantidad, precio e IVA. */
const ExpenseLineRow = ({
  line,
  index,
  categories,
  taxes,
  canRemove,
  onPatch,
  onRemove,
}: ExpenseLineRowProps) => {
  const taxSelection = encodeTaxSelection(line.taxUuids);
  const isCombination = line.taxUuids.length > 1;
  const combinationLabel = line.taxUuids
    .map((uuid) => {
      const tax = taxes.find((item) => item.uuid === uuid);
      return tax ? describeCatalogTax(tax) : uuid;
    })
    .join(" + ");

  return (
    <li className="grid gap-2 rounded-campo border border-borde bg-superficie p-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="grid min-w-0 gap-2">
        <select
          value={line.categoryUuid}
          aria-label={`Categoría de la línea ${index + 1}`}
          onChange={(e) => onPatch(index, { categoryUuid: e.target.value })}
          className={SELECT_CLASS}
        >
          <option value="">Elegí una categoría…</option>
          {categories.map((category) => (
            <option key={category.uuid} value={category.uuid}>
              {category.name}
            </option>
          ))}
        </select>
        <input
          value={line.description}
          aria-label={`Detalle de la línea ${index + 1}`}
          onChange={(e) => onPatch(index, { description: e.target.value })}
          autoComplete="off"
          placeholder="Detalle (opcional)"
          className={`${SELECT_CLASS} placeholder:text-tenue`}
        />
      </div>

      <div className="flex items-start gap-2">
        <label className="block">
          <span className={SMALL_LABEL}>Cant.</span>
          <input
            type="text"
            inputMode="decimal"
            value={line.quantity}
            aria-label={`Cantidad de la línea ${index + 1}`}
            onChange={(e) => onPatch(index, { quantity: e.target.value })}
            className={`${NUMBER_CLASS} w-16`}
          />
        </label>
        <label className="block">
          <span className={SMALL_LABEL}>Precio</span>
          <input
            type="text"
            inputMode="decimal"
            value={line.unitAmount}
            aria-label={`Precio de la línea ${index + 1}`}
            onChange={(e) => onPatch(index, { unitAmount: e.target.value })}
            className={`${NUMBER_CLASS} w-24 font-semibold`}
          />
        </label>
        {taxes.length > 0 ? (
          <label className="block">
            <span className={SMALL_LABEL}>IVA</span>
            <select
              value={taxSelection}
              aria-label={`IVA de la línea ${index + 1}`}
              onChange={(e) =>
                onPatch(index, { taxUuids: decodeTaxSelection(e.target.value) })
              }
              className={`${SELECT_CLASS} w-36`}
            >
              <option value="">Sin IVA</option>
              {taxes.map((tax) => (
                <option key={tax.uuid} value={tax.uuid}>
                  {describeCatalogTax(tax)}
                </option>
              ))}
              {isCombination ? (
                <option value={taxSelection}>{combinationLabel}</option>
              ) : null}
            </select>
          </label>
        ) : null}
        <button
          type="button"
          aria-label={`Quitar la línea ${index + 1}`}
          disabled={!canRemove}
          onClick={() => onRemove(index)}
          className="mt-6 flex size-[38px] shrink-0 max-sm:size-11 pointer-coarse:size-11 items-center justify-center rounded-campo text-tenue transition-colors hover:bg-superficie-2 hover:text-error-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:opacity-40 disabled:hover:text-tenue"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
};

export default ExpenseLineRow;
