"use client";

import React from "react";
import type { PosCustomer } from "@nicore/data";
import { ShoppingCart } from "lucide-react";

import {
  CartActions,
  CartLineRow,
  CustomerPicker,
  EmptyCart,
  ParkControls,
  Totals,
} from "@/components/pos/templates/parts";
import useDarkTheme from "@/hooks/useDarkTheme";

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
  const pieces = lines.reduce((sum, line) => sum + line.quantity, 0);
  const hasLines = lines.length > 0;

  return (
    <aside
      className="flex min-h-0 flex-col border-borde bg-superficie sm:border-l"
      aria-label="Carrito"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-borde-2 px-3.5 py-2.5">
        <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-tight text-texto">
          <ShoppingCart size={19} strokeWidth={1.9} aria-hidden="true" />
          Carrito
        </h2>

        <div className="ml-auto">
          <ParkControls
            hasLines={hasLines}
            isBusy={isBusy}
            parkedCount={parkedCount}
            onPark={onPark}
            onViewParked={onViewParked}
          />
        </div>
      </div>

      <div className="border-b border-borde-2 px-3.5 py-2.5">
        <CustomerPicker
          customers={customers}
          value={customerUuid}
          onChange={onCustomer}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!hasLines ? (
          <EmptyCart hint="Tocá un producto de la rejilla, o escaneá el código en el buscador de la izquierda." />
        ) : (
          <ul>
            {lines.map((line) => (
              <CartLineRow
                key={line.variantUuid}
                line={line}
                isDark={isDark}
                onQuantity={onQuantity}
                onRemove={onRemove}
                allowsNegativeStock={allowsNegativeStock}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-borde-2 bg-superficie-2 px-3.5 py-3">
        <Totals
          discount={discount}
          discountTotal={discountTotal}
          taxTotal={taxTotal}
          note={note}
          pieces={pieces}
          total={total}
          isCalculating={isTotalCalculating}
          errorMessage={totalError}
          onRetry={onRetryTotal}
        />
      </div>

      <div className="px-3.5 pt-0 pb-3">
        <CartActions
          hasLines={hasLines}
          isBusy={isBusy}
          isChargeBlocked={isTotalPending}
          discount={discount}
          note={note}
          onDiscount={onDiscount}
          onNote={onNote}
          onCharge={onCharge}
          onClear={onClear}
        />
      </div>
    </aside>
  );
};

export default CartPanel;
