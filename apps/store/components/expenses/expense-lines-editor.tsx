"use client";

import React from "react";
import type { CatalogTax, ExpenseCategoryItem } from "@nicore/data";
import { Plus } from "lucide-react";

import ExpenseLineRow from "@/components/expenses/expense-line-row";
import InvoiceTotalsPanel from "@/components/purchases/invoice-totals";
import Button from "@/components/ui/button";
import type { ExpenseLine } from "@/lib/expense-document";
import type { InvoiceTotals } from "@/lib/purchase-invoice";

interface ExpenseLinesEditorProps {
  lines: ExpenseLine[];
  categories: ExpenseCategoryItem[];
  taxes: CatalogTax[];
  hasTaxError: boolean;
  totals: InvoiceTotals;
  adjustment: string;
  isAdjustmentValid: boolean;
  onPatchLine: (index: number, patch: Partial<ExpenseLine>) => void;
  onRemoveLine: (index: number) => void;
  onAddLine: () => void;
  onAdjustmentChange: (value: string) => void;
}

/** Las líneas del gasto, con su IVA del catálogo, y los totales. */
const ExpenseLinesEditor = ({
  lines,
  categories,
  taxes,
  hasTaxError,
  totals,
  adjustment,
  isAdjustmentValid,
  onPatchLine,
  onRemoveLine,
  onAddLine,
  onAdjustmentChange,
}: ExpenseLinesEditorProps) => (
  <fieldset className="space-y-2.5 rounded-campo border border-borde bg-superficie-2 p-3.5">
    <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
      En qué se gastó
    </legend>

    {hasTaxError ? (
      <p role="alert" className="text-[13px] font-medium text-aviso-texto">
        No se pudieron leer los impuestos: las líneas saldrían sin IVA.
      </p>
    ) : null}

    <ul className="space-y-2">
      {lines.map((line, index) => (
        <ExpenseLineRow
          key={line.key}
          line={line}
          index={index}
          categories={categories}
          taxes={taxes}
          canRemove={lines.length > 1}
          onPatch={onPatchLine}
          onRemove={onRemoveLine}
        />
      ))}
    </ul>

    <Button size="md" variant="ghost" onClick={onAddLine}>
      <Plus size={16} aria-hidden="true" />
      Otra línea
    </Button>

    <InvoiceTotalsPanel
      totals={totals}
      adjustment={adjustment}
      isAdjustmentValid={isAdjustmentValid}
      canAdjust={totals.vatBeforeAdjustment > 0}
      onAdjustmentChange={onAdjustmentChange}
    />
  </fieldset>
);

export default ExpenseLinesEditor;
