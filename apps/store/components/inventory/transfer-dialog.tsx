"use client";

import React from "react";
import type { InventoryStockRow as StockRow } from "@nicore/data";
import { ArrowRight, Trash2, TriangleAlert } from "lucide-react";

import VariantPicker from "@/components/inventory/variant-picker";
import Textarea from "@/components/ui/textarea";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { formatQuantity, toNumber } from "@/lib/inventory-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface TransferLine {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string;
  unit: string;
  /** Lo que hay en el origen. Se usa para avisar si se pide de más. */
  available: number;
  quantity: string;
}

interface Props {
  storeUuid: string;
  branches: Array<{ uuid: string; name: string }>;
  onClose: () => void;
  onSave: (values: {
    sourceBranchUuid: string;
    destinationBranchUuid: string;
    notes: string;
    lines: Array<{ variantUuid: string; quantity: number }>;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Armar un traslado.
 *
 * **Nace en borrador y no mueve nada.** Hasta que se envía, el traslado es una
 * intención: alguien escribió una lista y todavía no cargó la camioneta. Mover
 * el saldo al guardar haría que la mercadería desapareciera del origen mientras
 * sigue en el estante.
 *
 * Avisa cuando se pide más de lo que hay, pero **no lo bloquea**: la lista se
 * arma antes de ir a la bodega, y a veces se escribe lo que se quiere llevar
 * sabiendo que hay que reponer. El bloqueo real está al enviar, que es cuando
 * la mercadería tiene que existir de verdad.
 */
const TransferDialog = ({
  storeUuid,
  branches,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [sourceUuid, setSourceUuid] = React.useState<string>(
    branches[0]?.uuid ?? "",
  );
  const [destinationUuid, setDestinationUuid] = React.useState<string>(
    branches[1]?.uuid ?? "",
  );
  const [notes, setNotes] = React.useState<string>("");
  const [lines, setLines] = React.useState<TransferLine[]>([]);

  const sameBranch = sourceUuid === destinationUuid;
  const overStock = lines.filter(
    (line) => toNumber(line.quantity) > line.available,
  );

  const canSave =
    !sameBranch &&
    sourceUuid !== "" &&
    destinationUuid !== "" &&
    lines.length > 0 &&
    lines.every((line) => toNumber(line.quantity) > 0);

  const add = (row: StockRow): void => {
    setLines((current) => [
      ...current,
      {
        variantUuid: row.variantUuid,
        productName: row.productName,
        variantName: row.variantName,
        sku: row.sku,
        unit: row.unit,
        available: row.quantity,
        quantity: "",
      },
    ]);
  };

  return (
    <Modal
      title="Nuevo traslado"
      subtitle="Armá la lista. La mercadería se mueve cuando se envía, no ahora."
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            onClick={() =>
              onSave({
                sourceBranchUuid: sourceUuid,
                destinationBranchUuid: destinationUuid,
                notes: notes.trim(),
                lines: lines.map((line) => ({
                  variantUuid: line.variantUuid,
                  quantity: toNumber(line.quantity),
                })),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar el traslado
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div>
            <label htmlFor="transfer-source" className={LABEL}>
              Sale de
            </label>
            <select
              id="transfer-source"
              value={sourceUuid}
              onChange={(e) => {
                setSourceUuid(e.target.value);
                // Las líneas traen el saldo del origen: cambiarlo las invalida.
                setLines([]);
              }}
              className={FIELD}
            >
              {branches.map((branch) => (
                <option key={branch.uuid} value={branch.uuid}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>

          <ArrowRight
            size={18}
            aria-hidden="true"
            className="mb-3.5 hidden justify-self-center text-tenue sm:block"
          />

          <div>
            <label htmlFor="transfer-destination" className={LABEL}>
              Llega a
            </label>
            <select
              id="transfer-destination"
              value={destinationUuid}
              onChange={(e) => setDestinationUuid(e.target.value)}
              className={FIELD}
            >
              {branches.map((branch) => (
                <option key={branch.uuid} value={branch.uuid}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {sameBranch ? (
          <p
            role="alert"
            className="rounded-campo bg-error-suave px-3.5 py-2.5 text-[13px] font-medium text-error-texto"
          >
            El origen y el destino son la misma sucursal.
          </p>
        ) : null}

        <VariantPicker
          storeUuid={storeUuid}
          branchUuid={sourceUuid}
          chosen={lines.map((line) => line.variantUuid)}
          onPick={add}
          label="Agregar producto al traslado"
          placeholder="Buscá o escaneá lo que va en la camioneta…"
        />

        {lines.length > 0 ? (
          <div className="grid gap-2">
            <span className={LABEL}>Lo que se traslada</span>
            {lines.map((line) => {
              const quantity = toNumber(line.quantity);
              const tooMuch = quantity > line.available;

              return (
                <div
                  key={line.variantUuid}
                  className="grid grid-cols-[minmax(0,1fr)_110px_auto] items-center gap-2.5 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <TruncatedText className="text-[14.5px] font-medium text-texto">
                      {line.productName}
                      {line.variantName ? (
                        <span className="text-tenue"> · {line.variantName}</span>
                      ) : null}
                    </TruncatedText>
                    <p className="cifra truncate text-xs text-tenue">
                      hay {formatQuantity(line.available)} {line.unit}
                      {tooMuch ? (
                        <b className="ml-1.5 font-semibold text-aviso-texto">
                          se están pidiendo{" "}
                          {formatQuantity(quantity - line.available)} de más
                        </b>
                      ) : null}
                    </p>
                  </div>

                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={line.quantity}
                    onChange={(e) =>
                      setLines((current) =>
                        current.map((item) =>
                          item.variantUuid === line.variantUuid
                            ? { ...item, quantity: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="cuánto"
                    aria-label={`Cantidad de ${line.productName}`}
                    className={`cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border bg-superficie px-3 text-right text-[13px] max-sm:text-base pointer-coarse:text-base font-semibold text-texto placeholder:font-normal placeholder:text-tenue-2 focus:ring-3 focus:ring-violeta-suave focus:outline-hidden ${
                      tooMuch ? "border-aviso" : "border-borde focus:border-violeta"
                    }`}
                  />

                  <Button
                    type="button"
                    onClick={() =>
                      setLines((current) =>
                        current.filter(
                          (item) => item.variantUuid !== line.variantUuid,
                        ),
                      )
                    }
                    aria-label={`Quitar ${line.productName}`}
                    variant="dangerGhost"
                    size="md"
                    iconOnly
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </div>
              );
            })}

            {overStock.length > 0 ? (
              <p className="rounded-campo bg-aviso-suave px-3.5 py-2.5 text-[13px] font-medium text-aviso-texto">
                Se puede guardar así, pero al enviarlo va a fallar si para
                entonces sigue sin haber suficiente.
              </p>
            ) : null}
          </div>
        ) : null}

        <Textarea label="Nota (opcional)" id="transfer-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder="Quién lo lleva, cuándo sale…" />

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error-suave px-3.5 py-3 text-sm font-medium text-error-texto"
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
    </Modal>
  );
};

export default TransferDialog;
