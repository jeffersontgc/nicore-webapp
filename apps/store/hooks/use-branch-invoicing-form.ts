import React from "react";
import type { Branch, UpdateBranchInput } from "@nicore/data";

export const INVOICE_SERIES_MAX_LENGTH = 5;

type InvoicingPatch = Pick<
  UpdateBranchInput,
  "invoiceSeries" | "dgiAuthorizationNumber" | "dgiAuthorizationDate"
>;

export interface InvoicingFieldErrors {
  series?: string;
  authorizationDate?: string;
}

const SERIES_ERROR_PATTERN = /serie/i;
const DATE_ERROR_PATTERN = /fecha de autorizaci/i;

/**
 * Reparte el mensaje del servidor entre los campos de facturación.
 * Devuelve `null` si el mensaje no es de estos campos.
 */
export const mapInvoicingError = (
  message: string,
): InvoicingFieldErrors | null => {
  if (DATE_ERROR_PATTERN.test(message)) return { authorizationDate: message };
  if (SERIES_ERROR_PATTERN.test(message)) return { series: message };
  return null;
};

/**
 * Estado del formulario de facturación DGI de una sucursal.
 * `buildPatch` solo incluye lo que cambió: el backend distingue "no tocar"
 * de "quitar", y reenviar la serie intacta no aporta nada.
 */
export const useBranchInvoicingForm = (branch?: Branch) => {
  const initialSeries = branch?.invoiceSeries ?? "";
  const initialNumber = branch?.dgiAuthorizationNumber ?? "";
  const initialDate = branch?.dgiAuthorizationDate ?? "";

  const [series, setSeries] = React.useState<string>(initialSeries);
  const [authorizationNumber, setAuthorizationNumber] =
    React.useState<string>(initialNumber);
  const [authorizationDate, setAuthorizationDate] =
    React.useState<string>(initialDate);

  const buildPatch = (): InvoicingPatch => {
    const patch: InvoicingPatch = {};
    const normalizedSeries = series.trim().toUpperCase();
    if (normalizedSeries !== initialSeries) patch.invoiceSeries = normalizedSeries;
    if (authorizationNumber.trim() !== initialNumber) {
      patch.dgiAuthorizationNumber = authorizationNumber.trim();
    }
    if (authorizationDate !== initialDate) {
      patch.dgiAuthorizationDate = authorizationDate || null;
    }
    return patch;
  };

  return {
    series,
    setSeries,
    authorizationNumber,
    setAuthorizationNumber,
    authorizationDate,
    setAuthorizationDate,
    buildPatch,
  };
};
