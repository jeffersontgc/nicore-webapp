"use client";

import React from "react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";

export interface AddressValues {
  label: string;
  address: string;
  city: string;
  state: string;
  isDefault: boolean;
}

interface Props {
  customerName: string;
  /** Sin direcciones todavía: la primera es la de siempre y no se pregunta. */
  isFirst: boolean;
  onClose: () => void;
  onSave: (values: AddressValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Una dirección del cliente.
 *
 * Es la que se usa para llevarle el pedido, así que se escribe como se dice en
 * el barrio y no como un formulario postal: el campo es largo y libre, y la
 * ciudad va aparte solo porque sirve para buscar.
 */
const AddressDialog = ({
  customerName,
  isFirst,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [label, setLabel] = React.useState<string>("");
  const [address, setAddress] = React.useState<string>("");
  const [city, setCity] = React.useState<string>("");
  const [state, setState] = React.useState<string>("");
  const [isDefault, setIsDefault] = React.useState<boolean>(false);

  return (
    <Modal
      title="Agregar dirección"
      subtitle={customerName}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                label: label.trim(),
                address: address.trim(),
                city: city.trim(),
                state: state.trim(),
                isDefault,
              })
            }
            disabled={address.trim().length === 0}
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
            className="rounded-campo border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm font-medium text-error"
          >
            {error}
          </p>
        ) : null}

        <div>
          <label htmlFor="cad-label" className={LABEL}>
            Cómo se le dice
          </label>
          <input
            id="cad-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            autoComplete="off"
            placeholder="Casa, trabajo…"
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor="cad-address" className={LABEL}>
            Dirección
          </label>
          <textarea
            id="cad-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={2}
            placeholder="Del parque 2 cuadras al sur, casa verde"
            className="w-full rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="cad-city" className={LABEL}>
              Ciudad
            </label>
            <input
              id="cad-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="cad-state" className={LABEL}>
              Departamento
            </label>
            <input
              id="cad-state"
              value={state}
              onChange={(e) => setState(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
        </div>

        {isFirst ? (
          <p className="text-xs text-tenue">
            Es la primera, así que queda como la dirección de siempre.
          </p>
        ) : (
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-texto">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="size-5 accent-violeta"
            />
            Es la dirección de siempre
          </label>
        )}
      </div>
    </Modal>
  );
};

export default AddressDialog;
