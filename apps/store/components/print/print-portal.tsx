"use client";

import React from "react";
import { createPortal } from "react-dom";

import type { PrintFormat } from "@/components/sale-document/sale-document-print.helpers";

/** El CSS de impresión (globals.css) deja visible solo este contenedor. */
const PRINT_CONTAINER_ID = "sale-document-print";

interface PrintPortalProps {
  format: PrintFormat;
  children: React.ReactNode;
  onDone: () => void;
}

/**
 * Monta `children` en `document.body` y abre el diálogo de impresión.
 * Funciona igual en el navegador y en Tauri/WebView2: imprime con el driver del
 * sistema.
 */
const PrintPortal = ({ format, children, onDone }: PrintPortalProps) => {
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
      {children}
    </div>,
    window.document.body,
  );
};

export default PrintPortal;
