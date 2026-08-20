"use client";

import React from "react";
import type { DocumentLine, TransferRow } from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { formatQuantity, toNumber } from "@/lib/inventory-labels";

interface Props {
  transfer: TransferRow;
  lines: DocumentLine[] | null;
  onClose: () => void;
  onConfirm: (values: {
    lines: Array<{ variantUuid: string; receivedQuantity: number }>;
    notes: string;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

/**
 * Recibir un traslado.
 *
 * **Viene todo preparado con lo que se envió**, porque el caso corriente es que
 * llegue completo y hacer teclear treinta líneas iguales solo entrena a teclear
 * sin mirar. Lo que hay que corregir es la excepción, y para eso está el campo.
 *
 * **Lo que falta no vuelve al origen.** Se perdió en el camino, y el libro tiene
 * que decir eso: queda como una salida del origen sin entrada en el destino, que
 * es exactamente lo que pasó.
 */
const ReceiveDialog = ({
  transfer,
  lines,
  onClose,
  onConfirm,
  isBusy,
  error,
}: Props) => {
  const [received, setReceived] = React.useState<Record<string, string>>({});
  const [notes, setNotes] = React.useState<string>("");

  const valueOf = (line: DocumentLine): string =>
    received[line.variantUuid] ?? String(line.actual);

  const missing = (lines ?? []).filter(
    (line) => toNumber(valueOf(line)) < line.actual,
  );
  const overShipped = (lines ?? []).filter(
    (line) => toNumber(valueOf(line)) > line.actual,
  );

  return (
    <Modal
      title={`Recibir ${transfer.transferNumber}`}
      subtitle={`De ${transfer.sourceBranchName} a ${transfer.destinationBranchName}`}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onConfirm({
                lines: (lines ?? []).map((line) => ({
                  variantUuid: line.variantUuid,
                  receivedQuantity: toNumber(valueOf(line)),
                })),
                notes: notes.trim(),
              })
            }
            disabled={lines === null || overShipped.length > 0}
            loading={isBusy}
            loadingText="Recibiendo…"
          >
            Confirmar lo que llegó
          </Button>
        </>
      }
    >
      {lines === null ? (
        <div className="space-y-2" role="status" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-12 animate-pulse rounded-campo bg-superficie-2"
            />
          ))}
          <span className="sr-only">Cargando el traslado…</span>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13.5px] text-tenue">
            Viene puesto lo que se envió. Cambiá solo lo que llegó distinto.
          </p>

          <div className="grid gap-2">
            {lines.map((line) => {
              const value = valueOf(line);
              const quantity = toNumber(value);
              const short = quantity < line.actual;
              const over = quantity > line.actual;

              return (
                <div
                  key={line.variantUuid}
                  className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2.5 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-medium text-texto">
                      {line.productName}
                    </p>
                    <p className="cifra truncate text-xs text-tenue">
                      se enviaron {formatQuantity(line.actual)} {line.unit}
                      {short ? (
                        <b className="ml-1.5 font-semibold text-error">
                          faltan {formatQuantity(line.actual - quantity)}
                        </b>
                      ) : null}
                      {over ? (
                        <b className="ml-1.5 font-semibold text-error">
                          no puede llegar más de lo que salió
                        </b>
                      ) : null}
                    </p>
                  </div>

                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={value}
                    onChange={(e) =>
                      setReceived((current) => ({
                        ...current,
                        [line.variantUuid]: e.target.value,
                      }))
                    }
                    aria-label={`Recibido de ${line.productName}`}
                    className={`cifra h-11 w-full rounded-campo border bg-superficie px-3 text-right text-base font-semibold text-texto focus:outline-2 focus:outline-offset-0 focus:outline-violeta ${
                      over
                        ? "border-error"
                        : short
                          ? "border-aviso"
                          : "border-borde focus:border-violeta"
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {missing.length > 0 && overShipped.length === 0 ? (
            <p className="rounded-campo bg-aviso/12 px-3.5 py-3 text-[13px] font-medium text-aviso">
              Falta mercadería en {missing.length}{" "}
              {missing.length === 1 ? "producto" : "productos"}. Lo que no llegó
              no vuelve al origen: queda registrado como pérdida en el camino.
            </p>
          ) : null}

          <div>
            <label
              htmlFor="receive-notes"
              className="mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
            >
              Nota (opcional)
            </label>
            <textarea
              id="receive-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
              placeholder="Qué pasó con lo que faltó…"
              className="min-h-[72px] w-full resize-y rounded-campo border border-borde bg-superficie-2 px-3.5 py-3 text-[15px] text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-3.5 py-3 text-sm font-medium text-error"
            >
              <TriangleAlert
                size={17}
                aria-hidden="true"
                className="mt-px shrink-0"
              />
              {error}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
};

export default ReceiveDialog;
