"use client";

import React from "react";
import {
  fetchOrderLines,
  type InventoryStockRow as StockRow,
  type PurchaseLine,
  type PurchaseOrderRow,
} from "@nicore/data";
import { Trash2, TriangleAlert } from "lucide-react";

import SupplierSelect from "@/components/purchases/supplier-select";
import VariantPicker from "@/components/inventory/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { formatQuantity, toNumber } from "@/lib/purchase-labels";

/** Una línea de la entrega mientras se escribe. */
interface ReceiptLine {
  variantUuid: string;
  productName: string;
  unit: string;
  /** Lo que falta del pedido, si viene de uno. */
  pending: number | null;
  quantity: string;
  unitCost: string;
  batchNumber: string;
  expirationDate: string;
}

interface Props {
  storeUuid: string;
  branchUuid: string;
  branches: Array<{ uuid: string; name: string }>;
  onBranch: (uuid: string) => void;
  /** El pedido que se está recibiendo, si se abrió desde uno. */
  order: PurchaseOrderRow | null;
  onClose: () => void;
  onSave: (values: {
    supplierUuid: string;
    orderUuid?: string;
    deliveryReference: string;
    notes: string;
    updateCatalogCost: boolean;
    lines: Array<{
      variantUuid: string;
      quantity: number;
      unitCost: number;
      batchNumber?: string;
      expirationDate?: string;
    }>;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Registrar lo que llegó.
 *
 * Es el paso que **mueve el inventario y actualiza el costo**, y por eso la
 * pantalla insiste en el costo real: viene puesto el del pedido, pero se
 * escribe el del papel que trae la camioneta. Guardar el estimado hace que la
 * utilidad de todo lo que se venda de ese lote salga mal.
 *
 * **Se puede recibir sin pedido.** Media compra de pulpería es alguien que
 * llega con la camioneta sin que nadie haya pedido nada, y exigir un pedido
 * previo obliga a inventarlo después.
 */
const ReceiveDialog = ({
  storeUuid,
  branchUuid,
  branches,
  onBranch,
  order,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [supplierUuid, setSupplierUuid] = React.useState<string>(
    order?.supplierUuid ?? "",
  );
  const [reference, setReference] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [updateCost, setUpdateCost] = React.useState<boolean>(true);
  const [lines, setLines] = React.useState<ReceiptLine[]>([]);
  const [isLoadingOrder, setIsLoadingOrder] = React.useState<boolean>(
    Boolean(order),
  );

  // Con pedido, las líneas vienen puestas con lo que falta: es lo que se
  // espera que llegue, y corregirlo es la excepción.
  React.useEffect((): (() => void) => {
    if (!order) return () => undefined;
    let active = true;

    fetchOrderLines(storeUuid, order.uuid)
      .then((rows: PurchaseLine[]) => {
        if (!active) return;
        setLines(
          rows
            .filter((row) => row.quantity > row.receivedQuantity)
            .map((row) => ({
              variantUuid: row.variantUuid,
              productName: row.productName,
              unit: row.unit,
              pending: row.quantity - row.receivedQuantity,
              quantity: String(
                Number((row.quantity - row.receivedQuantity).toFixed(3)),
              ),
              unitCost: String(row.unitCost),
              batchNumber: "",
              expirationDate: "",
            })),
        );
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setIsLoadingOrder(false);
      });

    return (): void => {
      active = false;
    };
  }, [storeUuid, order]);

  const add = (row: StockRow): void => {
    setLines((current) => [
      ...current,
      {
        variantUuid: row.variantUuid,
        productName: row.productName,
        unit: row.unit,
        pending: null,
        quantity: "",
        unitCost: row.averageCost > 0 ? String(row.averageCost) : "",
        batchNumber: "",
        expirationDate: "",
      },
    ]);
  };

  const withQuantity = lines.filter((line) => toNumber(line.quantity) > 0);
  const total = withQuantity.reduce(
    (sum, line) => sum + toNumber(line.quantity) * toNumber(line.unitCost),
    0,
  );
  const canSave =
    supplierUuid !== "" &&
    withQuantity.length > 0 &&
    withQuantity.every((line) => toNumber(line.unitCost) >= 0);

  return (
    <Modal
      title={order ? `Recibir ${order.orderNumber}` : "Recibir mercadería"}
      subtitle="Lo que de verdad llegó y a qué costo. Entra al inventario al guardar."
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
                ...(order && { orderUuid: order.uuid }),
                deliveryReference: reference.trim(),
                notes: notes.trim(),
                updateCatalogCost: updateCost,
                lines: withQuantity.map((line) => ({
                  variantUuid: line.variantUuid,
                  quantity: toNumber(line.quantity),
                  unitCost: toNumber(line.unitCost),
                  ...(line.batchNumber.trim() && {
                    batchNumber: line.batchNumber.trim(),
                  }),
                  ...(line.expirationDate && {
                    expirationDate: line.expirationDate,
                  }),
                })),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Recibiendo…"
          >
            Registrar la entrada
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
            disabled={Boolean(order)}
          />

          <div>
            <label htmlFor="receipt-reference" className={LABEL}>
              Remisión o guía
            </label>
            <input
              id="receipt-reference"
              type="text"
              autoComplete="off"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="El número del papel que trae"
              className={FIELD}
            />
          </div>
        </div>

        {branches.length > 1 && !order ? (
          <div>
            <label htmlFor="receipt-branch" className={LABEL}>
              Entra en la sucursal
            </label>
            <select
              id="receipt-branch"
              value={branchUuid}
              onChange={(e) => {
                onBranch(e.target.value);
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

        {!order ? (
          <VariantPicker
            storeUuid={storeUuid}
            branchUuid={branchUuid}
            chosen={lines.map((line) => line.variantUuid)}
            onPick={add}
            label="Agregar producto a la entrada"
            placeholder="Buscá o escaneá lo que llegó…"
          />
        ) : null}

        {isLoadingOrder ? (
          <div className="space-y-2" role="status" aria-live="polite">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-campo bg-superficie-2"
              />
            ))}
            <span className="sr-only">Cargando el pedido…</span>
          </div>
        ) : null}

        {lines.length > 0 ? (
          <div className="grid gap-2">
            <span className={LABEL}>Lo que llegó</span>
            {lines.map((line) => {
              const quantity = toNumber(line.quantity);
              const short = line.pending !== null && quantity < line.pending;
              const over = line.pending !== null && quantity > line.pending;

              return (
                <div
                  key={line.variantUuid}
                  className="grid gap-2 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_92px_100px_auto] items-center gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-medium text-texto">
                        {line.productName}
                      </p>
                      <p className="cifra truncate text-xs text-tenue">
                        {line.pending !== null
                          ? `se esperaban ${formatQuantity(line.pending)} ${line.unit}`
                          : line.unit}
                        {short ? (
                          <b className="ml-1.5 font-semibold text-aviso">
                            faltan {formatQuantity(line.pending! - quantity)}
                          </b>
                        ) : null}
                        {over ? (
                          <b className="ml-1.5 font-semibold text-info">
                            llegaron {formatQuantity(quantity - line.pending!)}{" "}
                            de más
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
                      placeholder="llegó"
                      aria-label={`Cantidad recibida de ${line.productName}`}
                      className={`cifra h-11 w-full rounded-campo border bg-superficie px-2.5 text-right text-[15px] font-semibold text-texto placeholder:text-xs placeholder:font-normal placeholder:text-tenue focus:outline-2 focus:outline-offset-0 focus:outline-violeta ${
                        short ? "border-aviso" : "border-borde focus:border-violeta"
                      }`}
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

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      autoComplete="off"
                      value={line.batchNumber}
                      onChange={(e) =>
                        setLines((current) =>
                          current.map((item) =>
                            item.variantUuid === line.variantUuid
                              ? { ...item, batchNumber: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="Lote (opcional)"
                      aria-label={`Lote de ${line.productName}`}
                      className="cifra h-10 w-full rounded-campo border border-borde bg-superficie px-2.5 text-sm text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                    />
                    <input
                      type="date"
                      value={line.expirationDate}
                      onChange={(e) =>
                        setLines((current) =>
                          current.map((item) =>
                            item.variantUuid === line.variantUuid
                              ? { ...item, expirationDate: e.target.value }
                              : item,
                          ),
                        )
                      }
                      aria-label={`Vencimiento de ${line.productName}`}
                      className="cifra h-10 w-full rounded-campo border border-borde bg-superficie px-2.5 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                    />
                  </div>
                </div>
              );
            })}

            <div className="flex items-baseline justify-between rounded-campo bg-superficie-2 px-3.5 py-2.5">
              <span className="text-[13px] text-tenue">Costo de la entrada</span>
              <b className="cifra text-lg font-bold text-texto">
                <Money amount={total} />
              </b>
            </div>
          </div>
        ) : null}

        <label className="flex cursor-pointer items-start gap-2.5 rounded-campo border border-borde px-3.5 py-3 text-[13.5px] text-texto">
          <input
            type="checkbox"
            checked={updateCost}
            onChange={(e) => setUpdateCost(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--violeta)]"
          />
          <span>
            Actualizar el costo del catálogo con estos precios
            <span className="mt-0.5 block text-xs text-tenue">
              Desmarcalo para una compra puntual más cara que no debería mover el
              margen de referencia. El promedio del inventario se recalcula
              igual: eso es contabilidad, no criterio.
            </span>
          </span>
        </label>

        <div>
          <label htmlFor="receipt-notes" className={LABEL}>
            Nota (opcional)
          </label>
          <textarea
            id="receipt-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
            placeholder="Cómo venía la mercadería, quién la recibió…"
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

export default ReceiveDialog;
