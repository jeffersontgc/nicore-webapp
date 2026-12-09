"use client";

import React from "react";
import {
  fetchPaymentMethods,
  isValidRuc,
  normalizeRuc,
  type IrWithholdingInput,
  type PaymentMethod,
  type PurchaseReceiptRow,
  type SupplierOption,
} from "@nicore/data";
import { Info, TriangleAlert } from "lucide-react";

import IrWithholdingField from "@/components/ir-withholdings/ir-withholding-field";
import InvoiceLineRow from "@/components/purchases/invoice-line-row";
import InvoiceTotalsPanel from "@/components/purchases/invoice-totals";
import SupplierSelect from "@/components/purchases/supplier-select";
import VariantPicker from "@/components/inventory/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { useInvoiceLines } from "@/hooks/use-invoice-lines";
import { useIrWithholdingForm } from "@/hooks/use-ir-withholding-form";
import { addDaysToDate } from "@/lib/fechas";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  buildTaxRateByUuid,
  buildVatNotices,
  computeInvoiceTotals,
  isAdjustmentValid,
  parseAdjustment,
  resolveLineTaxUuids,
} from "@/lib/purchase-invoice";
import { toNumber } from "@/lib/purchase-labels";

const VAT_HELP =
  "En la factura del proveedor, los productos con * llevan IVA. Marcá cada línea igual que el papel.";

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
    supplierInvoiceDate: string;
    taxAdjustment: number;
    dueDate: string;
    paidNow: number;
    paymentMethodUuid?: string;
    /** Nulo = no retener. */
    irWithholding: IrWithholdingInput | null;
    notes: string;
    lines: Array<{
      variantUuid: string;
      quantity: number;
      unitCost: number;
      taxUuids: string[];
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
 * El IVA sale de los **impuestos del catálogo**, línea por línea: arranca con el
 * del producto y se alterna con un toque para que coincida con el papel. Si el
 * proveedor redondeó distinto, se corrige con un ajuste de hasta C$ 1,00.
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
  const { today } = useStoreToday(branchUuid);
  const [supplierUuid, setSupplierUuid] = React.useState<string>(
    receipt?.supplierUuid ?? "",
  );
  const [supplier, setSupplier] = React.useState<SupplierOption | null>(null);
  const [terms, setTerms] = React.useState<number>(0);
  const [invoiceNumber, setInvoiceNumber] = React.useState<string>("");
  const [invoiceDate, setInvoiceDate] = React.useState<string>(() => today());
  const [adjustment, setAdjustment] = React.useState<string>("");
  const [dueDate, setDueDate] = React.useState<string>("");
  const [paidNow, setPaidNow] = React.useState<string>("");
  const [methodUuid, setMethodUuid] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);

  const isFixedFeeSupplier = supplier?.fiscalRegime === "CUOTA_FIJA";
  const {
    lines,
    taxes,
    taxError,
    isLoadingReceipt,
    taxedUuids,
    canTurnOnVat,
    addLine,
    setField,
    removeLine,
    clearLines,
    toggleVat,
    setLineTax,
  } = useInvoiceLines({
    storeUuid,
    receiptUuid: receipt?.uuid ?? null,
    isFixedFeeSupplier,
  });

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

  const rateByUuid = React.useMemo(() => buildTaxRateByUuid(taxes), [taxes]);
  const adjustmentValue = parseAdjustment(adjustment);
  const isAdjustmentOk = isAdjustmentValid(adjustmentValue);
  const totals = computeInvoiceTotals(
    lines,
    rateByUuid,
    isFixedFeeSupplier,
    isAdjustmentOk ? adjustmentValue : 0,
  );
  const total = totals.total;
  const requestedPaid = Math.min(toNumber(paidNow), total);
  // La retención se propone marcada solo si la factura se paga en el acto.
  const withholding = useIrWithholdingForm({
    storeUuid,
    sourceType: "PURCHASE",
    supplierUuid: supplierUuid || undefined,
    documentSubtotal: totals.subtotal,
    isOffered: supplierUuid !== "" && lines.length > 0,
    defaultChecked: requestedPaid > 0,
  });
  const payable = total - withholding.amount;
  const paid = Math.min(requestedPaid, payable);
  const credit = payable - paid;

  const vatNotices = buildVatNotices({
    isFixedFeeSupplier,
    hasSupplierTaxId: isValidRuc(normalizeRuc(supplier?.taxId ?? "")),
    hasInvoiceNumber: invoiceNumber.trim() !== "",
    hasVat: totals.vatBeforeAdjustment > 0,
  });

  const selectedMethod = methods.find((m) => m.uuid === methodUuid);
  const isCash = selectedMethod?.type === "CASH";

  const canSave =
    supplierUuid !== "" &&
    lines.length > 0 &&
    lines.every(
      (line) => toNumber(line.quantity) > 0 && toNumber(line.unitCost) >= 0,
    ) &&
    isAdjustmentOk &&
    !withholding.isBlocking &&
    invoiceDate !== "" &&
    (paid === 0 || methodUuid !== "");

  /** Vencimiento sugerido con el plazo del proveedor. */
  const suggestedDue = (days: number): string => addDaysToDate(today(), days);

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
                supplierInvoiceDate: invoiceDate,
                taxAdjustment: totals.vatBeforeAdjustment > 0 ? adjustmentValue : 0,
                dueDate,
                paidNow: paid,
                ...(paid > 0 && { paymentMethodUuid: methodUuid }),
                irWithholding: withholding.input,
                notes: notes.trim(),
                lines: lines.map((line) => ({
                  variantUuid: line.variantUuid,
                  quantity: toNumber(line.quantity),
                  unitCost: toNumber(line.unitCost),
                  taxUuids: resolveLineTaxUuids(line, isFixedFeeSupplier),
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
            onResolved={setSupplier}
            onChange={(uuid, chosen) => {
              setSupplierUuid(uuid);
              const days = chosen?.paymentTermsDays ?? 0;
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
            <label htmlFor="invoice-date" className={LABEL}>
              Fecha de la factura
            </label>
            <input
              id="invoice-date"
              type="date"
              value={invoiceDate}
              max={today()}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className={`cifra ${FIELD}`}
            />
            <p className="mt-1.5 text-xs text-tenue">
              La que trae el papel, no la de hoy.
            </p>
          </div>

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
                  clearLines();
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
            onPick={(row) => void addLine(row)}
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

        {taxError ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-aviso/30 bg-aviso/12 px-3.5 py-3 text-sm font-medium text-aviso"
          >
            <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0" />
            {taxError}
          </p>
        ) : null}

        {lines.length > 0 ? (
          <div className="grid gap-2">
            <span className={LABEL}>Lo facturado</span>
            <p className="flex items-start gap-2 text-[13px] text-tenue">
              <Info size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
              {VAT_HELP}
            </p>
            {lines.map((line) => (
              <InvoiceLineRow
                key={line.variantUuid}
                line={line}
                taxUuids={resolveLineTaxUuids(line, isFixedFeeSupplier)}
                taxes={taxes}
                taxedUuids={taxedUuids}
                canTurnOnVat={canTurnOnVat}
                onFieldChange={setField}
                onToggleVat={toggleVat}
                onTaxChange={setLineTax}
                onRemove={removeLine}
              />
            ))}

            <InvoiceTotalsPanel
              totals={totals}
              adjustment={adjustment}
              isAdjustmentValid={isAdjustmentOk}
              canAdjust={totals.vatBeforeAdjustment > 0}
              onAdjustmentChange={setAdjustment}
              withheldAmount={withholding.amount}
            />

            {vatNotices.length > 0 ? (
              <ul className="grid gap-1 rounded-campo bg-superficie-2 px-3.5 py-3 text-[13px] text-tenue">
                {vatNotices.map((notice) => (
                  <li key={notice}>{notice}</li>
                ))}
              </ul>
            ) : null}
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

        <IrWithholdingField
          form={withholding}
          idPrefix="invoice-withholding"
          uncheckedNotice="Si se registra a crédito, la retención se propondrá al pagar."
        />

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
