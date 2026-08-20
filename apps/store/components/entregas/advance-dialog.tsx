"use client";

import React from "react";
import type { DeliveryRow, DeliveryStatus } from "@nicore/data";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { ADVANCE_LABEL, DELIVERY_STATUS } from "@/lib/delivery-labels";

interface Props {
  delivery: DeliveryRow;
  target: DeliveryStatus;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isBusy: boolean;
  error: string | null;
}

/** Los pasos que no se pueden dar sin explicar. */
const NEEDS_REASON: DeliveryStatus[] = ["FAILED", "CANCELLED", "RETURNED"];

/** Qué se pregunta en cada uno, para no pedir "el motivo" a secas. */
const PROMPT: Partial<Record<DeliveryStatus, string>> = {
  FAILED: "Qué pasó",
  CANCELLED: "Por qué se cancela",
  RETURNED: "Por qué la devolvieron",
};

const PLACEHOLDER: Partial<Record<DeliveryStatus, string>> = {
  FAILED: "No había nadie en la casa",
  CANCELLED: "El cliente ya no lo quiere",
  RETURNED: "No era el producto que pidió",
};

/**
 * Confirmar un paso del recorrido.
 *
 * Los pasos que salen bien no abren este diálogo: preparar, alistar, salir y
 * entregar se dan de un toque desde la fila, porque son el trabajo del día y
 * meter una confirmación en medio de cuarenta entregas es meter cuarenta
 * confirmaciones.
 *
 * **Los que salen mal sí.** Fallar, cancelar y devolver exigen decir qué pasó,
 * y lo exige el servidor: es lo único que permite arreglarlo la próxima vez y
 * lo único que se puede contestar cuando el cliente reclama tres días después.
 * La pregunta se hace distinta según el paso, porque "el motivo" a secas se
 * contesta con "varios".
 */
const AdvanceDialog = ({
  delivery,
  target,
  onClose,
  onConfirm,
  isBusy,
  error,
}: Props) => {
  const [reason, setReason] = React.useState<string>("");

  const needsReason = NEEDS_REASON.includes(target);
  const canConfirm = !needsReason || reason.trim().length >= 4;
  const chip = DELIVERY_STATUS[target];

  return (
    <Modal
      title={ADVANCE_LABEL[target]}
      subtitle={`${delivery.deliveryNumber}${
        delivery.recipientName ? ` · ${delivery.recipientName}` : ""
      }`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            variant={needsReason ? "danger" : "primary"}
            onClick={() => onConfirm(reason.trim())}
            disabled={!canConfirm}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {ADVANCE_LABEL[target]}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm font-medium text-error"
          >
            {error}
          </p>
        ) : null}

        <p className="text-sm text-tenue">
          La entrega pasa de{" "}
          <b className="font-semibold text-texto">
            {DELIVERY_STATUS[delivery.status].label.toLowerCase()}
          </b>{" "}
          a{" "}
          <b
            className={`font-semibold ${
              chip.tone === "error"
                ? "text-error"
                : chip.tone === "exito"
                  ? "text-exito"
                  : "text-texto"
            }`}
          >
            {chip.label.toLowerCase()}
          </b>
          .
        </p>

        {needsReason ? (
          <div>
            <label
              htmlFor="adv-reason"
              className="mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
            >
              {PROMPT[target] ?? "Qué pasó"}
            </label>
            <textarea
              id="adv-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              autoFocus
              placeholder={PLACEHOLDER[target]}
              className="w-full rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
            <p className="mt-1.5 text-xs text-tenue">
              Queda en el historial de la entrega. Es lo que se lee cuando el
              cliente llama a preguntar.
            </p>
          </div>
        ) : null}

        {target === "FAILED" ? (
          <p className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
            Fallar no cierra la entrega: se puede volver a mandar sin crear otra.
          </p>
        ) : null}

        {target === "DELIVERED" && delivery.paymentStatus === "COD" ? (
          <p className="rounded-campo border border-aviso/30 bg-aviso/10 px-3.5 py-2.5 text-[13px] font-medium text-aviso">
            Es contra entrega. Después de marcarla hay que registrar el cobro,
            que es lo que mete la plata en la caja.
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default AdvanceDialog;
