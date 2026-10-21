"use client";

import React from "react";
import type { InventoryStockRow as StockRow } from "@nicore/data";
import { Trash2, TriangleAlert } from "lucide-react";

import SupplierSelect from "@/components/purchases/supplier-select";
import VariantPicker from "@/components/inventory/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import {
  formatQuantity,
  toNumber,
} from "@/lib/purchase-labels";

/** Una línea del pedido mientras se escribe. */
interface OrderLine {
  variantUuid: string;
  productName: string;
  sku: string;
  unit: string;
  /** Lo que hay hoy. Es lo que decide cuánto pedir. */
  onHand: number;
  /** El mínimo fijado, si lo hay. Sugiere la cantidad. */
  minimumStock: number;
  averageCost: number;
  quantity: string;
  unitCost: string;
}

interface Props {
  storeUuid: string;
  branchUuid: string;
  branches: Array<{ uuid: string; name: string }>;
  onBranch: (uuid: string) => void;
  onClose: () => void;
  onSave: (values: {
    supplierUuid: string;
    expectedDate: string;
    supplierReference: string;
    notes: string;
    lines: Array<{ variantUuid: string; quantity: number; unitCost: number }>;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Armar un pedido a un proveedor.
 *
 * **Sugiere la cantidad** cuando el producto tiene mínimo fijado: pedir hasta
 * el mínimo es la respuesta correcta el noventa por ciento de las veces, y
 * tenerla escrita ahorra la resta mental en cada uno de los treinta renglones.
 *
 * **No mueve nada al guardar.** El pedido es una intención; la mercadería entra
 * cuando llega y se registra en la recepción.
 */
const OrderDialog = ({
  storeUuid,
  branchUuid,
  branches,
  onBranch,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [supplierUuid, setSupplierUuid] = React.useState<string>("");
  const [expectedDate, setExpectedDate] = React.useState<string>("");
  const [reference, setReference] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [lines, setLines] = React.useState<OrderLine[]>([]);

  const add = (row: StockRow): void => {
    // Con mínimo fijado se sugiere lo que falta para llegar a él; sin mínimo,
    // se deja en blanco en vez de inventar un número.
    const suggested =
      row.minimumStock > 0 && row.minimumStock > row.quantity
        ? String(Number((row.minimumStock - row.quantity).toFixed(3)))
        : "";

    setLines((current) => [
      ...current,
      {
        variantUuid: row.variantUuid,
        productName: row.productName,
        sku: row.sku,
        unit: row.unit,
        onHand: row.quantity,
        minimumStock: row.minimumStock,
        averageCost: row.averageCost,
        quantity: suggested,
        unitCost: row.averageCost > 0 ? String(row.averageCost) : "",
      },
    ]);
  };

  const total = lines.reduce(
    (sum, line) => sum + toNumber(line.quantity) * toNumber(line.unitCost),
    0,
  );

  const canSave =
    supplierUuid !== "" &&
    lines.length > 0 &&
    lines.every((line) => toNumber(line.quantity) > 0);

  return (
    <Modal
      title="Nuevo pedido"
      subtitle="Lo que se le va a pedir al proveedor. No mueve inventario hasta que llegue."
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
                supplierUuid,
                expectedDate,
                supplierReference: reference.trim(),
                notes: notes.trim(),
                lines: lines.map((line) => ({
                  variantUuid: line.variantUuid,
                  quantity: toNumber(line.quantity),
                  unitCost: toNumber(line.unitCost),
                })),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar el pedido
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <SupplierSelect
            storeUuid={storeUuid}
            value={supplierUuid}
            onChange={(uuid) => setSupplierUuid(uuid)}
          />

          <div>
            <label htmlFor="order-expected" className={LABEL}>
              Cuándo debería llegar
            </label>
            <input
              id="order-expected"
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className={`cifra ${FIELD}`}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {branches.length > 1 ? (
            <div>
              <label htmlFor="order-branch" className={LABEL}>
                Para la sucursal
              </label>
              <select
                id="order-branch"
                value={branchUuid}
                onChange={(e) => {
                  onBranch(e.target.value);
                  // Las líneas traen el saldo de la sucursal: cambiarla las
                  // invalida.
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
          ) : null}

          <div>
            <label htmlFor="order-reference" className={LABEL}>
              Referencia del proveedor (opcional)
            </label>
            <input
              id="order-reference"
              type="text"
              autoComplete="off"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="El número que le da él al pedido"
              className={FIELD}
            />
          </div>
        </div>

        <VariantPicker
          storeUuid={storeUuid}
          branchUuid={branchUuid}
          chosen={lines.map((line) => line.variantUuid)}
          onPick={add}
          label="Agregar producto al pedido"
          placeholder="Buscá o escaneá lo que hay que reponer…"
        />

        {lines.length > 0 ? (
          <div className="grid gap-2">
            <span className={LABEL}>Lo que se pide</span>
            {lines.map((line) => (
              <div
                key={line.variantUuid}
                className="grid grid-cols-[minmax(0,1fr)_92px_100px_auto] items-center gap-2 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-medium text-texto">
                    {line.productName}
                  </p>
                  <p className="cifra truncate text-xs text-tenue">
                    hay {formatQuantity(line.onHand)} {line.unit}
                    {line.minimumStock > 0
                      ? ` · mínimo ${formatQuantity(line.minimumStock)}`
                      : ""}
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
                  className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-2.5 text-right text-[15px] font-semibold text-texto placeholder:text-xs placeholder:font-normal placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />

                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={line.unitCost}
                  onChange={(e) =>
                    setLines((current) =>
                      current.map((item) =>
                        item.variantUuid === line.variantUuid
                          ? { ...item, unitCost: e.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder="costo"
                  aria-label={`Costo de ${line.productName}`}
                  className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-2.5 text-right text-[15px] text-texto placeholder:text-xs placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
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
            ))}

            <div className="flex items-baseline justify-between rounded-campo bg-superficie-2 px-3.5 py-2.5">
              <span className="text-[13px] text-tenue">
                Estimado del pedido
              </span>
              <b className="cifra text-lg font-bold text-texto">
                <Money amount={total} />
              </b>
            </div>
            <p className="text-xs text-tenue">
              Es una estimación: el costo que manda es el de la recepción,
              porque el proveedor cambia el precio entre el pedido y la entrega.
            </p>
          </div>
        ) : null}

        <div>
          <label htmlFor="order-notes" className={LABEL}>
            Nota (opcional)
          </label>
          <textarea
            id="order-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
            placeholder="Instrucciones de entrega, condiciones…"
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

export default OrderDialog;
