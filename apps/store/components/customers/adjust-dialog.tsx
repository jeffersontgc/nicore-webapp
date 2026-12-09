"use client";

import React from "react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Textarea from "@/components/ui/textarea";
import TextField from "@/components/ui/text-field";
import Money from "@/components/ui/money";
import { toNumber } from "@/lib/customer-labels";

export interface AdjustValues {
  amount: number;
  reason: string;
}

interface Props {
  customerName: string;
  balance: number;
  onClose: () => void;
  onSave: (values: AdjustValues) => void;
  isBusy: boolean;
  error: string | null;
}

const LABEL = "mb-1.5 block text-xs font-semibold text-texto";

/**
 * Corregir el saldo a mano.
 *
 * Es lo que en el cuaderno se hace tachando: "le perdoné los cincuenta", "me
 * equivoqué al anotar". Se pregunta primero **en qué dirección** y después
 * cuánto, porque escribir un número negativo en un campo es la clase de cosa
 * que se hace mal a la primera.
 *
 * **El motivo es obligatorio.** Un saldo que se mueve sin que nadie haya pagado
 * ni comprado es exactamente lo que hay que poder explicar seis meses después.
 */
const AdjustDialog = ({
  customerName,
  balance,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [direction, setDirection] = React.useState<"down" | "up">("down");
  const [amount, setAmount] = React.useState<string>("");
  const [reason, setReason] = React.useState<string>("");

  const value = Math.abs(toNumber(amount));
  const signed = direction === "down" ? -value : value;
  const after = balance + signed;
  const negative = after < 0;
  const canSave = value > 0 && reason.trim().length >= 4 && !negative;

  return (
    <Modal
      title="Corregir el saldo"
      subtitle={customerName}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() => onSave({ amount: signed, reason: reason.trim() })}
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar la corrección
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

        <fieldset>
          <legend className={LABEL}>Qué se hace</legend>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "down" as const, label: "Bajarle la deuda" },
              { id: "up" as const, label: "Subirle la deuda" },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={direction === option.id}
                onClick={() => setDirection(option.id)}
                className={`h-12 rounded-campo border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  direction === option.id
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie text-texto-2 hover:border-borde-3 hover:bg-superficie-2"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <TextField
          label="Cuánto"
          id="aj-amount"
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoComplete="off"
          className="cifra text-right text-xl font-bold"
        />

        <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
          <div className="flex items-baseline justify-between gap-3 bg-superficie px-3.5 py-2.5">
            <span className="text-sm text-tenue">Debe ahora</span>
            <b className="cifra font-semibold text-texto">
              <Money amount={balance} />
            </b>
          </div>
          <div className="flex items-baseline justify-between gap-3 bg-superficie-2 px-3.5 py-2.5">
            <span className="text-sm font-semibold text-texto">
              Quedaría debiendo
            </span>
            <b
              className={`cifra text-lg font-bold ${
                negative ? "text-error-texto" : "text-texto"
              }`}
            >
              <Money amount={after} />
            </b>
          </div>
        </div>

        {negative ? (
          <p role="alert" className="text-xs font-medium text-error-texto">
            La corrección deja el saldo en negativo. Esta cuenta no lleva saldo
            a favor: se leería como crédito disponible.
          </p>
        ) : null}

        <Textarea
          label="Por qué"
          id="aj-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={2}
          placeholder="Se le perdonaron cien por el error del sábado"
          helper="Queda en el estado de cuenta. Es lo que explica, meses después, por qué el saldo bajó sin que entrara un peso."
        />
      </div>
    </Modal>
  );
};

export default AdjustDialog;
