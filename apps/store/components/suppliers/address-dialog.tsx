"use client";

import React from "react";

import Textarea from "@/components/ui/textarea";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";

export interface AddressValues {
  label: string;
  address: string;
  city: string;
  state: string;
  isBilling: boolean;
  isShipping: boolean;
}

interface Props {
  supplierName: string;
  onClose: () => void;
  onSave: (values: AddressValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Una dirección del proveedor.
 *
 * Las dos marcas —factura y despacho— existen porque suelen ser sitios
 * distintos: la oficina que emite el papel y la bodega de donde sale el camión.
 * Sin distinguirlas, quien va a retirar mercadería llega a la oficina.
 */
const AddressDialog = ({
  supplierName,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [label, setLabel] = React.useState<string>("");
  const [address, setAddress] = React.useState<string>("");
  const [city, setCity] = React.useState<string>("");
  const [state, setState] = React.useState<string>("");
  const [isBilling, setIsBilling] = React.useState<boolean>(false);
  const [isShipping, setIsShipping] = React.useState<boolean>(false);

  return (
    <Modal
      title="Agregar dirección"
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
                label: label.trim(),
                address: address.trim(),
                city: city.trim(),
                state: state.trim(),
                isBilling,
                isShipping,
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

        <div>
          <label htmlFor="ad-label" className={LABEL}>
            Cómo se le dice
          </label>
          <input
            id="ad-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            autoComplete="off"
            placeholder="Bodega central, oficina…"
            className={FIELD}
          />
        </div>

        <Textarea label="Dirección" id="ad-address" value={address} onChange={(e) => setAddress(e.target.value)} rows={2} placeholder="Km 8 carretera norte, contiguo a…" />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ad-city" className={LABEL}>
              Ciudad
            </label>
            <input
              id="ad-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="ad-state" className={LABEL}>
              Departamento
            </label>
            <input
              id="ad-state"
              value={state}
              onChange={(e) => setState(e.target.value)}
              autoComplete="off"
              className={FIELD}
            />
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className={LABEL}>Para qué sirve</legend>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-texto">
            <input
              type="checkbox"
              checked={isBilling}
              onChange={(e) => setIsBilling(e.target.checked)}
              className="size-5 accent-violeta"
            />
            De aquí sale la factura
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-texto">
            <input
              type="checkbox"
              checked={isShipping}
              onChange={(e) => setIsShipping(e.target.checked)}
              className="size-5 accent-violeta"
            />
            De aquí sale la mercadería
          </label>
        </fieldset>
      </div>
    </Modal>
  );
};

export default AddressDialog;
