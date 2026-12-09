"use client";

import React from "react";
import type { PosCustomer } from "@nicore/data";
import { Pause, ShoppingCart, Trash2 } from "lucide-react";

import Money from "@/components/ui/money";
import { TotalStatus } from "@/components/pos/templates/parts";
import useDarkTheme from "@/hooks/useDarkTheme";
import { customerName, formatQuantity, portraitOf } from "@/lib/pos-visual";

/** Una línea del carrito, tal como la maneja la pantalla. */
export interface CartLine {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string;
  categoryName: string;
  unit: string;
  price: number;
  quantity: number;
  /** Existencia conocida al agregarla, para avisar antes de cobrar. */
  stock: number;
}

export interface Discount {
  discountType: "PERCENTAGE" | "FIXED";
  value: number;
}

interface Props {
  lines: CartLine[];
  /** Si la tienda deja vender lo que no tiene: apaga o no el «+» al tope. */
  allowsNegativeStock: boolean;
  onQuantity: (variantUuid: string, delta: number) => void;
  onRemove: (variantUuid: string) => void;
  customers: PosCustomer[];
  customerUuid: string;
  onCustomer: (uuid: string) => void;
  discount: Discount | null;
  note: string;
  total: number;
  taxTotal: number;
  discountTotal: number;
  isTotalPending: boolean;
  isTotalCalculating: boolean;
  totalError: string | null;
  onRetryTotal: () => void;
  parkedCount: number;
  onPark: () => void;
  onViewParked: () => void;
  onDiscount: () => void;
  onNote: () => void;
  onCharge: () => void;
  onClear: () => void;
  isBusy: boolean;
}

