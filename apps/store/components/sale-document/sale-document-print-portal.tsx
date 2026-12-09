"use client";

import type { SaleDocument } from "@nicore/data";

import PrintPortal from "@/components/print/print-portal";
import SaleDocumentPrint from "@/components/sale-document/sale-document-print";
import type { PrintFormat } from "@/components/sale-document/sale-document-print.helpers";

interface SaleDocumentPrintPortalProps {
  document: SaleDocument;
  format: PrintFormat;
  onDone: () => void;
}

/** Imprime el comprobante de venta con el portal de impresión compartido. */
const SaleDocumentPrintPortal = ({
  document: saleDocument,
  format,
  onDone,
}: SaleDocumentPrintPortalProps) => (
  <PrintPortal format={format} onDone={onDone}>
    <SaleDocumentPrint document={saleDocument} format={format} />
  </PrintPortal>
);

export default SaleDocumentPrintPortal;
