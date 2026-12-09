"use client";

import React from "react";
import {
  fetchPaymentMethods,
  fetchSuppliers,
  getRucError,
  normalizeRuc,
  supplierName,
  type ExpenseCategoryItem,
  type ExpenseDetail,
  type ExpenseLineValues,
  type IrWithholdingInput,
  type PaymentMethod,
  type ShellBranch,
  type SupplierOption,
} from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import IrWithholdingField from "@/components/ir-withholdings/ir-withholding-field";
import ExpenseLinesEditor from "@/components/expenses/expense-lines-editor";
import ExpenseVendorFields from "@/components/expenses/expense-vendor-fields";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { useExpenseLines } from "@/hooks/use-expense-lines";
import { useExpenseVendorDocument } from "@/hooks/use-expense-vendor-document";
import { useIrWithholdingForm } from "@/hooks/use-ir-withholding-form";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  buildTaxRateByUuid,
  isAdjustmentValid,
  parseAdjustment,
} from "@/lib/purchase-invoice";
import {
  computeExpenseTotals,
  resolveTypedVendorValue,
  toExpenseLineValues,
} from "@/lib/expense-document";
import { toNumber } from "@/lib/expense-labels";

const VENDOR_NAME_REQUIRED_MESSAGE =
  "Para registrar el RUC del emisor hace falta su nombre o razón social.";

export interface ExpenseFormValues {
  branchUuid: string;
  supplierUuid: string;
  employeeUuid: string;
  expenseDate: string;
  dueDate: string;
  vendorReference: string;
  /** `""` = la misma fecha del gasto. */
  vendorDocumentDate: string;
  /** `""` = se toma de la ficha del proveedor (o no hay). */
  vendorTaxId: string;
  vendorName: string;
  taxAdjustment: number;
  description: string;
  lines: ExpenseLineValues[];
  paidNow: number;
  paymentMethodUuid: string;
  /** Nulo = no retener. Solo con `paidNow > 0`. */
  irWithholding: IrWithholdingInput | null;
}

