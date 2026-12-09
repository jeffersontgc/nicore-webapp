"use client";

import React from "react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Textarea from "@/components/ui/textarea";
import TextField from "@/components/ui/text-field";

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
            className="rounded-campo border border-error/30 bg-error-suave px-3.5 py-2.5 text-sm font-medium text-error-texto"
          >
            {error}
          </p>
        ) : null}

        <TextField
          label="Cómo se le dice"
          id="cad-label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          autoComplete="off"
          placeholder="Casa, trabajo…"
        />

        <Textarea
          label="Dirección"
          id="cad-address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          rows={2}
          placeholder="Del parque 2 cuadras al sur, casa verde"
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Ciudad"
            id="cad-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="off"
          />
          <TextField
            label="Departamento"
            id="cad-state"
            value={state}
            onChange={(e) => setState(e.target.value)}
            autoComplete="off"
          />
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
