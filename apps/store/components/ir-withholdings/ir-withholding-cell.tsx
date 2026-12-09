"use client";

import React from "react";
import type { IrWithholdingSummary } from "@nicore/data";

import IrWithholdingPrintButton from "@/components/ir-withholdings/ir-withholding-print-button";
import IrWithholdingVoidDialog from "@/components/ir-withholdings/ir-withholding-void-dialog";
import Button from "@/components/ui/button";
import Money from "@/components/ui/money";

interface IrWithholdingCellProps {
  storeUuid: string;
  /** La retención activa del documento; nula si no hay. */
  withholding: IrWithholdingSummary | null;
  /** Solo el dueño anula. */
  isOwner: boolean;
  onVoided: (message: string | null) => void;
}

/** Lo retenido de un documento, con imprimir la constancia y anular. */
const IrWithholdingCell = ({
  storeUuid,
  withholding,
  isOwner,
  onVoided,
}: IrWithholdingCellProps) => {
  const [isVoiding, setIsVoiding] = React.useState<boolean>(false);

  if (withholding === null) return <span className="text-tenue">—</span>;

  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className="cifra whitespace-nowrap font-semibold text-texto">
        <Money amount={withholding.amount} />
      </span>
      <span className="cifra text-xs text-tenue">{withholding.number}</span>
      <span className="flex flex-wrap items-center gap-1">
        <IrWithholdingPrintButton
          storeUuid={storeUuid}
          withholdingUuid={withholding.uuid}
          number={withholding.number}
        />
        {isOwner ? (
          <Button size="md" variant="ghost" onClick={() => setIsVoiding(true)}>
            Anular retención
          </Button>
        ) : null}
      </span>
      {isVoiding ? (
        <IrWithholdingVoidDialog
          storeUuid={storeUuid}
          withholding={withholding}
          onClose={() => setIsVoiding(false)}
          onVoided={(message) => {
            setIsVoiding(false);
            onVoided(message);
          }}
        />
      ) : null}
    </div>
  );
};

export default IrWithholdingCell;
