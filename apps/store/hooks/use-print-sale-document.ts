import React from "react";
import { fetchSaleDocument, type SaleDocument } from "@nicore/data";

import type { PrintFormat } from "@/components/sale-document/sale-document-print.helpers";

export interface PrintJob {
  /** Cambia en cada impresión: reimprimir la misma venta vuelve a montar el portal. */
  id: number;
  document: SaleDocument;
  format: PrintFormat;
}

/**
 * Pide el comprobante y deja un `job` listo para el portal de impresión.
 * Los errores se avisan por `onError`; el job se descarta con `clearJob`
 * (el portal lo llama en `afterprint`).
 */
export const usePrintSaleDocument = (
  storeUuid: string | null,
  onError: (message: string) => void,
) => {
  const [job, setJob] = React.useState<PrintJob | null>(null);
  const nextJobId = React.useRef<number>(0);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  const printSale = React.useCallback(
    async (uuid: string, format: PrintFormat): Promise<void> => {
      if (!storeUuid) return;
      setIsLoading(true);
      try {
        const document = await fetchSaleDocument(storeUuid, uuid);
        nextJobId.current += 1;
        setJob({ id: nextJobId.current, document, format });
      } catch (failure: unknown) {
        onError(
          failure instanceof Error
            ? failure.message
            : "No se pudo preparar el comprobante.",
        );
      } finally {
        setIsLoading(false);
      }
    },
    [storeUuid, onError],
  );

  const clearJob = React.useCallback((): void => setJob(null), []);

  return { job, isLoading, printSale, clearJob };
};
