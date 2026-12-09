import type { SaleDocument } from "@nicore/data";

import { formatDate } from "@/lib/fechas";

export type PrintFormat = "80mm" | "letter";

export const CONSUMER_LABEL = "Consumidor final";
export const CANCELLED_LABEL = "ANULADA";
export const FLAT_RATE_LEGEND = "Régimen de cuota fija: no traslada IVA";
export const EXEMPT_LABEL = "Exento / no gravado";
export const EXONERATED_LABEL = "Exonerado";
export const ZERO_RATED_LABEL = "Exportación (tasa 0 %)";

const DEFAULT_CURRENCY_SYMBOL = "C$";
const DEFAULT_CURRENCY_CODE = "NIO";

export const getDocumentTitle = (document: SaleDocument): string =>
  document.documentType === "INVOICE" ? "Factura" : "Ticket";

export const getPaymentTermLabel = (document: SaleDocument): string =>
  document.isCreditSale ? "Crédito" : "Contado";

export const getCurrencySymbol = (currencyCode: string): string =>
  currencyCode === DEFAULT_CURRENCY_CODE ? DEFAULT_CURRENCY_SYMBOL : currencyCode;

export const formatMoney = (value: number, currencyCode: string): string =>
  `${getCurrencySymbol(currencyCode)} ${value.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/** 0.15 -> "15%". */
export const formatRate = (rate: number): string =>
  `${(rate * 100).toLocaleString("es-NI", { maximumFractionDigits: 2 })}%`;

export const formatIssuedAt = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));

/** `null` si la factura no llevaba autorización. */
export const formatAuthorization = (document: SaleDocument): string | null => {
  if (!document.dgiAuthorizationNumber) return null;
  const date = document.dgiAuthorizationDate
    ? ` del ${formatDate(document.dgiAuthorizationDate)}`
    : "";
  return `Autorización DGI No. ${document.dgiAuthorizationNumber}${date}`;
};

export const shouldShowFlatRateLegend = (document: SaleDocument): boolean =>
  document.documentType === "INVOICE" &&
  !document.showsTaxBreakdown &&
  document.issuer.fiscalRegime === "CUOTA_FIJA";
