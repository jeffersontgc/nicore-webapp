"use client";

import { Printer } from "lucide-react";

import IrWithholdingCertificatePrint from "@/components/ir-withholdings/ir-withholding-certificate-print";
import PrintPortal from "@/components/print/print-portal";
import Button from "@/components/ui/button";
import { usePrintIrWithholdingCertificate } from "@/hooks/use-print-ir-withholding-certificate";

interface IrWithholdingPrintButtonProps {
  storeUuid: string;
  withholdingUuid: string;
  /** Para el nombre accesible: «Imprimir constancia RET-000012». */
  number: string;
}

/** Imprime la constancia; trae sus propios estados de carga y error. */
const IrWithholdingPrintButton = ({
  storeUuid,
  withholdingUuid,
  number,
}: IrWithholdingPrintButtonProps) => {
  const { job, isLoading, error, printCertificate, clearJob } =
    usePrintIrWithholdingCertificate(storeUuid);

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        loading={isLoading}
        loadingText="Preparando…"
        aria-label={`Imprimir constancia ${number}`}
        onClick={() => void printCertificate(withholdingUuid)}
      >
        <Printer size={15} aria-hidden="true" />
        Constancia
      </Button>
      {error ? (
        <span role="alert" className="text-xs font-medium text-error-texto">
          {error}
        </span>
      ) : null}
      {job ? (
        <PrintPortal key={job.id} format="letter" onDone={clearJob}>
          <IrWithholdingCertificatePrint certificate={job.certificate} />
        </PrintPortal>
      ) : null}
    </>
  );
};

export default IrWithholdingPrintButton;
