"use client";

import React from "react";
import { useMutation } from "@apollo/client/react";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Select from "@/components/ui/select";
import TextField from "@/components/ui/text-field";
import { PAYMENT_METHOD_LABEL } from "@/lib/store-labels";
import { REGISTER_PAYMENT } from "@/utils/querys";
import type { PlatformPaymentMethod } from "@/types/dashboard";
import type { ChargeListRow } from "@/types/billing";

interface Props {
  charge: ChargeListRow;
  onClose: () => void;
  onDone: () => void;
}

const METODOS: PlatformPaymentMethod[] = ["CASH", "TRANSFER", "CHECK"];

/**
 * Registro de un cobro.
 *
 * El monto viene con el saldo pendiente ya puesto, que es lo que se cobra la
 * mayoría de las veces; se puede bajar porque **los parciales son la norma**
 * en cobro presencial, no la excepción.
 *
 * Se monta solo cuando hay un cargo elegido, con `key={charge.uuid}`.
 *
 * Saldar el cargo reactiva la tienda automáticamente: eso lo resuelve el
 * backend en la misma transacción del pago.
 */
const PaymentDialog = ({ charge, onClose, onDone }: Props) => {
  // El saldo pendiente viene puesto: es lo que se cobra la mayoría de las
  // veces. El padre monta este diálogo con `key={charge.uuid}`, así que al
  // cambiar de cargo React lo remonta y el estado se recalcula solo — sin un
  // efecto que lo resetee, que dispararía un render en cascada.
  const [amount, setAmount] = React.useState<string>(String(charge.pending));
  const [method, setMethod] = React.useState<PlatformPaymentMethod>("CASH");
  const [receipt, setReceipt] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");

  const [registerPayment, { loading, error, reset }] =
    useMutation(REGISTER_PAYMENT);

  const value = Number(amount);
  const invalid: boolean =
    !amount || Number.isNaN(value) || value <= 0 || value > charge.pending;

  const handleClose = (): void => {
    reset();
    onClose();
  };

  const handleSubmit = async (): Promise<void> => {
    const result = await registerPayment({
      variables: {
        input: {
          chargeUuid: charge.uuid,
          amount: value,
          method,
          receiptNumber: receipt.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      },
    }).catch(() => null);

    if (result?.data) onDone();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pago-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo/40 p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") handleClose();
      }}
    >
      <div className="w-full max-w-md rounded-modal border border-borde bg-superficie shadow-lg">
        <header className="border-b border-borde px-5 py-4">
          <h2
            id="pago-titulo"
            className="text-sm font-semibold tracking-tight text-texto"
          >
            Registrar pago
          </h2>
          <p className="text-xs text-tenue">
            {charge.storeName} · pendiente <Money amount={charge.pending} />
          </p>
        </header>

        <div className="space-y-4 px-5 py-4">
          <TextField
            label="Monto"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={
              amount && value > charge.pending
                ? "No puede ser mayor que el saldo pendiente"
                : undefined
            }
            helper="Se admiten pagos parciales."
          />

          <Select
            label="Forma de cobro"
            value={method}
            onChange={(e) =>
              setMethod(e.target.value as PlatformPaymentMethod)
            }
            options={METODOS.map((m) => ({
              value: m,
              label: PAYMENT_METHOD_LABEL[m],
            }))}
          />

          <TextField
            label="Número de recibo"
            value={receipt}
            onChange={(e) => setReceipt(e.target.value)}
            helper="Es lo que se enseña cuando el cliente discute si pagó."
          />

          <TextField
            label="Notas"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            helper="Opcional"
          />

          {error ? <ErrorNote message={error.message} /> : null}
        </div>

        <footer className="flex justify-end gap-3 border-t border-borde px-5 py-4">
          <Button variant="secondary" type="button" onClick={handleClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={invalid}
            loading={loading}
            loadingText="Registrando…"
            onClick={() => void handleSubmit()}
          >
            Registrar pago
          </Button>
        </footer>
      </div>
    </div>
  );
};

export default PaymentDialog;
