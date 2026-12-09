"use client";

import React from "react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";

export interface ContactValues {
  firstname: string;
  lastname: string;
  position: string;
  email: string;
  phone: string;
  isPrimary: boolean;
}

interface Props {
  supplierName: string;
  /** Sin contactos todavía: el primero es el principal y no se pregunta. */
  isFirst: boolean;
  onClose: () => void;
  onSave: (values: ContactValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Una persona de contacto del proveedor.
 *
 * El cargo se pide porque es lo que hace útil la agenda: "Marta, vendedora" y
 * "Luis, cobrador" no se llaman para lo mismo, y un listado de tres nombres sin
 * cargo obliga a llamar a los tres.
 */
const ContactDialog = ({
  supplierName,
  isFirst,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [firstname, setFirstname] = React.useState<string>("");
  const [lastname, setLastname] = React.useState<string>("");
  const [position, setPosition] = React.useState<string>("");
  const [email, setEmail] = React.useState<string>("");
  const [phone, setPhone] = React.useState<string>("");
  const [isPrimary, setIsPrimary] = React.useState<boolean>(false);

  return (
    <Modal
      title="Agregar contacto"
      subtitle={supplierName}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                firstname: firstname.trim(),
                lastname: lastname.trim(),
                position: position.trim(),
                email: email.trim(),
                phone: phone.trim(),
                isPrimary,
              })
            }
            disabled={firstname.trim().length === 0}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Agregar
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

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ct-first" className={LABEL}>
              Nombre
            </label>
            <input
              id="ct-first"
              value={firstname}
              onChange={(e) => setFirstname(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="ct-last" className={LABEL}>
              Apellido
            </label>
            <input
              id="ct-last"
              value={lastname}
              onChange={(e) => setLastname(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
        </div>

        <div>
          <label htmlFor="ct-position" className={LABEL}>
            Para qué se le llama
          </label>
          <input
            id="ct-position"
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            autoComplete="off"
            placeholder="Vendedor, cobrador, bodega…"
            className={FIELD}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ct-phone" className={LABEL}>
              Teléfono
            </label>
            <input
              id="ct-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="ct-email" className={LABEL}>
              Correo
            </label>
            <input
              id="ct-email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
        </div>

        {isFirst ? (
          <p className="text-xs text-tenue">
            Es el primero, así que queda como contacto principal.
          </p>
        ) : (
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-texto">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="size-5 accent-violeta"
            />
            Es a quien hay que llamar primero
          </label>
        )}
      </div>
    </Modal>
  );
};

export default ContactDialog;
