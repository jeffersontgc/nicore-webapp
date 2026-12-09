"use client";

import React from "react";
import { getRucError, resolveRucForSubmit } from "@nicore/data";
import type {
  FiscalRegime,
  SupplierProfile,
  SupplierStatus,
  SupplierType,
} from "@nicore/data";

import { buildCodeLabel } from "@/components/ir-withholdings/ir-withholding-field.helpers";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Select, { type SelectOption } from "@/components/ui/select";
import { useIrWithholdingSettings } from "@/hooks/use-ir-withholding-settings";
import {
  SUPPLIER_REGIME_OPTIONS,
  UNDECLARED_PLACEHOLDER,
} from "@/lib/fiscal-labels";
import { SUPPLIER_STATUS, toNumber } from "@/lib/supplier-labels";

export interface SupplierValues {
  type: SupplierType;
  businessName: string;
  firstname: string;
  lastname: string;
  supplierCode: string;
  taxId: string;
  /** `""` = sin declarar. */
  fiscalRegime: FiscalRegime | "";
  /** `""` = automático (22). */
  irWithholdingCode: string;
  isIrWithholdingExempt: boolean;
  email: string;
  phone: string;
  paymentTermsDays: number;
  creditLimit: number;
  status: SupplierStatus;
  notes: string;
}

