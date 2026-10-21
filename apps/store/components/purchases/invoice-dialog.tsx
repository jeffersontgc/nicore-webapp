"use client";

import React from "react";
import {
  fetchPaymentMethods,
  fetchReceiptLines,
  type InventoryStockRow as StockRow,
  type PaymentMethod,
  type PurchaseReceiptRow,
} from "@nicore/data";
import { Trash2, TriangleAlert } from "lucide-react";

import SupplierSelect from "@/components/purchases/supplier-select";
import VariantPicker from "@/components/inventory/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { toNumber } from "@/lib/purchase-labels";

/** Una línea facturada mientras se escribe. */
interface InvoiceLine {
  variantUuid: string;
  productName: string;
  unit: string;
  quantity: string;
  unitCost: string;
  taxAmount: string;
}

interface Props {
  storeUuid: string;
  branchUuid: string;
  branches: Array<{ uuid: string; name: string }>;
  onBranch: (uuid: string) => void;
  /** La recepción que se está facturando, si se abrió desde una. */
  receipt: PurchaseReceiptRow | null;
  onClose: () => void;
  onSave: (values: {
    supplierUuid: string;
    receiptUuid?: string;
    supplierInvoiceNumber: string;
    dueDate: string;
    paidNow: number;
    paymentMethodUuid?: string;
    notes: string;
    lines: Array<{
      variantUuid: string;
      quantity: number;
      unitCost: number;
      taxAmount?: number;
    }>;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Registrar la factura del proveedor.
 *
 * **Es el paso que crea la deuda**, y por eso va aparte de la recepción: la
 * mercadería llega el martes y el papel el viernes, y hasta que llega el papel
 * no hay nada que pagar.
 *
 * **No mueve inventario.** Eso ya pasó al recibir; hacerlo otra vez duplicaría
 * la existencia. La pantalla lo dice, porque es lo primero que preocupa a quien
 * la usa por primera vez.
 *
 * El impuesto se escribe **tal como viene en el papel**, no se calcula: el
 * proveedor redondea a su manera y una factura que no cuadra al centavo con la
 * suya es una discusión cada mes.
 */
const InvoiceDialog = ({
  storeUuid,
  branchUuid,
  branches,
  onBranch,
  receipt,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [supplierUuid, setSupplierUuid] = React.useState<string>(
    receipt?.supplierUuid ?? "",
  );
  const [terms, setTerms] = React.useState<number>(0);
  const [invoiceNumber, setInvoiceNumber] = React.useState<string>("");
  const [dueDate, setDueDate] = React.useState<string>("");
  const [paidNow, setPaidNow] = React.useState<string>("");
  const [methodUuid, setMethodUuid] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [lines, setLines] = React.useState<InvoiceLine[]>([]);
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);
  const [isLoadingReceipt, setIsLoadingReceipt] = React.useState<boolean>(
    Boolean(receipt),
  );

  React.useEffect((): (() => void) => {
    let active = true;
    fetchPaymentMethods(storeUuid)
      .then((list) => {
        if (active) setMethods(list.filter((m) => m.type !== "CREDIT"));
      })
      .catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [storeUuid]);

  // Con recepción, las líneas vienen puestas con lo que entró y su costo: es lo
  // que el proveedor va a facturar, y corregirlo es la excepción.
  React.useEffect((): (() => void) => {
    if (!receipt) return () => undefined;
    let active = true;

    fetchReceiptLines(storeUuid, receipt.uuid)
      .then((rows) => {
        if (!active) return;
        setLines(
          rows.map((row) => ({
            variantUuid: row.variantUuid,
            productName: row.productName,
            unit: row.unit,
            quantity: String(row.quantity),
            unitCost: String(row.unitCost),
            taxAmount: "",
          })),
        );
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setIsLoadingReceipt(false);
      });

    return (): void => {
      active = false;
    };
  }, [storeUuid, receipt]);

  const add = (row: StockRow): void => {
    setLines((current) => [
      ...current,
      {
        variantUuid: row.variantUuid,
        productName: row.productName,
        unit: row.unit,
        quantity: "",
        unitCost: row.averageCost > 0 ? String(row.averageCost) : "",
        taxAmount: "",
      },
    ]);
  };

  const subtotal = lines.reduce(
    (sum, line) => sum + toNumber(line.quantity) * toNumber(line.unitCost),
    0,
  );
  const taxTotal = lines.reduce((sum, line) => sum + toNumber(line.taxAmount), 0);
  const total = subtotal + taxTotal;
  const paid = Math.min(toNumber(paidNow), total);
  const credit = total - paid;

  const selectedMethod = methods.find((m) => m.uuid === methodUuid);
  const isCash = selectedMethod?.type === "CASH";

  const canSave =
    supplierUuid !== "" &&
    lines.length > 0 &&
    lines.every(
      (line) => toNumber(line.quantity) > 0 && toNumber(line.unitCost) >= 0,
    ) &&
    (paid === 0 || methodUuid !== "");

  /** Vencimiento sugerido con el plazo del proveedor. */
  const suggestedDue = (days: number): string => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
  };

  return (
    <Modal
      title={receipt ? `Facturar ${receipt.receiptNumber}` : "Nueva factura"}
      subtitle="El papel del proveedor. Crea la deuda; no vuelve a mover inventario."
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
                ...(receipt && { receiptUuid: receipt.uuid }),
                supplierInvoiceNumber: invoiceNumber.trim(),
                dueDate,
                paidNow: paid,
                ...(paid > 0 && { paymentMethodUuid: methodUuid }),
                notes: notes.trim(),
                lines: lines.map((line) => ({
                  variantUuid: line.variantUuid,
                  quantity: toNumber(line.quantity),
                  unitCost: toNumber(line.unitCost),
                  ...(toNumber(line.taxAmount) > 0 && {
                    taxAmount: toNumber(line.taxAmount),
                  }),
                })),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Registrando…"
          >
            Registrar la factura
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13px] text-tenue">
          La mercadería ya entró al inventario con la recepción. Esta factura
          solo registra <b className="font-semibold text-texto">lo que se debe</b>.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <SupplierSelect
            storeUuid={storeUuid}
            value={supplierUuid}
            onChange={(uuid, supplier) => {
              setSupplierUuid(uuid);
              const days = supplier?.paymentTermsDays ?? 0;
              setTerms(days);
              if (days > 0) setDueDate(suggestedDue(days));
            }}
            disabled={Boolean(receipt)}
          />

          <div>
            <label htmlFor="invoice-number" className={LABEL}>
              Número de la factura
            </label>
            <input
              id="invoice-number"
              type="text"
              autoComplete="off"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="El que trae el papel"
              className={`cifra ${FIELD}`}
            />
            <p className="mt-1.5 text-xs text-tenue">
              Es por el que va a preguntar el proveedor cuando llame.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="invoice-due" className={LABEL}>
              Vence
            </label>
            <input
              id="invoice-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`cifra ${FIELD}`}
            />
            <p className="mt-1.5 text-xs text-tenue">
              {terms > 0
                ? `Sugerido con los ${terms} días de plazo del proveedor.`
                : "Sin fecha, la factura queda sin orden en la lista de pagos."}
            </p>
          </div>

          {branches.length > 1 && !receipt ? (
            <div>
              <label htmlFor="invoice-branch" className={LABEL}>
                Sucursal
              </label>
              <select
                id="invoice-branch"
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
        </div>

        {!receipt ? (
          <VariantPicker
            storeUuid={storeUuid}
            branchUuid={branchUuid}
            chosen={lines.map((line) => line.variantUuid)}
            onPick={add}
            label="Agregar producto a la factura"
            placeholder="Buscá lo que viene en el papel…"
          />
        ) : null}

        {isLoadingReceipt ? (
          <div className="space-y-2" role="status" aria-live="polite">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-11 animate-pulse rounded-campo bg-superficie-2"
              />
            ))}
            <span className="sr-only">Cargando la recepción…</span>
          </div>
        ) : null}

        {lines.length > 0 ? (
          <div className="grid gap-2">
            <span className={LABEL}>Lo facturado</span>
            {lines.map((line) => (
              <div
                key={line.variantUuid}
                className="grid grid-cols-[minmax(0,1fr)_80px_92px_92px_auto] items-center gap-2 rounded-campo border border-borde bg-superficie-2 px-3 py-2.5"
              >
                <p className="truncate text-[14.5px] font-medium text-texto">
                  {line.productName}
                </p>

                {(
                  [
                    ["quantity", "cant.", `Cantidad de ${line.productName}`],
                    ["unitCost", "costo", `Costo de ${line.productName}`],
                    ["taxAmount", "impto.", `Impuesto de ${line.productName}`],
                  ] as const
                ).map(([field, placeholder, aria]) => (
                  <input
                    key={field}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={line[field]}
                    onChange={(e) =>
                      setLines((current) =>
                        current.map((item) =>
                          item.variantUuid === line.variantUuid
                            ? { ...item, [field]: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder={placeholder}
                    aria-label={aria}
                    className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-2 text-right text-[14px] text-texto placeholder:text-xs placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                  />
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setLines((current) =>
                      current.filter(
                        (item) => item.variantUuid !== line.variantUuid,
                      ),
                    )
                  }
                  aria-label={`Quitar ${line.productName}`}
                  className="grid h-11 w-11 place-items-center rounded-campo text-tenue transition-colors hover:bg-error/10 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ))}

            <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
              {[
                ["Subtotal", subtotal, false],
                ["Impuesto", taxTotal, false],
                ["Total", total, true],
              ].map(([label, value, strong]) => (
                <div
                  key={label as string}
                  className={`flex items-baseline justify-between gap-3 px-3.5 py-2.5 ${
                    strong ? "bg-superficie-2" : "bg-superficie"
                  }`}
                >
                  <span
                    className={
                      strong
                        ? "text-sm font-semibold text-texto"
                        : "text-sm text-tenue"
                    }
                  >
                    {label}
                  </span>
                  <b
                    className={`cifra ${strong ? "text-lg font-bold" : "font-semibold"} text-texto`}
                  >
                    <Money amount={value as number} />
                  </b>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="invoice-paid" className={LABEL}>
              Se paga ahora (opcional)
            </label>
            <input
              id="invoice-paid"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={paidNow}
              onChange={(e) => setPaidNow(e.target.value)}
              placeholder="0.00"
              className={`cifra text-right ${FIELD}`}
            />
          </div>

          {paid > 0 ? (
            <div>
              <label htmlFor="invoice-method" className={LABEL}>
                Con qué se paga
              </label>
              <select
                id="invoice-method"
                value={methodUuid}
                onChange={(e) => setMethodUuid(e.target.value)}
                className={FIELD}
              >
                <option value="">Elegí la forma de pago</option>
                {methods.map((method) => (
                  <option key={method.uuid} value={method.uuid}>
                    {method.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {isCash && paid > 0 ? (
          <p className="rounded-campo bg-aviso/12 px-3.5 py-2.5 text-[13px] font-medium text-aviso">
            Pagar en efectivo saca el dinero de la caja abierta y queda como
            retiro en el arqueo. Hace falta tener la caja abierta.
          </p>
        ) : null}

        {total > 0 ? (
          <p className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13.5px] text-tenue">
            {credit > 0 ? (
              <>
                Quedan debiéndose{" "}
                <b className="cifra font-semibold text-texto">
                  <Money amount={credit} />
                </b>
                {dueDate ? ` para el ${dueDate}.` : "."}
              </>
            ) : (
              "La factura queda pagada por completo."
            )}
          </p>
        ) : null}

        <div>
          <label htmlFor="invoice-notes" className={LABEL}>
            Nota (opcional)
          </label>
          <textarea
            id="invoice-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
            placeholder="Condiciones, descuentos acordados…"
            className="min-h-[72px] w-full resize-y rounded-campo border border-borde bg-superficie-2 px-3.5 py-3 text-[15px] text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-3.5 py-3 text-sm font-medium text-error"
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

export default InvoiceDialog;
