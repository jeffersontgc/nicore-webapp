"use client";

import React from "react";
import type { CatalogUnit, Variant } from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { margin } from "@/lib/catalog-labels";

interface Props {
  variant: Variant;
  units: CatalogUnit[];
  onClose: () => void;
  onSave: (values: {
    sku: string;
    name: string;
    basePrice: number;
    costPrice: number;
    unitUuid: string;
    priceReason: string;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/**
 * Editar una variante.
 *
 * **El motivo del cambio se pide solo cuando el precio cambia**, y ahí sí se
 * pide de verdad: dentro de seis meses, el histórico con "subió el proveedor"
 * explica el margen y el histórico sin nada no explica nada. Pedirlo siempre
 * —también al corregir una errata en el nombre— entrena a escribir cualquier
 * cosa para pasar.
 */
const VariantDialog = ({
  variant,
  units,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [sku, setSku] = React.useState<string>(variant.sku);
  const [name, setName] = React.useState<string>(variant.name ?? "");
  const [price, setPrice] = React.useState<string>(
    String(Number(variant.basePrice)),
  );
  const [cost, setCost] = React.useState<string>(
    variant.costPrice ? String(Number(variant.costPrice)) : "",
  );
  const [unitUuid, setUnitUuid] = React.useState<string>(
    variant.unit?.uuid ?? "",
  );
  const [reason, setReason] = React.useState<string>("");

  const newPrice = toNumber(price);
  const newCost = toNumber(cost);
  const priceChanged = newPrice !== Number(variant.basePrice);
  const gain = margin(newPrice, newCost);
  const losesMoney = newCost > 0 && newPrice > 0 && newPrice < newCost;

  const canSave = newPrice > 0 && sku.trim().length > 0;

  return (
    <Modal
      title="Editar la variante"
      subtitle={variant.name ? variant.name : variant.sku}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                sku: sku.trim().toUpperCase(),
                name: name.trim(),
                basePrice: newPrice,
                costPrice: newCost,
                unitUuid,
                priceReason: reason.trim(),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-price" className={LABEL}>
              Precio de venta
            </label>
            <input
              id="edit-price"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={`cifra text-right ${FIELD}`}
            />
          </div>
          <div>
            <label htmlFor="edit-cost" className={LABEL}>
              Costo
            </label>
            <input
              id="edit-cost"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0.00"
              className={`cifra text-right ${FIELD}`}
            />
          </div>
        </div>

        {losesMoney ? (
          <p
            role="alert"
            className="rounded-campo bg-error-suave px-3.5 py-2.5 text-[13px] font-medium text-error-texto"
          >
            El precio está por debajo del costo: cada venta pierde dinero.
          </p>
        ) : gain !== null ? (
          <p className="rounded-campo bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
            De cada venta quedan{" "}
            <b className="cifra font-semibold text-texto">
              C$ {(newPrice - newCost).toFixed(2)}
            </b>{" "}
            — un margen del{" "}
            <b className="cifra font-semibold text-texto">
              {gain.toFixed(1)} %
            </b>
            .
          </p>
        ) : null}

        {priceChanged ? (
          <div>
            <label htmlFor="edit-reason" className={LABEL}>
              Por qué cambia el precio
            </label>
            <input
              id="edit-reason"
              type="text"
              autoComplete="off"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Por ejemplo: subió el proveedor"
              className={FIELD}
            />
            <p className="mt-1.5 text-xs text-tenue">
              Queda en el histórico junto al precio anterior. Es lo que explica
              el margen dentro de seis meses.
            </p>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-sku" className={LABEL}>
              SKU
            </label>
            <input
              id="edit-sku"
              type="text"
              autoComplete="off"
              value={sku}
              onChange={(e) => setSku(e.target.value.toUpperCase())}
              className={`cifra ${FIELD}`}
            />
          </div>
          <div>
            <label htmlFor="edit-unit" className={LABEL}>
              Unidad
            </label>
            <select
              id="edit-unit"
              value={unitUuid}
              onChange={(e) => setUnitUuid(e.target.value)}
              className={FIELD}
            >
              <option value="">Sin unidad</option>
              {units.map((unit) => (
                <option key={unit.uuid} value={unit.uuid}>
                  {unit.name}
                  {unit.abbreviation ? ` (${unit.abbreviation})` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="edit-name" className={LABEL}>
            Nombre de la variante
          </label>
          <input
            id="edit-name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Vacío si el producto es uno solo"
            className={FIELD}
          />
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

export default VariantDialog;
