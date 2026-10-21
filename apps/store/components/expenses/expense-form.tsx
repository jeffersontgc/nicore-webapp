"use client";

import React from "react";
import {
  fetchPaymentMethods,
  fetchSuppliers,
  supplierName,
  type ExpenseCategoryItem,
  type ExpenseDetail,
  type ExpenseLineValues,
  type PaymentMethod,
  type ShellBranch,
  type SupplierOption,
} from "@nicore/data";
import { Plus, Trash2, TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { today, toNumber } from "@/lib/expense-labels";

export interface ExpenseFormValues {
  branchUuid: string;
  supplierUuid: string;
  employeeUuid: string;
  expenseDate: string;
  dueDate: string;
  vendorReference: string;
  description: string;
  lines: ExpenseLineValues[];
  paidNow: number;
  paymentMethodUuid: string;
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

interface Line {
  key: string;
  categoryUuid: string;
  description: string;
  quantity: string;
  unitAmount: string;
  taxAmount: string;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

const blankLine = (key: string, categoryUuid: string): Line => ({
  key,
  categoryUuid,
  description: "",
  quantity: "1",
  unitAmount: "",
  taxAmount: "",
});

/**
 * El alta y la corrección de un gasto.
 *
 * **La categoría va en la línea, no en el gasto.** Un mismo recibo mezcla
 * cosas: el pago al ferretero trae material y flete, y meterlo todo en una
 * categoría hace que el reporte del mes diga que la tienda gasta en "varios".
 *
 * **El impuesto se escribe, no se calcula.** Quien emite el recibo redondea a
 * su manera, y un gasto que no cuadra al centavo con su papel es una discusión
 * cada mes con quien lleva la contabilidad.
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

  // La clave de cada línea sale de un contador en un `ref` y no de una variable
  // de módulo: reasignar algo de fuera durante el render es un efecto, y con
  // dos formularios abiertos las claves se pisarían entre sí.
  const nextKey = React.useRef(0);
  const takeKey = (): string => {
    nextKey.current += 1;
    return `l${nextKey.current}`;
  };

  const [lines, setLines] = React.useState<Line[]>(() =>
    detail
      ? detail.lines.map((line, index) => ({
          key: `e${index}`,
          categoryUuid: line.categoryUuid,
          description: line.description ?? "",
          quantity: String(line.quantity),
          unitAmount: String(line.unitAmount),
          taxAmount: line.taxAmount > 0 ? String(line.taxAmount) : "",
        }))
      : [blankLine("l0", firstCategory)],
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

  const computed = lines.map((line) => {
    const quantity = toNumber(line.quantity) || 1;
    const unit = toNumber(line.unitAmount);
    const tax = toNumber(line.taxAmount);
    const subtotal = quantity * unit;
    return { subtotal, tax, total: subtotal + tax };
  });
  const subtotal = computed.reduce((sum, l) => sum + l.subtotal, 0);
  const taxTotal = computed.reduce((sum, l) => sum + l.tax, 0);
  const total = subtotal + taxTotal;

  const paid = toNumber(paidNow);
  const isCash =
    !methodUuid || methods.find((m) => m.uuid === methodUuid)?.type === "CASH";
  const canSave =
    total > 0 &&
    lines.every((line) => line.categoryUuid) &&
    paid <= total + 0.001;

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
                lines: lines.map((line) => ({
                  categoryUuid: line.categoryUuid,
                  ...(line.description.trim() && {
                    description: line.description.trim(),
                  }),
                  quantity: toNumber(line.quantity) || 1,
                  unitAmount: toNumber(line.unitAmount),
                  ...(toNumber(line.taxAmount) > 0 && {
                    taxAmount: toNumber(line.taxAmount),
                  }),
                })),
                paidNow: isEditing ? 0 : paid,
                paymentMethodUuid: methodUuid,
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
              onChange={(e) => setSupplierUuid(e.target.value)}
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

        <fieldset className="space-y-2.5 rounded-campo border border-borde bg-superficie-2 p-3.5">
          <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            En qué se gastó
          </legend>

          <ul className="space-y-2">
            {lines.map((line, index) => (
              <li
                key={line.key}
                className="grid gap-2 rounded-campo border border-borde bg-superficie p-2.5 sm:grid-cols-[minmax(0,1fr)_auto]"
              >
                <div className="grid min-w-0 gap-2">
                  <select
                    value={line.categoryUuid}
                    aria-label={`Categoría de la línea ${index + 1}`}
                    onChange={(e) =>
                      setLines((current) =>
                        current.map((item, i) =>
                          i === index
                            ? { ...item, categoryUuid: e.target.value }
                            : item,
                        ),
                      )
                    }
                    className="h-11 w-full rounded-campo border border-borde bg-superficie-2 px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                  >
                    <option value="">Elegí una categoría…</option>
                    {active.map((category) => (
                      <option key={category.uuid} value={category.uuid}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={line.description}
                    aria-label={`Detalle de la línea ${index + 1}`}
                    onChange={(e) =>
                      setLines((current) =>
                        current.map((item, i) =>
                          i === index
                            ? { ...item, description: e.target.value }
                            : item,
                        ),
                      )
                    }
                    autoComplete="off"
                    placeholder="Detalle (opcional)"
                    className="h-11 w-full rounded-campo border border-borde bg-superficie-2 px-3 text-sm text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                  />
                </div>

                <div className="flex items-start gap-2">
                  <div>
                    {/* El campo va dentro de la etiqueta: así quedan
                        asociados sin inventar un `id` por fila, y las filas
                        se crean y se borran mientras alguien escribe. */}
                    <label className="block">
                      <span className="mb-1 block text-[10px] font-semibold text-tenue uppercase">
                        Cant.
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={line.quantity}
                        aria-label={`Cantidad de la línea ${index + 1}`}
                        onChange={(e) =>
                          setLines((current) =>
                            current.map((item, i) =>
                              i === index
                                ? { ...item, quantity: e.target.value }
                                : item,
                            ),
                          )
                        }
                        className="cifra h-11 w-16 rounded-campo border border-borde bg-superficie-2 px-2 text-right text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                      />
                    </label>
                  </div>
                  <div>
                    {/* El campo va dentro de la etiqueta: así quedan
                        asociados sin inventar un `id` por fila, y las filas
                        se crean y se borran mientras alguien escribe. */}
                    <label className="block">
                      <span className="mb-1 block text-[10px] font-semibold text-tenue uppercase">
                        Precio
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={line.unitAmount}
                        aria-label={`Precio de la línea ${index + 1}`}
                        onChange={(e) =>
                          setLines((current) =>
                            current.map((item, i) =>
                              i === index
                                ? { ...item, unitAmount: e.target.value }
                                : item,
                            ),
                          )
                        }
                        className="cifra h-11 w-24 rounded-campo border border-borde bg-superficie-2 px-2 text-right text-sm font-semibold text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                      />
                    </label>
                  </div>
                  <div>
                    {/* El campo va dentro de la etiqueta: así quedan
                        asociados sin inventar un `id` por fila, y las filas
                        se crean y se borran mientras alguien escribe. */}
                    <label className="block">
                      <span className="mb-1 block text-[10px] font-semibold text-tenue uppercase">
                        Impuesto
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={line.taxAmount}
                        aria-label={`Impuesto de la línea ${index + 1}`}
                        onChange={(e) =>
                          setLines((current) =>
                            current.map((item, i) =>
                              i === index
                                ? { ...item, taxAmount: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder="0"
                        className="cifra h-11 w-20 rounded-campo border border-borde bg-superficie-2 px-2 text-right text-sm text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    aria-label={`Quitar la línea ${index + 1}`}
                    disabled={lines.length === 1}
                    onClick={() =>
                      setLines((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                    className="mt-6 flex size-11 shrink-0 items-center justify-center rounded-campo text-tenue transition-colors hover:bg-superficie-2 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:opacity-40 disabled:hover:text-tenue"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <Button
            size="md"
            variant="ghost"
            onClick={() =>
              setLines((current) => [
                ...current,
                blankLine(takeKey(), firstCategory),
              ])
            }
          >
            <Plus size={16} aria-hidden="true" />
            Otra línea
          </Button>

          <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
            {[
              ["Subtotal", subtotal, false],
              ["Impuesto", taxTotal, false],
              ["Total", total, true],
            ].map(([label, value, strong]) => (
              <div
                key={label as string}
                className={`flex items-baseline justify-between gap-3 px-3 py-2 ${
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
        </fieldset>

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
                {paid > total && total > 0 ? (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-error"
                  >
                    No se puede pagar más que el total del gasto.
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
