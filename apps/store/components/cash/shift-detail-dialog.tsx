"use client";

import type { CashMovement, CashSessionSummary, CashShift } from "@nicore/data";

import ShiftSummary, { SummaryRow } from "@/components/cash/shift-summary";
import MovementBook from "@/components/cash/movement-book";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import {
  differenceLabel,
  formatDateTime,
  userName,
} from "@/lib/cash-labels";

interface Props {
  shift: CashShift;
  summary: CashSessionSummary | null;
  movements: CashMovement[] | null;
  onClose: () => void;
}

/**
 * Un turno pasado, entero.
 *
 * Lo que se busca al abrir un turno cerrado casi siempre es lo mismo: por qué
 * no cuadró. Por eso el cierre va **arriba** —contado, esperado, diferencia y
 * la nota que escribió el cajero— y el arqueo y el libro quedan debajo, para
 * quien necesite rastrear de dónde salió el número.
 */
const ShiftDetailDialog = ({ shift, summary, movements, onClose }: Props) => {
  const isClosed = shift.status === "CLOSED";
  const difference = Number(shift.differenceAmount ?? 0);
  const verdict = differenceLabel(difference);

  return (
    <Modal
      title={`Turno de ${userName(shift.openedByUser)}`}
      subtitle={`${shift.cashRegister?.name ?? "Caja"} · ${formatDateTime(shift.openedAt)}${
        shift.closedAt ? ` → ${formatDateTime(shift.closedAt)}` : ""
      }`}
      badge={
        <StatusChip
          tone={isClosed ? verdict.tone : "exito"}
          label={isClosed ? verdict.label : "Abierto"}
        />
      }
      size="lg"
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      <div className="space-y-5">
        {isClosed ? (
          <div>
            <span className="mb-2 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              El cierre
            </span>
            <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
              <SummaryRow
                label="Esperado"
                value={Number(shift.expectedAmount ?? 0)}
              />
              <SummaryRow
                label="Contado"
                value={Number(shift.countedAmount ?? 0)}
              />
              <div
                className={`flex items-baseline justify-between gap-3 px-3.5 py-3 ${
                  difference === 0
                    ? "bg-exito/10"
                    : difference < 0
                      ? "bg-error/10"
                      : "bg-aviso/10"
                }`}
              >
                <span
                  className={`text-sm font-semibold ${
                    difference === 0
                      ? "text-exito"
                      : difference < 0
                        ? "text-error"
                        : "text-aviso"
                  }`}
                >
                  {verdict.label}
                </span>
                <b
                  className={`cifra text-2xl font-bold tracking-tight ${
                    difference === 0
                      ? "text-exito"
                      : difference < 0
                        ? "text-error"
                        : "text-aviso"
                  }`}
                >
                  {difference > 0 ? "+ " : difference < 0 ? "− " : ""}
                  <Money amount={Math.abs(difference)} />
                </b>
              </div>
            </div>

            {shift.closingNotes ? (
              <p className="mt-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-[13.5px] text-tenue">
                <b className="font-semibold text-texto">Qué pasó:</b>{" "}
                {shift.closingNotes}
              </p>
            ) : null}
          </div>
        ) : null}

        {summary ? (
          <ShiftSummary summary={summary} />
        ) : (
          <div className="space-y-2" role="status" aria-live="polite">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-11 animate-pulse rounded-campo bg-superficie-2"
              />
            ))}
            <span className="sr-only">Cargando el arqueo…</span>
          </div>
        )}

        <div>
          <span className="mb-2 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            El libro de la gaveta
          </span>
          <div className="overflow-hidden rounded-campo border border-borde">
            {movements ? (
              <MovementBook movements={movements} />
            ) : (
              <div
                className="space-y-2 p-3"
                role="status"
                aria-live="polite"
              >
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-9 animate-pulse rounded-campo bg-superficie-2"
                  />
                ))}
                <span className="sr-only">Cargando el libro…</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ShiftDetailDialog;
