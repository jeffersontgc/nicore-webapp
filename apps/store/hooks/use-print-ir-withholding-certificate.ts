import React from "react";
import {
  fetchIrWithholdingCertificate,
  type IrWithholdingCertificate,
} from "@nicore/data";

export interface CertificatePrintJob {
  /** Cambia en cada impresión: reimprimir remonta el portal. */
  id: number;
  certificate: IrWithholdingCertificate;
}

/**
 * Pide la constancia y deja un `job` listo para el portal de impresión.
 * El error queda en `error`; el job se descarta con `clearJob` (`afterprint`).
 */
export const usePrintIrWithholdingCertificate = (storeUuid: string) => {
  const [job, setJob] = React.useState<CertificatePrintJob | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const nextJobId = React.useRef<number>(0);

  const printCertificate = React.useCallback(
    async (uuid: string): Promise<void> => {
      setIsLoading(true);
      setError(null);
      try {
        const certificate = await fetchIrWithholdingCertificate(storeUuid, uuid);
        nextJobId.current += 1;
        setJob({ id: nextJobId.current, certificate });
      } catch (failure: unknown) {
        setError(
          failure instanceof Error
            ? failure.message
            : "No se pudo preparar la constancia.",
        );
      } finally {
        setIsLoading(false);
      }
    },
    [storeUuid],
  );

  const clearJob = React.useCallback((): void => setJob(null), []);

  return { job, isLoading, error, printCertificate, clearJob };
};
