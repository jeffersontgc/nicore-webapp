"use client";

import React from "react";
import type { Barcode as BarcodeRow, Variant } from "@nicore/data";
import { Barcode, Star, Trash2, TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import Modal from "@/components/ui/modal";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  variant: Variant;
  onClose: () => void;
  onAdd: (values: { barcode: string; label: string }) => void;
  onRemove: (uuid: string) => void;
  onSetPrimary: (uuid: string) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";

/**
 * Los códigos de barras de una variante.
 *
 * **Son varios a propósito.** El proveedor cambia el empaque y el mismo
 * producto empieza a llegar con código nuevo mientras el viejo sigue en el
 * estante durante meses; o se compra lo mismo a dos distribuidores. Con un solo
 * código hay que elegir cuál funciona, y el otro le da "producto no encontrado"
 * al cajero con la fila esperando.
 *
 * El principal es el que se muestra y el que se imprimiría. Solo puede haber
 * uno, y si se borra ese, otro toma su lugar: una variante con tres códigos y
 * ninguno principal no tiene cuál enseñar.
 */
const BarcodeDialog = ({
  variant,
  onClose,
  onAdd,
  onRemove,
  onSetPrimary,
  isBusy,
  error,
}: Props) => {
  const [code, setCode] = React.useState<string>("");
  const [label, setLabel] = React.useState<string>("");
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const add = (): void => {
    if (!code.trim()) return;
    onAdd({ barcode: code.trim(), label: label.trim() });
    setCode("");
    setLabel("");
    inputRef.current?.focus();
  };

  return (
    <Modal
      title="Códigos de barras"
      subtitle={variant.name ? `${variant.name} · ${variant.sku}` : variant.sku}
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Listo
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_150px_auto]">
          <div className="relative min-w-0">
            <Barcode
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
            />
            <input
              ref={inputRef}
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value.trim())}
              onKeyDown={(e) => {
                // El lector termina con Enter: agregar ahí deja pasar códigos
                // uno tras otro sin tocar el ratón.
                if (e.key !== "Enter") return;
                e.preventDefault();
                add();
              }}
              placeholder="Escaneá o escribí"
              aria-label="Código de barras nuevo"
              className={`cifra pl-11 ${FIELD}`}
            />
          </div>
          <input
            type="text"
            autoComplete="off"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Nota"
            aria-label="Nota del código"
            className={FIELD}
          />
          <Button onClick={add} disabled={!code.trim() || isBusy}>
            Agregar
          </Button>
        </div>

        <p className="text-xs text-tenue">
          Poné el cursor en el campo y pasá el lector: escribe el código y manda
          Enter, igual que un teclado.
        </p>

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

        {variant.barcodes.length === 0 ? (
          <EmptyState
            icon={Barcode}
            title="Esta variante no tiene códigos"
            description="Sin código hay que buscarla por nombre, y eso frena la caja."
          />
        ) : (
          <ul className="grid gap-2">
            {variant.barcodes.map((row: BarcodeRow) => (
              <li
                key={row.uuid}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="cifra truncate text-[15px] font-semibold text-texto">
                    {row.barcode}
                  </p>
                  <TruncatedText className="text-xs text-tenue">
                    {row.isPrimary ? "Principal" : (row.label ?? "—")}
                  </TruncatedText>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onSetPrimary(row.uuid)}
                    disabled={row.isPrimary || isBusy}
                    aria-label={`Marcar ${row.barcode} como principal`}
                    title="Marcar como principal"
                    className={`grid h-9 w-9 max-sm:h-11 max-sm:w-11 pointer-coarse:h-11 pointer-coarse:w-11 place-items-center rounded-campo transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                      row.isPrimary
                        ? "text-violeta"
                        : "text-tenue hover:bg-violeta-suave hover:text-violeta-texto"
                    }`}
                  >
                    <Star
                      size={16}
                      aria-hidden="true"
                      fill={row.isPrimary ? "currentColor" : "none"}
                    />
                  </button>
                  <Button
                    type="button"
                    onClick={() => onRemove(row.uuid)}
                    disabled={isBusy}
                    aria-label={`Quitar ${row.barcode}`}
                    variant="dangerGhost"
                    size="md"
                    iconOnly
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};

export default BarcodeDialog;
