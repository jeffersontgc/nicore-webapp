"use client";

import React from "react";
import type { CatalogTax, CatalogUnit } from "@nicore/data";
import { Barcode, Trash2 } from "lucide-react";

import { margin, toCode } from "@/lib/catalog-labels";

/** Una variante mientras se está escribiendo, todo en texto. */
export interface VariantDraft {
  /** Clave estable de la fila. No viaja al servidor. */
  key: string;
  name: string;
  sku: string;
  /** `true` si el usuario tocó el SKU: deja de sugerirse solo. */
  skuTouched: boolean;
  price: string;
  cost: string;
  unitUuid: string;
  taxUuids: string[];
  barcode: string;
  openingStock: string;
}

export const emptyVariant = (key: string): VariantDraft => ({
  key,
  name: "",
  sku: "",
  skuTouched: false,
  price: "",
  cost: "",
  unitUuid: "",
  taxUuids: [],
  barcode: "",
  openingStock: "",
});

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/**
 * El SKU que se sugiere para una variante.
 *
 * Vive fuera del componente porque el formulario **manda exactamente el que se
 * ve**. El servidor sabe generar uno si no le llega ninguno, pero le pone un
 * sufijo numérico, y entonces la pantalla enseñaría `CEMENTO` y se guardaría
 * `CEMENTO-1`. Un SKU va impreso en la etiqueta y se busca de memoria: la
 * sorpresa silenciosa es justo lo que hace desconfiar de lo que dice la
 * pantalla. Si choca con otro, el servidor lo dice con nombre y apellido.
 */
export const suggestSku = (
  productName: string,
  variantName: string,
): string => {
  if (!productName.trim()) return "";
  const root = toCode(productName);
  const suffix = variantName.trim() ? `-${toCode(variantName, 1, 10)}` : "";
  return `${root}${suffix}`;
};

