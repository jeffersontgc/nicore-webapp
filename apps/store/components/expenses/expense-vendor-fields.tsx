"use client";

import React from "react";
import type { SupplierOption } from "@nicore/data";
import { supplierName } from "@nicore/data";

import type { VendorDocumentValues } from "@/hooks/use-expense-vendor-document";

interface ExpenseVendorFieldsProps {
  values: VendorDocumentValues;
  /** El proveedor elegido: de su ficha se copian RUC y nombre si no se teclean. */
  supplier: SupplierOption | null;
  expenseDate: string;
  rucError: string | null;
  nameError: string | null;
  onChange: (patch: Partial<VendorDocumentValues>) => void;
}

const FIELD =
  "w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Los datos del emisor del documento, que son los que pide el anexo de crédito
 * fiscal: RUC, nombre y fecha del papel. Con proveedor registrado se copian de
 * su ficha; sin él (la luz, el agua, el teléfono) se teclean aquí.
 */
const ExpenseVendorFields = ({
  values,
  supplier,
  expenseDate,
  rucError,
  nameError,
  onChange,
}: ExpenseVendorFieldsProps) => (
  <fieldset className="space-y-3 rounded-campo border border-borde bg-superficie-2 p-3.5">
    <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
      Quién emite el documento
    </legend>

    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor="gas-vendor-ruc" className={LABEL}>
          RUC del emisor
        </label>
        <input
          id="gas-vendor-ruc"
          value={values.taxId}
          onChange={(e) => onChange({ taxId: e.target.value })}
          autoComplete="off"
          placeholder={supplier?.taxId ?? "Para el crédito fiscal"}
          aria-invalid={rucError ? true : undefined}
          aria-describedby={rucError ? "gas-vendor-ruc-error" : undefined}
          className={`cifra ${FIELD}`}
        />
        {rucError ? (
          <p
            id="gas-vendor-ruc-error"
            className="mt-1.5 text-sm font-medium text-error-texto"
          >
            {rucError}
          </p>
        ) : null}
      </div>
      <div>
        <label htmlFor="gas-vendor-name" className={LABEL}>
          Nombre o razón social
        </label>
        <input
          id="gas-vendor-name"
          value={values.name}
          onChange={(e) => onChange({ name: e.target.value })}
          autoComplete="off"
          maxLength={255}
          placeholder={supplier ? supplierName(supplier) : "Quién emitió el papel"}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "gas-vendor-name-error" : undefined}
          className={FIELD}
        />
        {nameError ? (
          <p
            id="gas-vendor-name-error"
            className="mt-1.5 text-sm font-medium text-error-texto"
          >
            {nameError}
          </p>
        ) : null}
      </div>
    </div>

    {supplier ? (
      <p className="text-xs text-tenue">
        Vacíos, se toman de la ficha del proveedor.
      </p>
    ) : null}

    <div className="sm:max-w-xs">
      <label htmlFor="gas-doc-date" className={LABEL}>
        Fecha del documento (si es otra)
      </label>
      <input
        id="gas-doc-date"
        type="date"
        value={values.documentDate}
        max={expenseDate || undefined}
        onChange={(e) => onChange({ documentDate: e.target.value })}
        className={`cifra ${FIELD}`}
      />
      <p className="mt-1.5 text-xs text-tenue">
        Vacía, es la misma fecha del gasto. No puede ser posterior a ella.
      </p>
    </div>
  </fieldset>
);

export default ExpenseVendorFields;