/** Miniatura de la línea: el mismo retrato de la rejilla, más chico. */
const Thumbnail = ({
  categoryName,
  isDark,
}: {
  categoryName: string;
  isDark: boolean;
}) => {
  const { glyph, background, ink } = portraitOf(categoryName, isDark);

  return (
    <span
      aria-hidden="true"
      className="grid h-9.5 w-9.5 place-items-center rounded-lg"
      style={{ background, color: ink }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={glyph} />
      </svg>
    </span>
  );
};

/** Cuánto rebaja el descuento sobre el bruto. */
export const discountAmount = (
  gross: number,
  discount: Discount | null,
): number => {
  if (!discount) return 0;
  const value =
    discount.discountType === "PERCENTAGE"
      ? (gross * discount.value) / 100
      : discount.value;
  return Math.min(Math.max(value, 0), gross);
};

/**
 * El carrito.
 *
 * El total, el impuesto y el descuento vienen de la vista previa del servidor
 * (el mismo cálculo que el cobro). Mientras no correspondan al carrito actual,
 * se muestra el último valor válido como «Calculando…» y no se puede cobrar.
 */
const CartPanel = ({
  lines,
  allowsNegativeStock,
  onQuantity,
  onRemove,
  customers,
  customerUuid,
  onCustomer,
  discount,
  note,
  total,
  taxTotal,
  discountTotal,
  isTotalPending,
  isTotalCalculating,
  totalError,
  onRetryTotal,
  parkedCount,
  onPark,
  onViewParked,
  onDiscount,
  onNote,
  onCharge,
  onClear,
  isBusy,
}: Props) => {
  const isDark = useDarkTheme();
  const pieces = lines.reduce((a, l) => a + l.quantity, 0);
  const hasLines = lines.length > 0;

  return (
    <aside
      className="flex min-h-0 flex-col border-borde bg-superficie sm:border-l"
      aria-label="Carrito"
    >
      <div className="flex items-center gap-2 border-b border-borde px-3.5 py-2.5">
        <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-texto">
          <ShoppingCart size={19} strokeWidth={1.9} aria-hidden="true" />
          Carrito
        </h2>

        <button
          type="button"
          onClick={onPark}
          disabled={!hasLines || isBusy}
          title="Guardar esta venta y atender a otro cliente"
          className="ml-auto flex h-8 items-center gap-1.5 rounded-full border border-borde px-2.5 text-[12.5px] font-semibold text-tenue transition-colors hover:border-violeta hover:text-violeta-texto disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <Pause size={13} aria-hidden="true" />
          Pausar
        </button>

        {parkedCount > 0 ? (
          <button
            type="button"
            onClick={onViewParked}
            className="flex h-8 items-center gap-1.5 rounded-full border border-borde px-2.5 text-[12.5px] font-semibold text-tenue transition-colors hover:border-violeta hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            Pausadas
            <b className="cifra grid h-5 min-w-5 place-items-center rounded-full bg-violeta px-1.5 text-xs text-sobre-violeta">
              {parkedCount}
            </b>
          </button>
        ) : null}
      </div>

      <div className="relative border-b border-borde px-3.5 py-2.5">
        <select
          value={customerUuid}
          onChange={(e) => onCustomer(e.target.value)}
          aria-label="Cliente de la venta"
          className="h-10.5 w-full appearance-none rounded-campo border border-borde bg-superficie-2 pr-9 pl-3.5 text-sm text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
        >
          <option value="">Consumidor final</option>
          {customers.map((c) => (
            <option key={c.uuid} value={c.uuid}>
              {customerName(c)}
              {c.creditEnabled ? " · fía" : ""}
            </option>
          ))}
        </select>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-7 -translate-y-1/2 text-tenue"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!hasLines ? (
          <div className="px-6 py-12 text-center text-tenue">
            <p className="mb-1.5 text-base font-semibold text-texto">
              El carrito está vacío
            </p>
            <p className="text-[13.5px] leading-relaxed">
              Tocá un producto de la rejilla, o escaneá el código en el buscador
              de la izquierda.
            </p>
          </div>
        ) : (
          lines.map((l) => (
            <div
              key={l.variantUuid}
              className="grid grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-borde px-3.5 py-2 transition-colors hover:bg-superficie-2"
            >
              <Thumbnail categoryName={l.categoryName} isDark={isDark} />

              <div className="min-w-0">
                <p className="truncate text-[13.5px] leading-tight font-medium text-texto">
                  {l.productName}
                </p>
                <p className="cifra text-[11.5px] text-tenue">
                  <Money amount={l.price} /> / {l.unit}
                </p>

                <div className="mt-1 flex w-fit items-center gap-px rounded-full bg-superficie-2 p-0.5">
                  <button
                    type="button"
                    onClick={() => onQuantity(l.variantUuid, -1)}
                    aria-label={`Uno menos de ${l.productName}`}
                    className="grid h-7 w-7 place-items-center rounded-full text-base text-tenue transition-colors hover:bg-violeta-suave hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violeta"
                  >
                    −
                  </button>
                  <span className="cifra min-w-6.5 text-center text-[13.5px] font-bold text-texto">
                    {formatQuantity(l.quantity)}
                  </span>
                  {/* Apagado cuando ya se llevan todas las que hay: el tope
                      lo aplica `pos-view` de todas formas, pero un «+» que se
                      puede pulsar y no hace nada es peor que uno apagado. */}
                  <button
                    type="button"
                    onClick={() => onQuantity(l.variantUuid, 1)}
                    disabled={!allowsNegativeStock && l.quantity >= l.stock}
                    aria-label={
                      !allowsNegativeStock && l.quantity >= l.stock
                        ? `No queda más ${l.productName}`
                        : `Uno más de ${l.productName}`
                    }
                    className="grid h-7 w-7 place-items-center rounded-full text-base text-tenue transition-colors hover:bg-violeta-suave hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  onClick={() => onRemove(l.variantUuid)}
                  aria-label={`Quitar ${l.productName}`}
                  className="grid h-7 w-7 place-items-center rounded-md text-tenue transition-colors hover:bg-error/12 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violeta"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
                <span className="text-[14.5px] font-bold whitespace-nowrap text-texto">
                  <Money amount={l.price * l.quantity} />
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="grid gap-1.5 border-t border-borde px-3.5 py-2.5">
        <div className="flex items-baseline justify-between text-[13px] text-tenue">
          <span>Artículos</span>
          <b className="cifra font-semibold text-texto">{formatQuantity(pieces)}</b>
        </div>

        {discount ? (
          <div className="flex items-baseline justify-between text-[13px] text-tenue">
            <span>
              Descuento
              {discount.discountType === "PERCENTAGE"
                ? ` ${discount.value} %`
                : ""}
            </span>
            <b className="cifra font-semibold text-exito">
              − <Money amount={discountTotal} />
            </b>
          </div>
        ) : null}

        {taxTotal > 0 ? (
          <div className="flex items-baseline justify-between text-[13px] text-tenue">
            <span>Impuesto</span>
            <b className="cifra font-semibold text-texto">
              <Money amount={taxTotal} />
            </b>
          </div>
        ) : null}

        {note ? (
          <p className="flex items-start gap-1.5 rounded-campo bg-superficie-2 px-2.5 py-1.5 text-[12.5px] text-tenue">
            <b className="font-semibold text-texto">Nota:</b> {note}
          </p>
        ) : null}

        <div className="mt-0.5 flex items-center justify-between border-t border-borde pt-2">
          <span className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            Total
          </span>
          <b className="cifra text-[26px] font-bold tracking-tight text-texto">
            <Money amount={total} />
          </b>
        </div>
        <TotalStatus
          isCalculating={isTotalCalculating}
          errorMessage={totalError}
          onRetry={onRetryTotal}
        />
      </div>

      <div className="grid gap-1.5 px-3.5 pb-3">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onDiscount}
            disabled={!hasLines}
            aria-pressed={Boolean(discount)}
            className={`h-10 rounded-campo border text-sm font-semibold transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              discount
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta hover:text-violeta-texto"
            }`}
          >
            Descuento
          </button>
          <button
            type="button"
            onClick={onNote}
            disabled={!hasLines}
            aria-pressed={Boolean(note)}
            className={`h-10 rounded-campo border text-sm font-semibold transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              note
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta hover:text-violeta-texto"
            }`}
          >
            Nota
          </button>
        </div>

        <button
          type="button"
          onClick={onCharge}
          disabled={!hasLines || isBusy || isTotalPending}
          className="grid h-12.5 place-items-center rounded-campo bg-violeta text-[16.5px] font-semibold text-sobre-violeta transition-colors hover:bg-violeta-hondo disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          Cobrar
        </button>

        <button
          type="button"
          onClick={onClear}
          disabled={!hasLines || isBusy}
          className="h-8 rounded-campo text-[13px] font-medium text-tenue transition-colors hover:bg-error/10 hover:text-error disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          Limpiar carrito
        </button>
      </div>
    </aside>
  );
};

export default CartPanel;
