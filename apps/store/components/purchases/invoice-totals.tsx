"use client";

import React from "react";

import Money from "@/components/ui/money";
import type { InvoiceTotals } from "@/lib/purchase-invoice";
import { MAX_VAT_ROUNDING_ADJUSTMENT } from "@/lib/vat";

interface InvoiceTotalsPanelProps {
  totals: InvoiceTotals;
  /** El texto del ajuste, tal como se teclea. */
  adjustment: string;
  isAdjustmentValid: boolean;
  /** Solo hay ajuste que hacer si la factura lleva IVA. */
  canAdjust: boolean;
  onAdjustmentChange: (value: string) => void;
  /** Retención IR que se aplicaría; 0 = no se muestra. */
  withheldAmount?: number;
}

const ADJUSTMENT_ERROR_ID = "invoice-adjustment-error";

/** Subtotal, IVA, ajuste por redondeo del proveedor y total. */
const InvoiceTotalsPanel = ({
  totals,
  adjustment,
  isAdjustmentValid,
  canAdjust,
  onAdjustmentChange,
  withheldAmount = 0,
}: InvoiceTotalsPanelProps) => {
  const rows: Array<[label: string, value: number, isStrong: boolean]> = [
    ["Subtotal", totals.subtotal, false],
    ["IVA", totals.taxTotal, false],
    ["Total", totals.total, true],
    ...(withheldAmount > 0
      ? ([
          ["Retención IR", -withheldAmount, false],
          ["A pagar al proveedor", totals.total - withheldAmount, true],
        ] as Array<[string, number, boolean]>)
      : []),
  ];

  return (
    <div className="grid gap-3">
      <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
        {rows.map(([label, value, isStrong]) => (
          <div
            key={label}
            className={`flex items-baseline justify-between gap-3 px-3.5 py-2.5 ${
              isStrong ? "bg-superficie-2" : "bg-superficie"
            }`}
          >
            <span
              className={
                isStrong
                  ? "text-sm font-semibold text-texto"
                  : "text-sm text-tenue"
              }
            >
              {label}
            </span>
            <b
              className={`cifra ${isStrong ? "text-lg font-bold" : "font-semibold"} text-texto`}
            >
              <Money amount={value} />
            </b>
          </div>
        ))}
      </div>

      {canAdjust ? (
        <div className="sm:max-w-xs">
          <label
            htmlFor="invoice-adjustment"
            className="mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
          >
            Ajuste por redondeo (opcional)
          </label>
          <input
            id="invoice-adjustment"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={adjustment}
            onChange={(e) => onAdjustmentChange(e.target.value)}
            placeholder="0.00"
            aria-invalid={isAdjustmentValid ? undefined : true}
            aria-describedby={isAdjustmentValid ? undefined : ADJUSTMENT_ERROR_ID}
            className="cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-right text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
          />
          {isAdjustmentValid ? (
            <p className="mt-1.5 text-xs text-tenue">
              Solo si el IVA del papel difiere por centavos. Máximo C${" "}
              {MAX_VAT_ROUNDING_ADJUSTMENT.toFixed(2)}, en más o en menos.
            </p>
          ) : (
            <p
              id={ADJUSTMENT_ERROR_ID}
              className="mt-1.5 text-sm font-medium text-error-texto"
            >
              El ajuste no puede pasar de C${" "}
              {MAX_VAT_ROUNDING_ADJUSTMENT.toFixed(2)}. Si la diferencia es
              mayor, revisá el IVA de las líneas.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
};

export default InvoiceTotalsPanel;
