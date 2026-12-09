"use client";

import React from "react";
import type { InventoryStockRow as StockRow } from "@nicore/data";
import { Trash2, TriangleAlert } from "lucide-react";

import SupplierSelect from "@/components/purchases/supplier-select";
import VariantPicker from "@/components/inventory/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { formatQuantity, toNumber } from "@/lib/purchase-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface ReturnLine {
  variantUuid: string;
  productName: string;
  unit: string;
  onHand: number;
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
    reason: string;
    lines: Array<{ variantUuid: string; quantity: number; unitCost: number }>;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

const REASONS = [
  "Mercadería dañada",
  "Producto vencido",
  "No es lo que se pidió",
  "Sobró del pedido",
  "Acuerdo con el proveedor",
];

/**
 * Devolverle mercadería al proveedor.
 *
 * **Baja la deuda, no la paga.** Son dos cosas distintas y el estado de cuenta
 * las distingue: si al proveedor ya se le había pagado, la cuenta queda a favor
 * hasta la siguiente compra, que es lo que pasa en la realidad.
 *
 * El motivo es obligatorio porque es lo que se le dice al proveedor cuando
 * reclama, y tres meses después nadie se acuerda.
 */
const ReturnDialog = ({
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
  const [reason, setReason] = React.useState<string>(REASONS[0]);
  const [lines, setLines] = React.useState<ReturnLine[]>([]);

  const add = (row: StockRow): void => {
    setLines((current) => [
      ...current,
      {
        variantUuid: row.variantUuid,
        productName: row.productName,
        unit: row.unit,
        onHand: row.quantity,
        averageCost: row.averageCost,
        quantity: "",
        unitCost: row.averageCost > 0 ? String(row.averageCost) : "",
      },
    ]);
  };

  const total = lines.reduce(
    (sum, line) => sum + toNumber(line.quantity) * toNumber(line.unitCost),
    0,
  );
  const overStock = lines.filter(
    (line) => toNumber(line.quantity) > line.onHand,
  );
  const canSave =
    supplierUuid !== "" &&
    reason.trim().length >= 4 &&
    lines.length > 0 &&
    lines.every((line) => toNumber(line.quantity) > 0) &&
    overStock.length === 0;

  return (
    <Modal
      title="Devolver al proveedor"
      subtitle="Saca la mercadería del inventario y baja lo que se le debe."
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
                reason: reason.trim(),
                lines: lines.map((line) => ({
                  variantUuid: line.variantUuid,
                  quantity: toNumber(line.quantity),
                  unitCost: toNumber(line.unitCost),
                })),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Registrando…"
          >
            Registrar la devolución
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
            <label htmlFor="return-reason" className={LABEL}>
              Por qué se devuelve
            </label>
            <input
              id="return-reason"
              type="text"
              list="return-reasons"
              autoComplete="off"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={FIELD}
            />
            <datalist id="return-reasons">
              {REASONS.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>
        </div>

        {branches.length > 1 ? (
          <div>
            <label htmlFor="return-branch" className={LABEL}>
              Sale de la sucursal
            </label>
            <select
              id="return-branch"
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

        <VariantPicker
          storeUuid={storeUuid}
          branchUuid={branchUuid}
          chosen={lines.map((line) => line.variantUuid)}
          onPick={add}
          label="Agregar producto a la devolución"
          placeholder="Buscá lo que se le devuelve…"
        />

        {lines.length > 0 ? (
          <div className="grid gap-2">
            <span className={LABEL}>Lo que se devuelve</span>
            {lines.map((line) => {
              const quantity = toNumber(line.quantity);
              const tooMuch = quantity > line.onHand;

              return (
                <div
                  key={line.variantUuid}
                  className="grid grid-cols-[minmax(0,1fr)_92px_100px_auto] items-center gap-2 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <TruncatedText className="text-[14.5px] font-medium text-texto">
                      {line.productName}
                    </TruncatedText>
                    <p className="cifra truncate text-xs text-tenue">
                      hay {formatQuantity(line.onHand)} {line.unit}
                      {tooMuch ? (
                        <b className="ml-1.5 font-semibold text-error-texto">
                          no se puede devolver más de lo que hay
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
                    className={`cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border bg-superficie px-2.5 text-right text-[13px] max-sm:text-base pointer-coarse:text-base font-semibold text-texto placeholder:text-xs placeholder:font-normal placeholder:text-tenue-2 focus:ring-3 focus:ring-violeta-suave focus:outline-hidden ${
                      tooMuch ? "border-error" : "border-borde focus:border-violeta"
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
                    className="cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-2.5 text-right text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-xs placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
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

            <div className="flex items-baseline justify-between rounded-campo bg-superficie-2 px-3.5 py-2.5">
              <span className="text-[13px] text-tenue">
                Baja de la deuda (sin IVA)
              </span>
              <b className="cifra text-lg font-bold text-texto">
                <Money amount={total} />
              </b>
            </div>
            <p className="text-[13px] text-tenue">
              Si la compra llevó IVA, se descuenta al guardar con las mismas
              tasas de la factura original; el total final lo calcula el
              sistema.
            </p>
          </div>
        ) : null}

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

export default ReturnDialog;
