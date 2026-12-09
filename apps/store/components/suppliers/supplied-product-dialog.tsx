"use client";

import React from "react";
import type { InventoryStockRow, SupplierProductRow } from "@nicore/data";

import VariantPicker from "@/components/inventory/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { costChange, toNumber } from "@/lib/supplier-labels";

export interface SuppliedProductValues {
  variantUuid: string;
  supplierSku: string;
  currentCost: number;
  minimumOrderQuantity: number;
  leadTimeDays: number;
  isPreferred: boolean;
}

interface Props {
  storeUuid: string;
  branchUuid: string;
  supplierName: string;
  /** Con fila se corrige lo que ya estaba; sin ella se vincula uno nuevo. */
  product: SupplierProductRow | null;
  /** Los que ya están vinculados: no se ofrecen dos veces en el buscador. */
  linked: string[];
  onClose: () => void;
  onSave: (values: SuppliedProductValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Vincular un producto con este proveedor, o corregirle el precio.
 *
 * **El mismo diálogo hace las dos cosas** porque son la misma operación vista
 * dos veces: quien vuelve a abrirlo casi nunca está creando un registro, está
 * poniendo el precio que le pasaron esta semana.
 *
 * Enseña el costo promedio de la tienda junto al que se escribe. Es la
 * comparación que decide si conviene: un costo nuevo por encima del promedio
 * significa que el margen de todo lo que entre de ese lote baja.
 */
const SuppliedProductDialog = ({
  storeUuid,
  branchUuid,
  supplierName,
  product,
  linked,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const isEditing = product !== null;

  const [picked, setPicked] = React.useState<InventoryStockRow | null>(null);
  const [supplierSku, setSupplierSku] = React.useState<string>(
    product?.supplierSku ?? "",
  );
  const [cost, setCost] = React.useState<string>(
    product?.currentCost ? String(product.currentCost) : "",
  );
  const [minimum, setMinimum] = React.useState<string>(
    product?.minimumOrderQuantity ? String(product.minimumOrderQuantity) : "",
  );
  const [leadTime, setLeadTime] = React.useState<string>(
    product?.leadTimeDays !== null && product?.leadTimeDays !== undefined
      ? String(product.leadTimeDays)
      : "",
  );
  const [isPreferred, setIsPreferred] = React.useState<boolean>(
    product?.isPreferred ?? false,
  );

  const variantUuid = product?.variantUuid ?? picked?.variantUuid ?? "";
  const label = isEditing
    ? `${product.productName}${product.variantName ? ` · ${product.variantName}` : ""}`
    : picked
      ? `${picked.productName}${picked.variantName ? ` · ${picked.variantName}` : ""}`
      : "";

  const averageCost = isEditing
    ? product.averageCost
    : (picked?.averageCost ?? null);
  const newCost = toNumber(cost);
  const change = costChange(newCost || null, averageCost);

  return (
    <Modal
      title={isEditing ? "Precio del proveedor" : "Vincular un producto"}
      subtitle={supplierName}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                variantUuid,
                supplierSku: supplierSku.trim(),
                currentCost: newCost,
                minimumOrderQuantity: Math.max(0, toNumber(minimum)),
                leadTimeDays: Math.max(0, Math.round(toNumber(leadTime))),
                isPreferred,
              })
            }
            disabled={variantUuid.length === 0}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {isEditing ? "Guardar" : "Vincular"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error-suave px-3.5 py-2.5 text-sm font-medium text-error-texto"
          >
            {error}
          </p>
        ) : null}

        {isEditing || picked ? (
          <div className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5">
            <p className="font-semibold text-texto">{label}</p>
            <p className="cifra text-xs text-tenue">
              {isEditing ? (product.sku ?? "") : picked?.sku}
            </p>
          </div>
        ) : null}

        {!isEditing ? (
          <VariantPicker
            storeUuid={storeUuid}
            branchUuid={branchUuid}
            chosen={linked}
            onPick={setPicked}
            label="Qué producto surte"
            placeholder="Buscá por nombre o código…"
          />
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sp-sku" className={LABEL}>
              Código del proveedor
            </label>
            <input
              id="sp-sku"
              value={supplierSku}
              onChange={(e) => setSupplierSku(e.target.value)}
              autoComplete="off"
              placeholder="El código con el que él lo llama"
              className={`cifra ${FIELD}`}
            />
          </div>
          <div>
            <label htmlFor="sp-cost" className={LABEL}>
              A cuánto lo deja
            </label>
            <input
              id="sp-cost"
              type="text"
              inputMode="decimal"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              autoComplete="off"
              className={`cifra text-right ${FIELD}`}
            />
            {averageCost ? (
              <p className="mt-1.5 text-xs text-tenue">
                Costo promedio de la tienda{" "}
                <b className="cifra font-semibold text-texto">
                  <Money amount={averageCost} />
                </b>
                {change ? (
                  <span
                    className={`ml-1.5 font-semibold ${
                      change.tone === "error"
                        ? "text-error-texto"
                        : change.tone === "exito"
                          ? "text-exito-texto"
                          : "text-tenue"
                    }`}
                  >
                    {change.label}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sp-min" className={LABEL}>
              Mínimo que hay que pedirle
            </label>
            <input
              id="sp-min"
              type="text"
              inputMode="decimal"
              value={minimum}
              onChange={(e) => setMinimum(e.target.value)}
              autoComplete="off"
              placeholder="Sin mínimo"
              className={`cifra text-right ${FIELD}`}
            />
          </div>
          <div>
            <label htmlFor="sp-lead" className={LABEL}>
              Días que tarda en entregar
            </label>
            <input
              id="sp-lead"
              type="text"
              inputMode="numeric"
              value={leadTime}
              onChange={(e) => setLeadTime(e.target.value)}
              autoComplete="off"
              placeholder="Sin dato"
              className={`cifra text-right ${FIELD}`}
            />
            <p className="mt-1.5 text-xs text-tenue">
              Es lo que decide con cuánta antelación hay que pedirle.
            </p>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-texto">
          <input
            type="checkbox"
            checked={isPreferred}
            onChange={(e) => setIsPreferred(e.target.checked)}
            className="mt-0.5 size-5 accent-violeta"
          />
          <span>
            Es el proveedor preferido para este producto
            <span className="block text-xs text-tenue">
              Solo puede haber uno: si otro lo tenía marcado, deja de estarlo.
            </span>
          </span>
        </label>
      </div>
    </Modal>
  );
};

export default SuppliedProductDialog;
