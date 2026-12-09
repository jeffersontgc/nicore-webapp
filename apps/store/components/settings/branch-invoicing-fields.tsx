"use client";

import React from "react";

import {
  INVOICE_SERIES_MAX_LENGTH,
  type InvoicingFieldErrors,
} from "@/hooks/use-branch-invoicing-form";
import TextField from "@/components/ui/text-field";

interface BranchInvoicingFieldsProps {
  series: string;
  authorizationNumber: string;
  authorizationDate: string;
  errors: InvoicingFieldErrors;
  onSeriesChange: (value: string) => void;
  onAuthorizationNumberChange: (value: string) => void;
  onAuthorizationDateChange: (value: string) => void;
}

/** Sección «Facturación DGI» del diálogo de sucursal (solo en edición). */
const BranchInvoicingFields = ({
  series,
  authorizationNumber,
  authorizationDate,
  errors,
  onSeriesChange,
  onAuthorizationNumberChange,
  onAuthorizationDateChange,
}: BranchInvoicingFieldsProps) => (
  <fieldset className="space-y-4 rounded-campo border border-borde p-4">
    <legend className="px-1 text-sm font-semibold text-texto">
      Facturación DGI
    </legend>

    <TextField
      label="Serie de facturación"
      value={series}
      maxLength={INVOICE_SERIES_MAX_LENGTH}
      onChange={(e) => onSeriesChange(e.target.value.toUpperCase())}
      placeholder="A"
      error={errors.series}
      helper="La serie no se puede cambiar después de emitir la primera factura."
    />

    <TextField
      label="Número de autorización DGI (opcional)"
      value={authorizationNumber}
      maxLength={50}
      onChange={(e) => onAuthorizationNumberChange(e.target.value)}
    />

    <TextField
      label="Fecha de autorización"
      type="date"
      value={authorizationDate}
      onChange={(e) => onAuthorizationDateChange(e.target.value)}
      error={errors.authorizationDate}
      helper="Va junto con el número de autorización."
    />
  </fieldset>
);

export default BranchInvoicingFields;
