"use client";

import React from "react";
import type { ParkedSale, SaleReceipt } from "@nicore/data";
import { Check, Printer, TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import type { Discount } from "@/components/pos/cart-panel";
import type { PrintFormat } from "@/components/sale-document/sale-document-print.helpers";
import { customerName, formatCordobas, formatTime } from "@/lib/pos-visual";
import TruncatedText from "@/components/ui/truncated-text";

const parseAmount = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/* ─── Descuento ────────────────────────────────────────────────────────── */

interface DiscountProps {
  gross: number;
  current: Discount | null;
  onClose: () => void;
  onApply: (discount: Discount | null) => void;
}

export const DiscountDialog = ({
  gross,
  current,
  onClose,
  onApply,
}: DiscountProps) => {
  const [type, setType] = React.useState<"PERCENTAGE" | "FIXED">(
    current?.discountType ?? "PERCENTAGE",
  );
  const [valueText, setValueText] = React.useState<string>(
    current ? String(current.value) : "",
  );

  const value = parseAmount(valueText);
  const exceeded = type === "PERCENTAGE" ? value > 100 : value > gross;
  const error = exceeded
    ? type === "PERCENTAGE"
      ? "Un descuento no puede pasar del 100 %."
      : `El descuento no puede pasar del total, que es ${formatCordobas(gross)}.`
    : null;

  const shortcuts =
    type === "PERCENTAGE" ? [5, 10, 15, 20] : [50, 100, 200, 500];

  return (
    <Modal
      title="Descuento de la venta"
      subtitle="Se aplica al total, no a una línea. El servidor lo reparte entre las líneas para calcular bien el impuesto."
      onClose={onClose}
      footer={
        <>
          <Button
            size="touch"
            variant="secondary"
            onClick={() => onApply(null)}
          >
            Quitar
          </Button>
          <Button
            size="touch"
            onClick={() => onApply({ discountType: type, value })}
            disabled={value <= 0 || exceeded}
          >
            Aplicar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["PERCENTAGE", "Porcentaje"],
              ["FIXED", "Monto fijo"],
            ] as const
          ).map(([option, label]) => (
            <button
              key={option}
              type="button"
              aria-pressed={type === option}
              onClick={() => {
                setType(option);
                setValueText("");
              }}
              className={`h-12 rounded-campo border text-sm font-semibold shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                type === option
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie text-texto hover:border-borde-3 hover:bg-superficie-2"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="discount-value"
            className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
          >
            {type === "PERCENTAGE"
              ? "Porcentaje sobre el total"
              : "Monto en córdobas"}
          </label>
          <input
            id="discount-value"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={valueText}
            onChange={(e) => setValueText(e.target.value)}
            placeholder="0"
            className="cifra h-14 w-full rounded-campo border border-borde bg-superficie px-4 text-right text-2xl font-bold text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {shortcuts.map((shortcut) => (
              <button
                key={shortcut}
                type="button"
                onClick={() => setValueText(String(shortcut))}
                className="cifra h-12 rounded-campo border border-borde bg-superficie px-4 text-[15px] font-semibold text-texto shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                {type === "PERCENTAGE"
                  ? `${shortcut} %`
                  : formatCordobas(shortcut)}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo bg-aviso-suave px-3.5 py-3 text-sm font-medium text-aviso-texto"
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

/* ─── Nota ─────────────────────────────────────────────────────────────── */

interface NoteProps {
  current: string;
  onClose: () => void;
  onSave: (note: string) => void;
}

export const NoteDialog = ({ current, onClose, onSave }: NoteProps) => {
  const [text, setText] = React.useState<string>(current);

  return (
    <Modal
      title="Nota de la venta"
      subtitle="Queda en el historial y sale en el ticket. Por ejemplo: “entrega el jueves” o “pidió factura”."
      onClose={onClose}
      footer={
        <>
          <Button size="touch" variant="secondary" onClick={() => onSave("")}>
            Quitar
          </Button>
          <Button size="touch" onClick={() => onSave(text.trim())}>
            Guardar
          </Button>
        </>
      }
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={240}
        placeholder="Escribí la nota…"
        aria-label="Nota de la venta"
        className="min-h-[110px] w-full resize-y rounded-campo border border-borde bg-superficie px-3.5 py-3 text-[15px] text-texto placeholder:text-tenue shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
      />
    </Modal>
  );
};

/* ─── Pausadas ─────────────────────────────────────────────────────────── */

interface ParkedSalesProps {
  sales: ParkedSale[];
  onClose: () => void;
  onResume: (uuid: string) => void;
  onDiscard: (uuid: string) => void;
  isBusy: boolean;
}

/**
 * Las ventas pausadas.
 *
 * Retomar una **pausa la que está en curso** antes de cargar la otra: perder la
 * venta abierta por atender a quien volvió sería el peor error posible en un
 * mostrador, y es lo que pasaría si simplemente se reemplazara el carrito.
 */
export const ParkedSalesDialog = ({
  sales,
  onClose,
  onResume,
  onDiscard,
  isBusy,
}: ParkedSalesProps) => (
  <Modal
    title="Ventas pausadas"
    subtitle="Se guardan como borrador y no tocan la caja ni el inventario hasta que se cobran."
    onClose={onClose}
    footer={
      <Button size="touch" variant="secondary" onClick={onClose}>
        Volver
      </Button>
    }
  >
    {sales.length === 0 ? (
      <p className="py-6 text-center text-sm text-tenue">
        No hay ninguna pausada.
      </p>
    ) : (
      <div className="grid gap-2">
        {sales.map((s) => (
          <div
            key={s.uuid}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-campo border border-borde bg-superficie-2 px-3.5 py-3"
          >
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-texto">
                <Money amount={s.total} />
                <span className="ml-2 text-xs font-normal text-tenue">
                  {formatTime(s.createdAt)}
                </span>
              </p>
              <TruncatedText className="text-[12.5px] text-tenue">
                {s.customer ? customerName(s.customer) : "Consumidor final"}
                {s.notes ? ` · ${s.notes}` : ""}
              </TruncatedText>
            </div>
            <div className="flex gap-1.5">
              <Button
                size="touch"
                onClick={() => onResume(s.uuid)}
                disabled={isBusy}
              >
                Retomar
              </Button>
              <Button
                size="touch"
                variant="ghost"
                onClick={() => onDiscard(s.uuid)}
                disabled={isBusy}
                aria-label="Descartar esta venta pausada"
              >
                ✕
              </Button>
            </div>
          </div>
        ))}
      </div>
    )}
  </Modal>
);

/* ─── Ticket ───────────────────────────────────────────────────────────── */

interface ReceiptProps {
  receipt: SaleReceipt;
  onClose: () => void;
  onCancelSale: () => void;
  /** Ausente (vista previa de ajustes): no se ofrece imprimir. */
  onPrint?: (format: PrintFormat) => void;
  isBusy: boolean;
  isPrinting?: boolean;
}

/**
 * El ticket, apenas se cobra.
 *
 * Enseña el vuelto en grande porque es lo que hay que decir en voz alta, y el
 * saldo del cliente cuando se fió, para poder decírselo sin abrir su cuenta.
 *
 * Y deja anular desde aquí. El error que se corrige en el punto de venta es el
 * de hace diez segundos —el producto equivocado, la cantidad de más—, y se
 * corrige con el cliente todavía enfrente. Mandarlo al historial a buscar la
 * venta es garantizar que no lo haga.
 */
export const ReceiptDialog = ({
  receipt,
  onClose,
  onCancelSale,
  onPrint,
  isBusy,
  isPrinting = false,
}: ReceiptProps) => (
  <Modal
    title={
      receipt.documentType === "INVOICE"
        ? "Factura registrada"
        : "Venta registrada"
    }
    subtitle={receipt.saleNumber}
    badge={
      <span className="grid h-8 w-8 place-items-center rounded-full bg-exito-suave text-exito-texto">
        <Check size={17} strokeWidth={2.5} aria-hidden="true" />
      </span>
    }
    onClose={onClose}
    footer={
      <>
        <Button
          size="touch"
          variant="ghost"
          onClick={onCancelSale}
          disabled={isBusy}
        >
          Anular
        </Button>
        {onPrint ? (
          <>
            <Button
              size="touch"
              variant="secondary"
              onClick={() => onPrint("letter")}
              disabled={isBusy || isPrinting}
            >
              Imprimir en carta
            </Button>
            <Button
              size="touch"
              variant="secondary"
              onClick={() => onPrint("80mm")}
              disabled={isBusy}
              loading={isPrinting}
              loadingText="Preparando…"
            >
              <Printer size={16} aria-hidden="true" />
              Imprimir
            </Button>
          </>
        ) : null}
        <Button size="touch" onClick={onClose} disabled={isBusy}>
          Siguiente venta
        </Button>
      </>
    }
  >
    <div className="space-y-4">
      {receipt.documentType === "INVOICE" ? (
        <p className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13.5px] text-tenue">
          <b className="font-semibold text-texto">
            {receipt.customerName ?? "Consumidor final"}
          </b>
          {receipt.customerTaxId ? ` · RUC ${receipt.customerTaxId}` : null}
        </p>
      ) : null}

      {receipt.changeTotal > 0 ? (
        <div className="rounded-campo bg-superficie-2 px-4 py-4 text-center">
          <p className="text-[11px] font-bold tracking-[0.07em] text-tenue uppercase">
            Vuelto
          </p>
          <p className="cifra mt-1 text-4xl font-bold tracking-tight text-texto">
            <Money amount={receipt.changeTotal} />
          </p>
        </div>
      ) : null}

      <dl className="grid gap-2 text-sm">
        {[
          ["Subtotal", receipt.subtotal],
          ...(receipt.discountTotal > 0
            ? ([["Descuento", receipt.discountTotal]] as Array<
                [string, number]
              >)
            : []),
          // El impuesto solo se pinta si de verdad hubo: una línea "IVA C$0.00"
          // en una tienda de cuota fija parece un fallo del sistema.
          ...(receipt.taxTotal > 0
            ? ([["Impuesto", receipt.taxTotal]] as Array<[string, number]>)
            : []),
          ["Total", receipt.total],
          ["Pagado", receipt.paidTotal],
          ...(receipt.creditAmount > 0
            ? ([["Quedó fiado", receipt.creditAmount]] as Array<
                [string, number]
              >)
            : []),
        ].map(([label, value]) => (
          <div
            key={label as string}
            className="flex items-baseline justify-between gap-3 border-b border-borde/60 pb-1.5 last:border-0"
          >
            <dt className="text-tenue">{label}</dt>
            <dd className="cifra font-semibold text-texto">
              <Money amount={value as number} />
            </dd>
          </div>
        ))}
      </dl>

      {receipt.customerBalance !== null ? (
        <p className="rounded-campo bg-aviso-suave px-3.5 py-3 text-[13.5px] font-medium text-aviso-texto">
          Con esta venta el cliente debe{" "}
          <b className="cifra">
            <Money amount={receipt.customerBalance} />
          </b>
          .
        </p>
      ) : null}
    </div>
  </Modal>
);
