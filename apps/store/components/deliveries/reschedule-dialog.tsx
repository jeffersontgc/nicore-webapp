"use client";

import React from "react";
import type { DeliveryRow } from "@nicore/data";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  formatSchedule,
  inputToIso,
  isoToInput,
  nowForInput,
} from "@/lib/delivery-labels";

export interface RescheduleValues {
  scheduledAt: string;
  reason: string;
}

interface Props {
  delivery: DeliveryRow;
  onClose: () => void;
  onConfirm: (values: RescheduleValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/** Los atajos con los que se habla de verdad en el mostrador. */
const SHORTCUTS: Array<{ label: string; hours: number }> = [
  { label: "En 2 horas", hours: 2 },
  { label: "Esta tarde", hours: 6 },
  { label: "Mañana", hours: 24 },
];

const plus = (hours: number): string => {
  const when = new Date(Date.now() + hours * 3_600_000);
  const offset = when.getTimezoneOffset() * 60_000;
  return new Date(when.getTime() - offset).toISOString().slice(0, 16);
};

/**
 * Mover la fecha prometida.
 *
 * **Los atajos van primero.** En el mostrador se habla en "esta tarde" y
 * "mañana", no en fechas con hora; obligar a pelearse con un selector de fecha
 * y hora hace que nadie reprograme, y una entrega con la fecha vieja se queda
 * en la lista de atrasadas para siempre aunque el cliente ya haya aceptado otro
 * día.
 *
 * **El motivo es opcional pero se pide.** Queda en el historial, y es lo que
 * contesta "¿por qué no llegó el martes?" tres semanas después.
 */
const RescheduleDialog = ({
  delivery,
  onClose,
  onConfirm,
  isBusy,
  error,
}: Props) => {
  const { timeZone } = useStoreToday();
  const [when, setWhen] = React.useState<string>(
    delivery.scheduledAt ? isoToInput(delivery.scheduledAt) : nowForInput(),
  );
  const [reason, setReason] = React.useState<string>("");

  return (
    <Modal
      title="Cambiar la fecha"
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
            onClick={() =>
              onConfirm({
                scheduledAt: inputToIso(when),
                reason: reason.trim(),
              })
            }
            disabled={when.length === 0}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar la fecha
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

        <p className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-sm text-tenue">
          Ahora está prometida para{" "}
          <b className="font-semibold text-texto">
            {formatSchedule(delivery.scheduledAt, timeZone)}
          </b>
          .
        </p>

        <fieldset>
          <legend className={LABEL}>Se lo prometió</legend>
          <div className="grid grid-cols-3 gap-2">
            {SHORTCUTS.map((shortcut) => (
              <button
                key={shortcut.label}
                type="button"
                onClick={() => setWhen(plus(shortcut.hours))}
                className="h-12 rounded-campo border border-borde bg-superficie-2 px-2 text-sm font-semibold text-texto transition-colors hover:border-violeta hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                {shortcut.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="res-when" className={LABEL}>
            O una fecha y hora concretas
          </label>
          <input
            id="res-when"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className={`cifra ${FIELD}`}
          />
        </div>

        <div>
          <label htmlFor="res-reason" className={LABEL}>
            Por qué se mueve
          </label>
          <input
            id="res-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoComplete="off"
            placeholder="El cliente pidió que fuera por la tarde"
            className={FIELD}
          />
          <p className="mt-1.5 text-xs text-tenue">
            Queda en el historial. Es lo que contesta &laquo;¿por qué no llegó
            el martes?&raquo;.
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default RescheduleDialog;
