"use client";

import React from "react";
import { voidIrWithholding, type IrWithholdingSummary } from "@nicore/data";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import {
  isReasonValid,
  MIN_WITHHOLDING_REASON_LENGTH,
} from "@/lib/ir-withholding";

interface IrWithholdingVoidDialogProps {
  storeUuid: string;
  withholding: IrWithholdingSummary;
  onClose: () => void;
  /** Se llama tras anular, para que quien muestra el documento recargue. */
  onVoided: (message: string | null) => void;
}

const REASON_INPUT =
  "w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base";

/** Anular una retención con motivo. Solo la abre el dueño. */
const IrWithholdingVoidDialog = ({
  storeUuid,
  withholding,
  onClose,
  onVoided,
}: IrWithholdingVoidDialogProps) => {
  const [reason, setReason] = React.useState<string>("");
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleConfirm = async (): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      const result = await voidIrWithholding({
        storeUuid,
        uuid: withholding.uuid,
        reason: reason.trim(),
      });
      onVoided(result.message);
    } catch (failure: unknown) {
      setError(
        failure instanceof Error
          ? failure.message
          : "No se pudo anular la retención.",
      );
      setIsBusy(false);
    }
  };

  return (
    <Modal
      title={`Anular ${withholding.number}`}
      subtitle="La constancia conserva su número y queda marcada como anulada."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() => void handleConfirm()}
            disabled={!isReasonValid(reason)}
            loading={isBusy}
            loadingText="Anulando…"
          >
            Anular la retención
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-[13.5px] text-tenue">
          Se devuelve{" "}
          <b className="cifra font-semibold text-texto">
            <Money amount={withholding.amount} />
          </b>{" "}
          a lo que se le debe al proveedor.
        </p>
        <div>
          <label
            htmlFor="void-withholding-reason"
            className="mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
          >
            Por qué se anula
          </label>
          <input
            id="void-withholding-reason"
            type="text"
            autoComplete="off"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={REASON_INPUT}
          />
          <p className="mt-1.5 text-xs text-tenue">
            Mínimo {MIN_WITHHOLDING_REASON_LENGTH} caracteres.
          </p>
        </div>
        {error ? <ErrorNote message={error} /> : null}
      </div>
    </Modal>
  );
};

export default IrWithholdingVoidDialog;
