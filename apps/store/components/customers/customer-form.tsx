"use client";

import React from "react";
import { getRucError, resolveRucForSubmit } from "@nicore/data";
import type {
  CustomerProfile,
  CustomerStatus,
  CustomerType,
} from "@nicore/data";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Textarea from "@/components/ui/textarea";
import Select from "@/components/ui/select";
import TextField from "@/components/ui/text-field";
import { CUSTOMER_STATUS, toNumber } from "@/lib/customer-labels";

export interface CustomerValues {
  type: CustomerType;
  firstname: string;
  lastname: string;
  businessName: string;
  identityDocument: string;
  taxId: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  notes: string;
  creditEnabled: boolean;
  creditLimit: number;
}

interface Props {
  /** Con ficha se edita; sin ella se da de alta. */
  customer: CustomerProfile | null;
  isOwner: boolean;
  /** Si la tienda tiene el fiado encendido. Apagado, el crédito no se ofrece. */
  storeAllowsCredit: boolean;
  /** El límite que la tienda propone al abrir una cuenta nueva. */
  defaultCreditLimit: number;
  onClose: () => void;
  onSave: (values: CustomerValues) => void;
  isBusy: boolean;
  error: string | null;
}

const LABEL = "mb-1.5 block text-xs font-semibold text-texto";

const STATUS_OPTIONS = (Object.keys(CUSTOMER_STATUS) as CustomerStatus[]).map(
  (option) => ({ value: option, label: CUSTOMER_STATUS[option].label }),
);

/**
 * El alta y la edición de un cliente.
 *
 * **Solo el nombre es obligatorio.** Es el alta del mostrador: nombre, teléfono
 * y cédula si la trae. Un formulario que exige más se salta, y el cliente acaba
 * anotado como "el de la moto" en un cuaderno.
 *
 * **La cédula lleva su propia explicación** porque en el fiado es la garantía y
 * porque es lo que impide que la misma persona termine con dos fichas y su
 * deuda partida en dos saldos.
 *
 * El fiado se activa aquí mismo en el alta, pero solo si la tienda lo permite:
 * ofrecer un interruptor que no hace nada es peor que no ofrecerlo.
 */
