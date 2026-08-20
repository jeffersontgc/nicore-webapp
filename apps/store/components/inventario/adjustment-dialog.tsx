"use client";

import React from "react";
import type { InventoryStockRow as StockRow } from "@nicore/data";
import { Trash2, TriangleAlert } from "lucide-react";

import VariantPicker from "@/components/inventario/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { formatQuantity, toNumber } from "@/lib/inventory-labels";

/** Una línea del conteo mientras se escribe. */
interface CountLine {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string;
  unit: string;
  /** Lo que dice el sistema **ahora**. Solo informativo: el servidor relee. */
  systemQuantity: number;
  counted: string;
}

interface Props {
  storeUuid: string;
  branches: Array<{ uuid: string; name: string }>;
  onClose: () => void;
  onSave: (values: {
    branchUuid: string;
    reason: string;
    notes: string;
    lines: Array<{ variantUuid: string; countedQuantity: number }>;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

const REASONS = [
  "Conteo de rutina",
  "Mercadería dañada",
  "Producto vencido",
  "Robo o pérdida",
  "Error de carga",
];

/**
 * El conteo físico.
 *
 * **Se escribe lo contado, no la diferencia.** Nadie cuenta un estante y
 * calcula de cabeza cuánto sobra o falta; se cuenta "hay siete" y el sistema
 * saca la resta. Además, mandar la diferencia sería incorrecto: entre que se
 * abre la pantalla y se guarda pueden haberse vendido dos, y la resta se
 * aplicaría sobre un saldo que ya cambió. El servidor recalcula contra el saldo
 * que bloquea al guardar.
 *
 * Por eso lo que se ve en "el sistema dice" es **informativo**, y se dice que
 * lo es: es la foto de hace un momento, no el número contra el que se va a
 * corregir.
 *
 * **El motivo es obligatorio.** Un ajuste sin motivo es mercadería que aparece
 * o desaparece sin explicación, y es justo el asiento por el que se tapa un
 * faltante.
 */
const AdjustmentDialog = ({
  storeUuid,
  branches,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [branchUuid, setBranchUuid] = React.useState<string>(
    branches[0]?.uuid ?? "",
  );
  const [reason, setReason] = React.useState<string>(REASONS[0]);
  const [notes, setNotes] = React.useState<string>("");
  const [lines, setLines] = React.useState<CountLine[]>([]);

  const add = (row: StockRow): void => {
    setLines((current) => [
      ...current,
      {
        variantUuid: row.variantUuid,
        productName: row.productName,
        variantName: row.variantName,
        sku: row.sku,
        unit: row.unit,
        systemQuantity: row.quantity,
        counted: "",
      },
    ]);
  };

  const canSave =
    branchUuid !== "" &&
    reason.trim().length >= 4 &&
    lines.length > 0 &&
    lines.every((line) => line.counted.trim() !== "");

  return (
    <Modal
      title="Contar el estante"
      subtitle="Escribí lo que hay de verdad. El sistema saca la diferencia y la deja en el libro."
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
                branchUuid,
                reason: reason.trim(),
                notes: notes.trim(),
                lines: lines.map((line) => ({
                  variantUuid: line.variantUuid,
                  countedQuantity: toNumber(line.counted),
                })),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar el conteo
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="adjustment-branch" className={LABEL}>
              Sucursal
            </label>
            <select
              id="adjustment-branch"
              value={branchUuid}
              onChange={(e) => {
                setBranchUuid(e.target.value);
                // Cambiar de sucursal invalida lo contado: los saldos son otros
                // y las líneas se refieren a otro estante.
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

          <div>
            <label htmlFor="adjustment-reason" className={LABEL}>
              Por qué se ajusta
            </label>
            <input
              id="adjustment-reason"
              type="text"
              list="adjustment-reasons"
              autoComplete="off"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={FIELD}
            />
            <datalist id="adjustment-reasons">
              {REASONS.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>
        </div>

        <VariantPicker
          storeUuid={storeUuid}
          branchUuid={branchUuid}
          chosen={lines.map((line) => line.variantUuid)}
          onPick={add}
          label="Agregar producto al conteo"
          placeholder="Buscá o escaneá lo que estás contando…"
        />

        {lines.length > 0 ? (
          <div className="grid gap-2">
            <span className={LABEL}>Lo contado</span>
            {lines.map((line) => {
              const counted = toNumber(line.counted);
              const written = line.counted.trim() !== "";
              const difference = counted - line.systemQuantity;

              return (
                <div
                  key={line.variantUuid}
                  className="grid grid-cols-[minmax(0,1fr)_110px_auto] items-center gap-2.5 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-medium text-texto">
                      {line.productName}
                      {line.variantName ? (
                        <span className="text-tenue"> · {line.variantName}</span>
                      ) : null}
                    </p>
                    <p className="cifra truncate text-xs text-tenue">
                      el sistema dice {formatQuantity(line.systemQuantity)}{" "}
                      {line.unit}
                      {written && difference !== 0 ? (
                        <b
                          className={`ml-1.5 font-semibold ${
                            difference < 0 ? "text-error" : "text-exito"
                          }`}
                        >
                          {difference > 0 ? "sobran " : "faltan "}
                          {formatQuantity(Math.abs(difference))}
                        </b>
                      ) : null}
                      {written && difference === 0 ? (
                        <b className="ml-1.5 font-semibold text-exito">cuadra</b>
                      ) : null}
                    </p>
                  </div>

                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={line.counted}
                    onChange={(e) =>
                      setLines((current) =>
                        current.map((item) =>
                          item.variantUuid === line.variantUuid
                            ? { ...item, counted: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="hay…"
                    aria-label={`Contado de ${line.productName}`}
                    className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-right text-base font-semibold text-texto placeholder:font-normal placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setLines((current) =>
                        current.filter(
                          (item) => item.variantUuid !== line.variantUuid,
                        ),
                      )
                    }
                    aria-label={`Quitar ${line.productName}`}
                    className="grid h-11 w-11 place-items-center rounded-campo text-tenue transition-colors hover:bg-error/10 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              );
            })}

            <p className="text-xs text-tenue">
              Lo que dice el sistema es la foto de este momento. Si se vende algo
              mientras contás, la diferencia se calcula contra el saldo real al
              guardar.
            </p>
          </div>
        ) : null}

        <div>
          <label htmlFor="adjustment-notes" className={LABEL}>
            Nota (opcional)
          </label>
          <textarea
            id="adjustment-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
            placeholder="Detalles del conteo…"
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
    </Modal>
  );
};

export default AdjustmentDialog;
