"use client";

import React from "react";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { toCode } from "@/lib/catalog-labels";

export type QuickKind = "category" | "unit";

interface Props {
  kind: QuickKind;
  onClose: () => void;
  onCreate: (values: {
    name: string;
    code: string;
    decimalAllowed: boolean;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Crear una categoría o una unidad sin salir del alta.
 *
 * Existe porque la primera vez que alguien carga un producto no hay ninguna de
 * las dos, y mandarlo a configuración a mitad del formulario le hace perder lo
 * que llevaba escrito. Es la misma razón por la que el diálogo es chico y pide
 * lo mínimo: no es la pantalla de administrar categorías, es un desvío de diez
 * segundos.
 */
const QuickCreateDialog = ({
  kind,
  onClose,
  onCreate,
  isBusy,
  error,
}: Props) => {
  const isUnit = kind === "unit";
  const [name, setName] = React.useState<string>("");
  const [code, setCode] = React.useState<string>("");
  const [codeTouched, setCodeTouched] = React.useState<boolean>(false);
  const [decimalAllowed, setDecimalAllowed] = React.useState<boolean>(false);

  const effectiveCode = codeTouched
    ? code
    : toCode(name, isUnit ? 1 : 3, isUnit ? 10 : 40);
  const canSave = name.trim().length >= (isUnit ? 1 : 2);

  return (
    <Modal
      title={isUnit ? "Nueva unidad" : "Nueva categoría"}
      subtitle={
        isUnit
          ? "Cómo se mide lo que se vende: unidad, libra, metro."
          : "Sirve para agrupar el catálogo y para filtrar en el punto de venta."
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onCreate({
                name: name.trim(),
                code: effectiveCode,
                decimalAllowed,
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Creando…"
          >
            Crear
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="quick-name" className={LABEL}>
            Nombre
          </label>
          <input
            id="quick-name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isUnit ? "Libra" : "Bebidas"}
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor="quick-code" className={LABEL}>
            Código
          </label>
          <input
            id="quick-code"
            type="text"
            autoComplete="off"
            value={effectiveCode}
            onChange={(e) => {
              setCodeTouched(true);
              setCode(e.target.value.toUpperCase());
            }}
            className={`cifra ${FIELD}`}
          />
        </div>

        {isUnit ? (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-campo border border-borde px-3.5 py-3 text-[13.5px] text-texto">
            <input
              type="checkbox"
              checked={decimalAllowed}
              onChange={(e) => setDecimalAllowed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--violeta)]"
            />
            <span>
              Se vende en fracciones
              <span className="mt-0.5 block text-xs text-tenue">
                Marcalo para libra o metro, donde vender 1,5 tiene sentido. Sin
                marcar, para lo que se vende de a una: media gaseosa no se
                vende.
              </span>
            </span>
          </label>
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

export default QuickCreateDialog;