const CustomerForm = ({
  customer,
  isOwner,
  storeAllowsCredit,
  defaultCreditLimit,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const isEditing = customer !== null;

  const [type, setType] = React.useState<CustomerType>(
    customer?.type ?? "PERSON",
  );
  const [firstname, setFirstname] = React.useState<string>(
    customer?.firstname ?? "",
  );
  const [lastname, setLastname] = React.useState<string>(
    customer?.lastname ?? "",
  );
  const [businessName, setBusinessName] = React.useState<string>(
    customer?.businessName ?? "",
  );
  const [document, setDocument] = React.useState<string>(
    customer?.identityDocument ?? "",
  );
  const [taxId, setTaxId] = React.useState<string>(customer?.taxId ?? "");
  const [email, setEmail] = React.useState<string>(customer?.email ?? "");
  const [phone, setPhone] = React.useState<string>(customer?.phone ?? "");
  const [status, setStatus] = React.useState<CustomerStatus>(
    customer?.status ?? "ACTIVE",
  );
  const [notes, setNotes] = React.useState<string>(customer?.notes ?? "");
  const [creditEnabled, setCreditEnabled] = React.useState<boolean>(false);
  const [creditLimit, setCreditLimit] = React.useState<string>(
    String(defaultCreditLimit),
  );

  const taxIdError = getRucError(taxId, customer?.taxId ?? null);

  const name =
    type === "BUSINESS"
      ? businessName.trim()
      : [firstname, lastname].filter(Boolean).join(" ").trim();

  return (
    <Modal
      title={isEditing ? `Editar ${customer.name}` : "Nuevo cliente"}
      subtitle={
        isEditing
          ? (customer.identityDocument ?? undefined)
          : "Con el nombre basta. Lo demás se puede llenar después."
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
                firstname: firstname.trim(),
                lastname: lastname.trim(),
                businessName: businessName.trim(),
                identityDocument: document.trim(),
                taxId: resolveRucForSubmit(taxId, customer?.taxId ?? null),
                email: email.trim(),
                phone: phone.trim(),
                status,
                notes: notes.trim(),
                creditEnabled,
                creditLimit: Math.max(0, toNumber(creditLimit)),
              })
            }
            disabled={name.length === 0 || taxIdError !== null}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {isEditing ? "Guardar" : "Registrar cliente"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error-suave px-3.5 py-2.5 text-sm font-medium text-error-texto"
          >
            {error}
          </p>
        ) : null}

        {!isEditing ? (
          <fieldset>
            <legend className={LABEL}>Qué es</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["PERSON", "BUSINESS"] as CustomerType[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={type === option}
                  onClick={() => setType(option)}
                  className={`h-12 rounded-campo border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    type === option
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie text-texto-2 hover:border-borde-3 hover:bg-superficie-2"
                  }`}
                >
                  {option === "PERSON" ? "Una persona" : "Un negocio"}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {type === "BUSINESS" ? (
          <TextField
            label="Nombre del negocio"
            id="cli-business"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            autoComplete="off"
            placeholder="Comedor La Esquina"
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Nombre"
              id="cli-first"
              value={firstname}
              onChange={(e) => setFirstname(e.target.value)}
              autoComplete="off"
            />
            <TextField
              label="Apellido"
              id="cli-last"
              value={lastname}
              onChange={(e) => setLastname(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Teléfono"
            id="cli-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="off"
            placeholder="8888-0000"
          />
          <TextField
            label="Cédula"
            id="cli-document"
            value={document}
            onChange={(e) => setDocument(e.target.value)}
            autoComplete="off"
            placeholder="001-120589-0001N"
            className="cifra"
            helper="En el fiado es la garantía, y evita que la misma persona quede con dos fichas y la deuda partida."
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Correo"
            id="cli-email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
          />
          <TextField
            label="RUC"
            id="cli-tax"
            value={taxId}
            onChange={(e) => setTaxId(e.target.value)}
            autoComplete="off"
            placeholder="Solo si pide factura"
            className="cifra"
            error={taxIdError ?? undefined}
          />
        </div>

        {!isEditing && storeAllowsCredit ? (
          <fieldset className="space-y-3 rounded-campo border border-borde bg-superficie-2 p-3.5">
            <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              Fiado
            </legend>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-texto">
              <input
                type="checkbox"
                checked={creditEnabled}
                onChange={(e) => setCreditEnabled(e.target.checked)}
                className="mt-0.5 size-5 accent-violeta"
              />
              <span>
                A este cliente se le fía
                <span className="block text-xs text-tenue">
                  Le abre cuenta. Sin esto puede comprar, pero solo pagando.
                </span>
              </span>
            </label>

            {creditEnabled ? (
              <TextField
                label="Hasta cuánto"
                id="cli-limit"
                type="text"
                inputMode="decimal"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                autoComplete="off"
                className="cifra text-right"
                helper="Al llegar al límite se avisa, no se bloquea: pasarse lo autoriza el dueño."
              />
            ) : null}
          </fieldset>
        ) : null}

        {isEditing && isOwner ? (
          <div className="space-y-1.5">
            <Select
              label="Estado"
              value={status}
              onChange={(next) => setStatus(next as CustomerStatus)}
              hasEmptyOption={false}
              options={STATUS_OPTIONS}
            />
            {status === "BLOCKED" ? (
              <p className="mt-1.5 text-xs font-medium text-aviso-texto">
                Bloqueado deja de ofrecerse al vender. Su deuda y su historial
                siguen donde están.
              </p>
            ) : null}
          </div>
        ) : null}

        <Textarea
          label="Notas"
          id="cli-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Vive frente a la escuela. Paga cada quincena."
        />
      </div>
    </Modal>
  );
};

export default CustomerForm;