interface Props {
  storeUuid: string;
  branches: ShellBranch[];
  categories: ExpenseCategoryItem[];
  /** Con ficha se corrige; sin ella se apunta uno nuevo. */
  detail: ExpenseDetail | null;
  onClose: () => void;
  onSave: (values: ExpenseFormValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * El alta y la corrección de un gasto.
 *
 * **La categoría va en la línea, no en el gasto.** Un mismo recibo mezcla
 * cosas: el pago al ferretero trae material y flete, y meterlo todo en una
 * categoría hace que el reporte del mes diga que la tienda gasta en "varios".
 *
 * **El IVA sale del catálogo de impuestos**, línea por línea. Si quien emite el
 * recibo redondeó distinto, se corrige con un ajuste de hasta C$ 1,00.
 *
 * **Se puede pagar en el mismo acto**, que es lo que pasa casi siempre en una
 * pulpería: se paga la luz y se apunta, no se apunta y se paga tres días
 * después. Pagarlo aquí lo aprueba de una, porque quien pone la plata ya lo
 * aprobó de hecho.
 *
 * Al corregir no se ofrece pagar: eso es otra acción, con su propio diálogo.
 */
const ExpenseForm = ({
  storeUuid,
  branches,
  categories,
  detail,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const { today } = useStoreToday();
  const isEditing = detail !== null;
  const active = categories.filter((category) => category.isActive);
  const firstCategory = active[0]?.uuid ?? "";

  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [supplierUuid, setSupplierUuid] = React.useState<string>(
    detail?.expense.supplierUuid ?? "",
  );
  const [expenseDate, setExpenseDate] = React.useState<string>(
    detail ? detail.expense.expenseDate.slice(0, 10) : today(),
  );
  const [dueDate, setDueDate] = React.useState<string>(
    detail?.expense.dueDate ? detail.expense.dueDate.slice(0, 10) : "",
  );
  const [vendorReference, setVendorReference] = React.useState<string>(
    detail?.expense.vendorReference ?? "",
  );
  const [description, setDescription] = React.useState<string>(
    detail?.expense.description ?? "",
  );
  const [paidNow, setPaidNow] = React.useState<string>("");
  const [methodUuid, setMethodUuid] = React.useState<string>("");

  const { lines, taxes, hasTaxError, addLine, patchLine, removeLine } =
    useExpenseLines({ storeUuid, detail, firstCategoryUuid: firstCategory });
  const { values: vendor, patchValues: patchVendor } =
    useExpenseVendorDocument(detail);
  const [adjustment, setAdjustment] = React.useState<string>(
    detail && detail.expense.taxAdjustment !== 0
      ? String(detail.expense.taxAdjustment)
      : "",
  );

  const [suppliers, setSuppliers] = React.useState<SupplierOption[]>([]);
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);

  React.useEffect((): (() => void) => {
    let alive = true;
    void Promise.all([
      fetchSuppliers({ storeUuid, take: 100 }),
      fetchPaymentMethods(storeUuid),
    ])
      .then(([supplierPage, methodList]) => {
        if (!alive) return;
        setSuppliers(supplierPage.data);
        // El fiado no es forma de pagar un gasto.
        setMethods(methodList.filter((m) => m.type !== "CREDIT"));
      })
      .catch(() => undefined);
    return (): void => {
      alive = false;
    };
  }, [storeUuid]);

  const supplier = suppliers.find((item) => item.uuid === supplierUuid) ?? null;
  const rateByUuid = React.useMemo(() => buildTaxRateByUuid(taxes), [taxes]);
  const adjustmentValue = parseAdjustment(adjustment);
  const isAdjustmentOk = isAdjustmentValid(adjustmentValue);
  const totals = computeExpenseTotals(
    lines,
    rateByUuid,
    isAdjustmentOk ? adjustmentValue : 0,
  );
  const total = totals.total;

  /**
   * Al cambiar de proveedor se vacía el RUC/nombre que era el de la ficha
   * anterior: si no, se reenviaría como tecleado y el servidor no copiaría la
   * ficha nueva. Lo que se tecleó a mano (distinto de la ficha) se conserva.
   */
  const handleSupplierChange = (nextSupplierUuid: string): void => {
    setSupplierUuid(nextSupplierUuid);
    if (!supplier) return;
    const isSameTaxId =
      normalizeRuc(vendor.taxId) === normalizeRuc(supplier.taxId ?? "");
    const isSameName = vendor.name.trim() === supplierName(supplier);
    patchVendor({
      ...(isSameTaxId && { taxId: "" }),
      ...(isSameName && { name: "" }),
    });
  };

  const rucError = getRucError(vendor.taxId, detail?.expense.vendorTaxId ?? null);
  const isVendorNameMissing =
    vendor.taxId.trim() !== "" && vendor.name.trim() === "" && !supplier;
  const vendorNameError = isVendorNameMissing
    ? VENDOR_NAME_REQUIRED_MESSAGE
    : null;

  const paid = toNumber(paidNow);
  const withholding = useIrWithholdingForm({
    storeUuid,
    sourceType: "EXPENSE",
    supplierUuid: supplierUuid || undefined,
    vendorTaxId: supplier ? undefined : normalizeRuc(vendor.taxId) || undefined,
    vendorName: supplier ? undefined : vendor.name.trim() || undefined,
    documentSubtotal: totals.subtotal,
    // Un gasto sin pagar es editable y su base cambiaría: se retiene al pagar.
    isOffered: !isEditing && paid > 0,
    defaultChecked: true,
  });
  const maxPaid = total - withholding.amount;
  const isCash =
    !methodUuid || methods.find((m) => m.uuid === methodUuid)?.type === "CASH";
  const canSave =
    total > 0 &&
    lines.every((line) => line.categoryUuid) &&
    isAdjustmentOk &&
    rucError === null &&
    !isVendorNameMissing &&
    !withholding.isBlocking &&
    paid <= maxPaid + 0.001;

  return (
    <Modal
      title={
        isEditing ? `Corregir ${detail.expense.expenseNumber}` : "Nuevo gasto"
      }
      subtitle={
        isEditing
          ? "Solo se puede mientras esté sin aprobar."
          : "En qué se gastó, cuánto y con qué respaldo."
      }
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                branchUuid,
                supplierUuid,
                employeeUuid: "",
                expenseDate,
                dueDate,
                vendorReference: vendorReference.trim(),
                description: description.trim(),
                vendorDocumentDate: vendor.documentDate,
                vendorTaxId: resolveTypedVendorValue(
                  vendor.taxId,
                  supplier?.taxId,
                  normalizeRuc,
                ),
                vendorName: resolveTypedVendorValue(
                  vendor.name,
                  supplier ? supplierName(supplier) : "",
                ),
                taxAdjustment:
                  totals.vatBeforeAdjustment > 0 ? adjustmentValue : 0,
                lines: toExpenseLineValues(lines),
                paidNow: isEditing ? 0 : paid,
                paymentMethodUuid: methodUuid,
                irWithholding: isEditing ? null : withholding.input,
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {isEditing ? "Guardar" : "Registrar el gasto"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm font-medium text-error"
          >
            {error}
          </p>
        ) : null}

        {active.length === 0 ? (
          <p className="rounded-campo border border-aviso/30 bg-aviso/10 px-3.5 py-2.5 text-[13px] font-medium text-aviso">
            No hay categorías de gasto. Creá al menos una antes de apuntar: sin
            categoría, el reporte del mes no puede decir en qué se va la plata.
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="gas-date" className={LABEL}>
              Cuándo se gastó
            </label>
            <input
              id="gas-date"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className={`cifra ${FIELD}`}
            />
            <p className="mt-1.5 text-xs text-tenue">
              La fecha del recibo, no la de hoy.
            </p>
          </div>
          <div>
            <label htmlFor="gas-due" className={LABEL}>
              Cuándo hay que pagarlo
            </label>
            <input
              id="gas-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`cifra ${FIELD}`}
            />
            <p className="mt-1.5 text-xs text-tenue">
              {dueDate
                ? "De aquí sale la lista de lo vencido."
                : "Sin fecha no aparece en lo vencido."}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="gas-supplier" className={LABEL}>
              A quién se le paga
            </label>
            <select
              id="gas-supplier"
              value={supplierUuid}
              onChange={(e) => handleSupplierChange(e.target.value)}
              className={FIELD}
            >
              <option value="">Sin proveedor registrado</option>
              {suppliers.map((supplier) => (
                <option key={supplier.uuid} value={supplier.uuid}>
                  {supplierName(supplier)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gas-reference" className={LABEL}>
              Número del recibo
            </label>
            <input
              id="gas-reference"
              value={vendorReference}
              onChange={(e) => setVendorReference(e.target.value)}
              autoComplete="off"
              placeholder="El que trae el papel"
              className={`cifra ${FIELD}`}
            />
            {!vendorReference.trim() ? (
              <p className="mt-1.5 text-xs text-aviso">
                Sin comprobante. Es lo primero que un contador pide.
              </p>
            ) : null}
          </div>
        </div>

        <ExpenseVendorFields
          values={vendor}
          supplier={supplier}
          expenseDate={expenseDate}
          rucError={rucError}
          nameError={vendorNameError}
          onChange={patchVendor}
        />

        {branches.length > 1 && !isEditing ? (
          <div>
            <label htmlFor="gas-branch" className={LABEL}>
              A qué sucursal se le carga
            </label>
            <select
              id="gas-branch"
              value={branchUuid}
              onChange={(e) => setBranchUuid(e.target.value)}
              className={FIELD}
            >
              <option value="">A toda la tienda</option>
              {branches.map((branch) => (
                <option key={branch.uuid} value={branch.uuid}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {/* ─── Las líneas ──────────────────────────────────────────────── */}

        <ExpenseLinesEditor
          lines={lines}
          categories={active}
          taxes={taxes}
          hasTaxError={hasTaxError}
          totals={totals}
          adjustment={adjustment}
          isAdjustmentValid={isAdjustmentOk}
          onPatchLine={patchLine}
          onRemoveLine={removeLine}
          onAddLine={addLine}
          onAdjustmentChange={setAdjustment}
        />

        {/* ─── Pago en el mismo acto ───────────────────────────────────── */}

        {!isEditing ? (
          <fieldset className="space-y-3 rounded-campo border border-borde bg-superficie-2 p-3.5">
            <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              ¿Ya se pagó?
            </legend>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="gas-paid" className={LABEL}>
                  Cuánto se pagó ya
                </label>
                <input
                  id="gas-paid"
                  type="text"
                  inputMode="decimal"
                  value={paidNow}
                  onChange={(e) => setPaidNow(e.target.value)}
                  autoComplete="off"
                  placeholder="Dejalo vacío si no se ha pagado"
                  className={`cifra text-right ${FIELD}`}
                />
                {paid > maxPaid && total > 0 ? (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-error"
                  >
                    No se puede pagar más que el total del gasto
                    {withholding.amount > 0 ? " menos la retención" : ""}.
                  </p>
                ) : null}
              </div>
              <div>
                <label htmlFor="gas-method" className={LABEL}>
                  Con qué se pagó
                </label>
                <select
                  id="gas-method"
                  value={methodUuid}
                  onChange={(e) => setMethodUuid(e.target.value)}
                  className={FIELD}
                >
                  <option value="">Efectivo</option>
                  {methods.map((method) => (
                    <option key={method.uuid} value={method.uuid}>
                      {method.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {paid > 0 ? (
              <p className="flex items-start gap-2 rounded-campo border border-aviso/30 bg-aviso/10 px-3 py-2 text-[13px] text-aviso">
                <TriangleAlert
                  size={16}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                <span>
                  Pagarlo ahora lo aprueba de una.
                  {isCash
                    ? " El efectivo sale de la caja abierta, así que hace falta un turno abierto."
                    : ""}
                </span>
              </p>
            ) : null}
          </fieldset>
        ) : null}

        <IrWithholdingField form={withholding} idPrefix="gas-withholding" />

        <div>
          <label htmlFor="gas-description" className={LABEL}>
            Notas
          </label>
          <textarea
            id="gas-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Recibo de la luz de agosto"
            className="w-full rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
          <p className="mt-1.5 text-xs text-tenue">
            Se pueden buscar. Es lo que se recuerda tres meses después.
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default ExpenseForm;