interface Props {
  storeUuid: string;
  /** Con ficha se edita; sin ella se da de alta. */
  supplier: SupplierProfile | null;
  /** El límite y el estado solo los cambia el dueño. */
  isOwner: boolean;
  onClose: () => void;
  onSave: (values: SupplierValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * El alta y la edición de un proveedor.
 *
 * **Empieza por si es negocio o persona** y el formulario cambia con la
 * respuesta. No es adorno: pedirle razón social al señor que trae los huevos es
 * pedirle un dato que no tiene, y quien llena el formulario se queda parado.
 *
 * **Los días de plazo van arriba, no en un apartado avanzado.** Es el campo que
 * decide el vencimiento de todas sus facturas, y dejarlo en cero por descuido
 * hace que la pantalla de compras no pueda ordenar lo que hay que pagar.
 *
 * El código no se pide: se genera del nombre. Se puede escribir, pero teniendo
 * que inventarlo la mitad de las altas terminaría con `PROV-1`, `PROV-2`.
 */
const SupplierForm = ({
  storeUuid,
  supplier,
  isOwner,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const isEditing = supplier !== null;

  const [type, setType] = React.useState<SupplierType>(
    supplier?.type ?? "BUSINESS",
  );
  const [businessName, setBusinessName] = React.useState<string>(
    supplier?.businessName ?? "",
  );
  const [firstname, setFirstname] = React.useState<string>(
    supplier?.firstname ?? "",
  );
  const [lastname, setLastname] = React.useState<string>(
    supplier?.lastname ?? "",
  );
  const [supplierCode, setSupplierCode] = React.useState<string>(
    supplier?.supplierCode ?? "",
  );
  const [taxId, setTaxId] = React.useState<string>(supplier?.taxId ?? "");
  const [fiscalRegime, setFiscalRegime] = React.useState<FiscalRegime | "">(
    supplier?.fiscalRegime ?? "",
  );
  const [irWithholdingCode, setIrWithholdingCode] = React.useState<string>(
    supplier?.irWithholdingCode ?? "",
  );
  const [isIrWithholdingExempt, setIsIrWithholdingExempt] =
    React.useState<boolean>(supplier?.isIrWithholdingExempt ?? false);
  const [email, setEmail] = React.useState<string>(supplier?.email ?? "");
  const [phone, setPhone] = React.useState<string>(supplier?.phone ?? "");
  const [terms, setTerms] = React.useState<string>(
    String(supplier?.paymentTermsDays ?? 0),
  );
  const [limit, setLimit] = React.useState<string>(
    String(supplier?.creditLimit ?? 0),
  );
  const [status, setStatus] = React.useState<SupplierStatus>(
    supplier?.status ?? "ACTIVE",
  );
  const [notes, setNotes] = React.useState<string>(supplier?.notes ?? "");

  const name =
    type === "BUSINESS"
      ? businessName.trim()
      : [firstname, lastname].filter(Boolean).join(" ").trim();
  const taxIdError = getRucError(taxId, supplier?.taxId ?? null);
  const canSave = name.length > 0 && taxIdError === null;

  const days = Math.max(0, Math.round(toNumber(terms)));

  const withholdingSettings = useIrWithholdingSettings(storeUuid, true);
  const withholdingCodeOptions: SelectOption[] = (
    withholdingSettings.data?.codes ?? []
  )
    .filter((code) => code.canWithhold)
    .map((code) => ({ value: code.code, label: buildCodeLabel(code) }));

  return (
    <Modal
      title={isEditing ? `Editar ${supplier.name}` : "Nuevo proveedor"}
      subtitle={
        isEditing
          ? (supplier.supplierCode ?? undefined)
          : "Con quién se compra y en qué condiciones."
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
                type,
                businessName: businessName.trim(),
                firstname: firstname.trim(),
                lastname: lastname.trim(),
                supplierCode: supplierCode.trim(),
                taxId: resolveRucForSubmit(taxId, supplier?.taxId ?? null),
                fiscalRegime,
                irWithholdingCode,
                isIrWithholdingExempt,
                email: email.trim(),
                phone: phone.trim(),
                paymentTermsDays: days,
                creditLimit: Math.max(0, toNumber(limit)),
                status,
                notes: notes.trim(),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {isEditing ? "Guardar" : "Registrar proveedor"}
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

        {!isEditing ? (
          <fieldset>
            <legend className={LABEL}>Qué es</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["BUSINESS", "PERSON"] as SupplierType[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={type === option}
                  onClick={() => setType(option)}
                  className={`h-12 rounded-campo border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    type === option
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                  }`}
                >
                  {option === "BUSINESS" ? "Un negocio" : "Una persona"}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {type === "BUSINESS" ? (
          <div>
            <label htmlFor="prv-business" className={LABEL}>
              Nombre del negocio
            </label>
            <input
              id="prv-business"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              autoComplete="off"
              placeholder="Distribuidora La Unión"
              className={FIELD}
            />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="prv-first" className={LABEL}>
                Nombre
              </label>
              <input
                id="prv-first"
                value={firstname}
                onChange={(e) => setFirstname(e.target.value)}
                autoComplete="off"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="prv-last" className={LABEL}>
                Apellido
              </label>
              <input
                id="prv-last"
                value={lastname}
                onChange={(e) => setLastname(e.target.value)}
                autoComplete="off"
                className={FIELD}
              />
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="prv-phone" className={LABEL}>
              Teléfono
            </label>
            <input
              id="prv-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="off"
              placeholder="8888-0000"
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="prv-email" className={LABEL}>
              Correo
            </label>
            <input
              id="prv-email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="prv-tax" className={LABEL}>
              RUC o cédula
            </label>
            <input
              id="prv-tax"
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              autoComplete="off"
              aria-invalid={taxIdError ? true : undefined}
              aria-describedby={taxIdError ? "prv-tax-error" : undefined}
              className={`cifra ${FIELD}`}
            />
            {taxIdError ? (
              <p id="prv-tax-error" className="mt-1.5 text-sm font-medium text-error">
                {taxIdError}
              </p>
            ) : null}
          </div>
          <div>
            <Select
              label="Régimen fiscal"
              value={fiscalRegime}
              onChange={(value) => setFiscalRegime(value as FiscalRegime)}
              options={SUPPLIER_REGIME_OPTIONS}
              placeholder={UNDECLARED_PLACEHOLDER}
            />
            <p className="mt-1.5 text-xs text-tenue">
              Un proveedor de cuota fija no traslada IVA: lo que se le compra no
              da crédito fiscal.
            </p>
          </div>
          {!isEditing ? (
            <div>
              <label htmlFor="prv-code" className={LABEL}>
                Código interno
              </label>
              <input
                id="prv-code"
                value={supplierCode}
                onChange={(e) => setSupplierCode(e.target.value)}
                autoComplete="off"
                placeholder="Se genera del nombre"
                className={`cifra ${FIELD}`}
              />
            </div>
          ) : (
            <div />
          )}
        </div>

        <fieldset className="space-y-3 rounded-campo border border-borde bg-superficie-2 p-3.5">
          <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            Retención IR
          </legend>
          {withholdingSettings.error ? (
            <p role="alert" className="text-[13px] text-aviso">
              No se pudieron cargar los códigos de retención.{" "}
              <button
                type="button"
                onClick={withholdingSettings.reload}
                className="font-semibold underline underline-offset-2"
              >
                Reintentar
              </button>
            </p>
          ) : (
            <>
              <Select
                label="Código de retención por defecto"
                value={irWithholdingCode}
                onChange={setIrWithholdingCode}
                options={withholdingCodeOptions}
                placeholder="Automático (22)"
                disabled={withholdingSettings.isLoading}
              />
              <p className="text-xs text-tenue">
                Si es un servicio profesional de persona natural, usá el 27
                (10 %). Automático retiene con el 22 (2 %).
              </p>
            </>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-[14px] font-medium text-texto">
            <input
              type="checkbox"
              checked={isIrWithholdingExempt}
              onChange={(e) => setIsIrWithholdingExempt(e.target.checked)}
              className="h-4 w-4 accent-[var(--violeta)]"
            />
            Exento de retención IR (presentó constancia de no retención)
          </label>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="prv-terms" className={LABEL}>
              Días de plazo que da
            </label>
            <input
              id="prv-terms"
              type="text"
              inputMode="numeric"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              autoComplete="off"
              className={`cifra text-right ${FIELD}`}
              disabled={isEditing && !isOwner}
            />
            <p className="mt-1.5 text-xs text-tenue">
              {days > 0
                ? `Sus facturas vencerán a ${days} ${days === 1 ? "día" : "días"}.`
                : "Sin plazo: cada factura vence el mismo día."}
            </p>
          </div>
          <div>
            <label htmlFor="prv-limit" className={LABEL}>
              Hasta cuánto nos fía
            </label>
            <input
              id="prv-limit"
              type="text"
              inputMode="decimal"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              autoComplete="off"
              className={`cifra text-right ${FIELD}`}
              disabled={isEditing && !isOwner}
            />
            <p className="mt-1.5 text-xs text-tenue">
              Es una referencia suya: avisa, no bloquea la compra.
            </p>
          </div>
        </div>

        {isEditing && isOwner ? (
          <div>
            <label htmlFor="prv-status" className={LABEL}>
              Estado
            </label>
            <select
              id="prv-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as SupplierStatus)}
              className={FIELD}
            >
              {(Object.keys(SUPPLIER_STATUS) as SupplierStatus[]).map(
                (option) => (
                  <option key={option} value={option}>
                    {SUPPLIER_STATUS[option].label}
                  </option>
                ),
              )}
            </select>
            {status === "BLOCKED" ? (
              <p className="mt-1.5 text-xs font-medium text-aviso">
                Bloqueado deja de ofrecerse al comprar. Sus facturas y su estado
                de cuenta siguen donde están.
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="prv-notes" className={LABEL}>
            Notas
          </label>
          <textarea
            id="prv-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Entrega los martes. Pide llamar antes."
            className="w-full rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
        </div>
      </div>
    </Modal>
  );
};

export default SupplierForm;
