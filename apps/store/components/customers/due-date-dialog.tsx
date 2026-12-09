"use client";

import React from "react";
import type { CustomerStatementRow } from "@nicore/data";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { useStoreToday } from "@/hooks/use-store-today";
import { formatDate, formatDateTime } from "@/lib/customer-labels";

export interface DueDateValues {
  dueDate?: string;
  days?: number;
}

interface Props {
  customerName: string;
  charge: CustomerStatementRow;
  onClose: () => void;
  onSave: (values: DueDateValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

const SHORTCUTS = [
  { days: 7, label: "En una semana" },
  { days: 15, label: "A la quincena" },
  { days: 30, label: "En un mes" },
];

/**
 * Cuándo se espera el pago de un fiado.
 *
 * **Los atajos van primero y la fecha exacta después** porque en el mostrador
 * se habla en plazos, no en fechas: "a la quincena", "el sábado". Obligar a
 * abrir un calendario para eso hace que nadie ponga fecha, y sin fecha hay
 * deudores pero no morosos.
 *
 * La fecha es opcional a propósito, así que también se puede quitar: en la
 * pulpería el plazo real es "cuando cobre", y forzar uno inventado llenaría la
 * lista de cobranza de vencidos falsos.
 */
const DueDateDialog = ({
  customerName,
  charge,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const { today } = useStoreToday();
  const [exact, setExact] = React.useState<string>(
    charge.dueDate ? charge.dueDate.slice(0, 10) : "",
  );

  return (
    <Modal
      title="Cuándo lo paga"
      subtitle={customerName}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          {charge.dueDate ? (
            <Button
              variant="ghost"
              onClick={() => onSave({})}
              disabled={isBusy}
            >
              Quitar la fecha
            </Button>
          ) : null}
          <Button
            onClick={() => onSave({ dueDate: exact })}
            disabled={exact.length === 0}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar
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

        <div className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5">
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-tenue">
              Fiado del {formatDateTime(charge.createdAt)}
            </span>
            <b className="cifra font-semibold text-texto">
              <Money amount={charge.amount} />
            </b>
          </p>
          {charge.dueDate ? (
            <p className="mt-1 text-xs text-tenue">
              Ahora vence el {formatDate(charge.dueDate)}.
            </p>
          ) : (
            <p className="mt-1 text-xs text-tenue">Todavía no tiene fecha.</p>
          )}
        </div>

        <fieldset>
          <legend className={LABEL}>Se lo prometió</legend>
          <div className="grid grid-cols-3 gap-2">
            {SHORTCUTS.map((shortcut) => (
              <button
                key={shortcut.days}
                type="button"
                disabled={isBusy}
                onClick={() => onSave({ days: shortcut.days })}
                className="h-12 rounded-campo border border-borde bg-superficie-2 px-2 text-sm font-semibold text-texto transition-colors hover:border-violeta hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:opacity-50"
              >
                {shortcut.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-tenue">
            Se cuentan desde el día en que se fió, no desde hoy.
          </p>
        </fieldset>

        <div>
          <label htmlFor="dd-exact" className={LABEL}>
            O una fecha concreta
          </label>
          <input
            id="dd-exact"
            type="date"
            value={exact}
            min={today()}
            onChange={(e) => setExact(e.target.value)}
            className={`cifra ${FIELD}`}
          />
        </div>
      </div>
    </Modal>
  );
};

export default DueDateDialog;
