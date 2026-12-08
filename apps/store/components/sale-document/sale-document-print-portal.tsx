"use client";

import React from "react";
import { createPortal } from "react-dom";
import type { SaleDocument } from "@nicore/data";

import SaleDocumentPrint from "@/components/sale-document/sale-document-print";
import type { PrintFormat } from "@/components/sale-document/sale-document-print.helpers";

export const PRINT_CONTAINER_ID = "sale-document-print";

interface SaleDocumentPrintPortalProps {
  document: SaleDocument;
  format: PrintFormat;
  onDone: () => void;
}

/**
 * Monta el comprobante en `document.body` y abre el diálogo de impresión.
 * El CSS de impresión (globals.css) oculta el resto de la página. Funciona
 * igual en el navegador y en Tauri/WebView2: imprime con el driver del sistema.
 */
const SaleDocumentPrintPortal = ({
  document: saleDocument,
  format,
  onDone,
}: SaleDocumentPrintPortalProps) => {
  // El padre pasa una flecha nueva en cada render; la ref evita que el efecto
  // se reinicie (y vuelva a imprimir) por eso.
  const onDoneRef = React.useRef<() => void>(onDone);
  React.useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  React.useEffect((): (() => void) => {
    const handleAfterPrint = (): void => onDoneRef.current();
    window.addEventListener("afterprint", handleAfterPrint);
    // Un tick para que el portal ya esté pintado cuando se abra el diálogo.
    const timerId = window.setTimeout(() => window.print(), 50);
    return (): void => {
      window.clearTimeout(timerId);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
    // El padre remonta el portal con `key` por trabajo: se imprime una vez.
  }, []);

  return createPortal(
    <div id={PRINT_CONTAINER_ID} data-format={format}>
      <SaleDocumentPrint document={saleDocument} format={format} />
    </div>,
    window.document.body,
  );
};

export default SaleDocumentPrintPortal;
