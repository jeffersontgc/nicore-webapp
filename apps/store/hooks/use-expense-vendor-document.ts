"use client";

import React from "react";
import type { ExpenseDetail } from "@nicore/data";

export interface VendorDocumentValues {
  /** Fecha del papel si es distinta de la del gasto; `""` = la misma. */
  documentDate: string;
  taxId: string;
  name: string;
}

const DATE_LENGTH = 10;

const buildInitialValues = (detail: ExpenseDetail | null): VendorDocumentValues => {
  if (!detail) return { documentDate: "", taxId: "", name: "" };
  const { expense } = detail;
  const documentDate = expense.vendorDocumentDate.slice(0, DATE_LENGTH);
  const expenseDate = expense.expenseDate.slice(0, DATE_LENGTH);
  return {
    documentDate: documentDate === expenseDate ? "" : documentDate,
    taxId: expense.vendorTaxId ?? "",
    name: expense.vendorName ?? "",
  };
};

/** Fecha, RUC y nombre del emisor del documento. */
export const useExpenseVendorDocument = (detail: ExpenseDetail | null) => {
  const [values, setValues] = React.useState<VendorDocumentValues>(() =>
    buildInitialValues(detail),
  );

  const patchValues = (patch: Partial<VendorDocumentValues>): void =>
    setValues((current) => ({ ...current, ...patch }));

  return { values, patchValues };
};