interface Props {
  draft: VariantDraft;
  /** Nombre del producto: de ahí sale el SKU sugerido. */
  productName: string;
  index: number;
  /** `true` cuando el producto declaró tener variantes. */
  showName: boolean;
  units: CatalogUnit[];
  taxes: CatalogTax[];
  /** Solo se piden existencias si hay sucursal donde ponerlas. */
  showStock: boolean;
  onChange: (draft: VariantDraft) => void;
  onRemove: (() => void) | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Los campos de una variante.
 *
 * Tres decisiones que vienen de cómo se carga un catálogo de verdad, con
 * cincuenta productos en una tarde:
 *
 * - **El SKU se sugiere del nombre** y se deja de sugerir en cuanto alguien lo
 *   toca. Obligar a inventarlo es lo que hace que medio catálogo termine con
 *   "SKU1", "SKU2".
 * - **El margen se calcula a la vista.** La pregunta al poner un precio no es
 *   cuánto cuesta sino cuánto queda, y hacerla mentalmente cincuenta veces
 *   seguidas es donde se cuelan los errores.
 * - **El código de barras es un campo normal.** El lector emula un teclado: se
 *   pone el cursor y se escanea. No hace falta nada más, y montar un "modo
 *   escaneo" solo estorba.
 */
const VariantFields = ({
  draft,
  productName,
  index,
  showName,
  units,
  taxes,
  showStock,
  onChange,
  onRemove,
}: Props) => {
  const set = (patch: Partial<VariantDraft>): void =>
    onChange({ ...draft, ...patch });

  const sku = draft.skuTouched
    ? draft.sku
    : suggestSku(productName, showName ? draft.name : "");

  const price = toNumber(draft.price);
  const cost = toNumber(draft.cost);
  const gain = margin(price, cost);
  const losesMoney = cost > 0 && price > 0 && price < cost;

  return (
    <div className="grid gap-4 rounded-tarjeta border border-borde bg-superficie p-4">
      {showName ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <label htmlFor={`variant-name-${draft.key}`} className={LABEL}>
              Variante {index + 1}
            </label>
            <input
              id={`variant-name-${draft.key}`}
              type="text"
              autoComplete="off"
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Por ejemplo: 600 ml, Rojo / M"
              className={FIELD}
            />
          </div>
          {onRemove ? (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Quitar la variante ${index + 1}`}
              className="mt-6 grid h-12 w-12 shrink-0 place-items-center rounded-campo text-tenue transition-colors hover:bg-error/10 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              <Trash2 size={17} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`variant-price-${draft.key}`} className={LABEL}>
            Precio de venta
          </label>
          <input
            id={`variant-price-${draft.key}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.price}
            onChange={(e) => set({ price: e.target.value })}
            placeholder="0.00"
            className={`cifra text-right ${FIELD}`}
          />
        </div>

        <div>
          <label htmlFor={`variant-cost-${draft.key}`} className={LABEL}>
            Costo (opcional)
          </label>
          <input
            id={`variant-cost-${draft.key}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.cost}
            onChange={(e) => set({ cost: e.target.value })}
            placeholder="0.00"
            className={`cifra text-right ${FIELD}`}
          />
        </div>
      </div>

      {losesMoney ? (
        <p
          role="alert"
          className="rounded-campo bg-error/10 px-3.5 py-2.5 text-[13px] font-medium text-error"
        >
          El precio está por debajo del costo: cada venta pierde dinero.
        </p>
      ) : gain !== null ? (
        <p className="rounded-campo bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
          De cada venta quedan{" "}
          <b className="cifra font-semibold text-texto">
            C$ {(price - cost).toFixed(2)}
          </b>{" "}
          — un margen del{" "}
          <b className="cifra font-semibold text-texto">{gain.toFixed(1)} %</b>.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`variant-sku-${draft.key}`} className={LABEL}>
            SKU
          </label>
          <input
            id={`variant-sku-${draft.key}`}
            type="text"
            autoComplete="off"
            value={sku}
            onChange={(e) =>
              set({ sku: e.target.value.toUpperCase(), skuTouched: true })
            }
            placeholder="Se genera solo"
            className={`cifra ${FIELD}`}
          />
          <p className="mt-1.5 text-xs text-tenue">
            Con esto se busca en el punto de venta cuando no hay etiqueta.
          </p>
        </div>

        <div>
          <label htmlFor={`variant-unit-${draft.key}`} className={LABEL}>
            Unidad
          </label>
          <select
            id={`variant-unit-${draft.key}`}
            value={draft.unitUuid}
            onChange={(e) => set({ unitUuid: e.target.value })}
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`variant-barcode-${draft.key}`} className={LABEL}>
            Código de barras
          </label>
          <div className="relative">
            <Barcode
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
            />
            <input
              id={`variant-barcode-${draft.key}`}
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={draft.barcode}
              onChange={(e) => set({ barcode: e.target.value.trim() })}
              placeholder="Escaneá o escribí el código"
              className={`cifra pl-11 ${FIELD}`}
            />
          </div>
          <p className="mt-1.5 text-xs text-tenue">
            Poné el cursor acá y pasá el lector. Después se pueden agregar más.
          </p>
        </div>

        {showStock ? (
          <div>
            <label htmlFor={`variant-stock-${draft.key}`} className={LABEL}>
              Existencia inicial
            </label>
            <input
              id={`variant-stock-${draft.key}`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={draft.openingStock}
              onChange={(e) => set({ openingStock: e.target.value })}
              placeholder="0"
              className={`cifra text-right ${FIELD}`}
            />
            <p className="mt-1.5 text-xs text-tenue">
              Lo que hay hoy en el estante. Queda registrado como entrada de
              inventario.
            </p>
          </div>
        ) : null}
      </div>

      {taxes.length > 0 ? (
        <fieldset>
          <legend className={LABEL}>Impuestos</legend>
          <div className="flex flex-wrap gap-2">
            {taxes.map((tax) => {
              const checked = draft.taxUuids.includes(tax.uuid);
              return (
                <label
                  key={tax.uuid}
                  className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[13.5px] font-medium transition-colors ${
                    checked
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie-2 text-texto hover:border-violeta/40"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      set({
                        taxUuids: e.target.checked
                          ? [...draft.taxUuids, tax.uuid]
                          : draft.taxUuids.filter((id) => id !== tax.uuid),
                      })
                    }
                    className="h-4 w-4 accent-[var(--violeta)]"
                  />
                  {tax.name} ({(tax.rate * 100).toFixed(0)} %)
                  {tax.isInclusive ? (
                    <span className="text-xs text-tenue">incluido</span>
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
};

export default VariantFields;
