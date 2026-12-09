"use client";

import React from "react";
import {
  fetchTaxes,
  type CatalogTax,
  type ExpenseDetail,
} from "@nicore/data";

import {
  createBlankExpenseLine,
  type ExpenseLine,
} from "@/lib/expense-document";

interface UseExpenseLinesParams {
  storeUuid: string;
  detail: ExpenseDetail | null;
  firstCategoryUuid: string;
}

const buildInitialLines = (
  detail: ExpenseDetail | null,
  firstCategoryUuid: string,
): ExpenseLine[] =>
  detail
    ? detail.lines.map((line, index) => ({
        key: `e${index}`,
        categoryUuid: line.categoryUuid,
        description: line.description ?? "",
        quantity: String(line.quantity),
        unitAmount: String(line.unitAmount),
        taxUuids: line.taxUuids,
      }))
    : [createBlankExpenseLine("l0", firstCategoryUuid)];

/** Las líneas del gasto y el catálogo de impuestos con que se les pone IVA. */
export const useExpenseLines = ({
  storeUuid,
  detail,
  firstCategoryUuid,
}: UseExpenseLinesParams) => {
  const [lines, setLines] = React.useState<ExpenseLine[]>(() =>
    buildInitialLines(detail, firstCategoryUuid),
  );
  const [taxes, setTaxes] = React.useState<CatalogTax[]>([]);
  const [hasTaxError, setHasTaxError] = React.useState<boolean>(false);

  // La clave de cada línea sale de un contador en un `ref` y no de una variable
  // de módulo: con dos formularios abiertos las claves se pisarían entre sí.
  const nextKey = React.useRef(0);

  React.useEffect((): (() => void) => {
    let isActive = true;
    fetchTaxes(storeUuid)
      .then((list) => {
        if (isActive) setTaxes(list);
      })
      .catch(() => {
        if (isActive) setHasTaxError(true);
      });
    return (): void => {
      isActive = false;
    };
  }, [storeUuid]);

  const addLine = (): void => {
    nextKey.current += 1;
    const key = `l${nextKey.current}`;
    setLines((current) => [
      ...current,
      createBlankExpenseLine(key, firstCategoryUuid),
    ]);
  };

  const patchLine = (index: number, patch: Partial<ExpenseLine>): void =>
    setLines((current) =>
      current.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );

  const removeLine = (index: number): void =>
    setLines((current) => current.filter((_, i) => i !== index));

  return { lines, taxes, hasTaxError, addLine, patchLine, removeLine };
};
