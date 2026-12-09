import React from "react";
import type { SaleDocument } from "@nicore/data";

import { formatQuantity } from "@/lib/pos-visual";
import {
  CANCELLED_LABEL,
  CONSUMER_LABEL,
  EXEMPT_LABEL,
  EXONERATED_LABEL,
  ZERO_RATED_LABEL,
  FLAT_RATE_LEGEND,
  formatAuthorization,
  formatIssuedAt,
  formatMoney,
  formatRate,
  getDocumentTitle,
  getPaymentTermLabel,
  shouldShowFlatRateLegend,
  type PrintFormat,
} from "@/components/sale-document/sale-document-print.helpers";

interface SaleDocumentPrintProps {
  document: SaleDocument;
  format: PrintFormat;
}

interface TotalRowProps {
  label: string;
  value: string;
  isStrong?: boolean;
}

const TotalRow = ({ label, value, isStrong = false }: TotalRowProps) => (
  <div className={`flex justify-between gap-3 ${isStrong ? "font-bold" : ""}`}>
    <span>{label}</span>
    <span>{value}</span>
  </div>
);

/**
 * Comprobante en papel. Va sin colores de tema: el papel no tiene modo oscuro
 * y globals.css lo fuerza a negro sobre blanco al imprimir.
 */
const SaleDocumentPrint = ({ document, format }: SaleDocumentPrintProps) => {
  const money = (value: number): string =>
    formatMoney(value, document.currencyCode);
  const authorization = formatAuthorization(document);
  const isNarrow = format === "80mm";
  const { issuer } = document;

  return (
    <div
      className={`font-mono leading-snug ${isNarrow ? "text-[11px]" : "text-[13px]"}`}
    >
      <header className="text-center">
        <p className="text-[1.15em] font-bold">
          {issuer.legalName ?? issuer.tradeName}
        </p>
        {issuer.legalName ? <p>{issuer.tradeName}</p> : null}
        {issuer.taxId ? <p>RUC: {issuer.taxId}</p> : null}
        <p>{issuer.branchName}</p>
        {issuer.address ? <p>{issuer.address}</p> : null}
        {issuer.phone ? <p>Tel. {issuer.phone}</p> : null}
      </header>

      <div className="my-2 border-y border-dashed py-2 text-center">
        <p className="text-[1.2em] font-bold">
          {getDocumentTitle(document)} No. {document.saleNumber}
        </p>
        {document.isCancelled ? (
          <p className="text-[1.6em] font-bold">{CANCELLED_LABEL}</p>
        ) : null}
        <p>{formatIssuedAt(document.issuedAt)}</p>
        <p>{getPaymentTermLabel(document)}</p>
      </div>

      <div className="mb-2">
        <p>Cliente: {document.customerName ?? CONSUMER_LABEL}</p>
        {document.customerTaxId ? <p>RUC: {document.customerTaxId}</p> : null}
        {document.sellerName ? <p>Atendió: {document.sellerName}</p> : null}
      </div>

      <table className="w-full border-y border-dashed">
        <thead>
          <tr className="text-left">
            <th className="py-1 font-semibold">Descripción</th>
            <th className="py-1 text-right font-semibold">Cant.</th>
            <th className="py-1 text-right font-semibold">
              {document.showsTaxBreakdown ? "Importe sin IVA" : "Importe"}
            </th>
          </tr>
        </thead>
        <tbody>
          {document.lines.map((line, index) => (
            <tr key={`${line.sku ?? line.description}-${index}`} className="align-top">
              <td className="py-0.5 pr-2">
                {line.description}
                <br />
                <span className="opacity-80">
                  {money(line.unitPrice)} c/u
                </span>
              </td>
              <td className="py-0.5 text-right">
                {formatQuantity(line.quantity)}
              </td>
              <td className="py-0.5 text-right">
                {money(document.showsTaxBreakdown ? line.subtotal : line.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-2 space-y-0.5">
        {document.discountTotal > 0 ? (
          <TotalRow
            label="Descuento aplicado (ya incluido)"
            value={money(document.discountTotal)}
          />
        ) : null}
        <TotalRow
          label={document.showsTaxBreakdown ? "Subtotal sin IVA" : "Subtotal"}
          value={money(document.subtotal)}
        />
        {document.showsTaxBreakdown ? (
          <>
            <TotalRow label="Base gravada" value={money(document.taxableBase)} />
            {document.exemptBase > 0 ? (
              <TotalRow label={EXEMPT_LABEL} value={money(document.exemptBase)} />
            ) : null}
            {document.exoneratedBase > 0 ? (
              <TotalRow
                label={EXONERATED_LABEL}
                value={money(document.exoneratedBase)}
              />
            ) : null}
            {document.zeroRatedBase > 0 ? (
              <TotalRow
                label={ZERO_RATED_LABEL}
                value={money(document.zeroRatedBase)}
              />
            ) : null}
            {document.taxes.map((tax) => (
              <TotalRow
                key={`${tax.name}-${tax.rate}`}
                label={`${tax.name} ${formatRate(tax.rate)}`}
                value={money(tax.amount)}
              />
            ))}
          </>
        ) : null}
        <TotalRow label="TOTAL" value={money(document.total)} isStrong />
      </div>

      <div className="mt-2 space-y-0.5 border-t border-dashed pt-2">
        {document.payments.map((payment, index) => (
          <TotalRow
            key={`${payment.methodName}-${index}`}
            label={payment.methodName}
            value={money(payment.amount)}
          />
        ))}
        {document.changeTotal > 0 ? (
          <TotalRow label="Vuelto" value={money(document.changeTotal)} />
        ) : null}
        {document.creditAmount > 0 ? (
          <TotalRow label="A crédito" value={money(document.creditAmount)} />
        ) : null}
      </div>

      {shouldShowFlatRateLegend(document) ? (
        <p className="mt-2 text-center">{FLAT_RATE_LEGEND}</p>
      ) : null}
      {authorization ? (
        <p className="mt-3 text-right text-[0.9em]">{authorization}</p>
      ) : null}
    </div>
  );
};

export default SaleDocumentPrint;
