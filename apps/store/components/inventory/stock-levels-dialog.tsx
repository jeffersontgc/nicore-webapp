"use client";

import React from "react";
import type { InventoryStockRow as StockRow } from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { formatQuantity, toNumber } from "@/lib/inventory-labels";

interface Props {
  row: StockRow;
  onClose: () => void;
  onSave: (values: { minimumStock: number; reorderQuantity: number }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-right text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * El nivel de reposición de una variante en una sucursal.
 *
 * **Va por sucursal y no por producto**, y eso es lo que lo hace útil: la
 * pulpería del barrio y la de la carretera no venden lo mismo, así que el
 * mínimo que sobra en una es desabastecimiento en la otra.
 *
 * Sin mínimo fijado, el aviso de "por acabarse" usa cinco. No es un número
 * mágico escondido: se dice aquí, porque la diferencia entre "el sistema me
 * avisa tarde" y "no configuré el mínimo" es la que hace que alguien lo
 * configure.
 */
const StockLevelsDialog = ({ row, onClose, onSave, isBusy, error }: Props) => {
  const [minimum, setMinimum] = React.useState<string>(
    row.minimumStock > 0 ? String(row.minimumStock) : "",
  );
  const [reorder, setReorder] = React.useState<string>(
    row.reorderQuantity > 0 ? String(row.reorderQuantity) : "",
  );

  const minimumValue = toNumber(minimum);

  return (
    <Modal
      title="Cuándo reponer"
      subtitle={`${row.productName}${row.variantName ? ` · ${row.variantName}` : ""} en ${row.branchName}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                minimumStock: minimumValue,
                reorderQuantity: toNumber(reorder),
              })
            }
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13.5px] text-tenue">
          Hoy hay{" "}
          <b className="cifra font-semibold text-texto">
            {formatQuantity(row.quantity)} {row.unit}
          </b>{" "}
          en {row.branchName}.
        </p>

        <div>
          <label htmlFor="minimum-stock" className={LABEL}>
            Avisar cuando queden
          </label>
          <input
            id="minimum-stock"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={minimum}
            onChange={(e) => setMinimum(e.target.value)}
            placeholder="0"
            className={FIELD}
          />
          <p className="mt-1.5 text-xs text-tenue">
            {minimumValue > 0
              ? `Con ${formatQuantity(minimumValue)} ${row.unit} o menos, sale en “por acabarse”.`
              : "Sin mínimo, el aviso salta con cinco o menos."}
          </p>
        </div>

        <div>
          <label htmlFor="reorder-quantity" className={LABEL}>
            Cuánto pedir
          </label>
          <input
            id="reorder-quantity"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={reorder}
            onChange={(e) => setReorder(e.target.value)}
            placeholder="0"
            className={FIELD}
          />
          <p className="mt-1.5 text-xs text-tenue">
            Lo que se suele comprar de este producto. Sirve para armar la lista
            de compra sin tener que recordarlo.
          </p>
        </div>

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

export default StockLevelsDialog;
