"use client";

import React from "react";
import type { CustomerProfile } from "@nicore/data";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { toNumber } from "@/lib/customer-labels";

export interface CreditTermsValues {
  creditEnabled: boolean;
  creditLimit: number;
}

interface Props {
  customer: CustomerProfile;
  onClose: () => void;
  onSave: (values: CreditTermsValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * A quién se le fía y hasta cuánto.
 *
 * **Bajar el límite por debajo de lo que ya debe está permitido y se avisa.**
 * Es justo lo que se hace cuando alguien se atrasa: no se le quita lo que debe,
 * se le cierra el grifo. Esconder esa posibilidad obligaría a cobrar primero
 * para poder cerrar el crédito, que es al revés de como pasa.
 *
 * **Apagar el fiado no borra la cuenta**: el saldo sigue, el historial sigue y
 * puede seguir abonando. Decirlo aquí evita el miedo a tocar el interruptor.
 */
const CreditTermsDialog = ({
  customer,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const [enabled, setEnabled] = React.useState<boolean>(customer.creditEnabled);
  const [limit, setLimit] = React.useState<string>(
    String(
      customer.hasCreditAccount
        ? customer.creditLimit
        : customer.storeDefaultCreditLimit,
    ),
  );

  const value = Math.max(0, toNumber(limit));
  const belowDebt = enabled && value < customer.balance;

  return (
    <Modal
      title="Condiciones de fiado"
      subtitle={customer.name}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({ creditEnabled: enabled, creditLimit: value })
            }
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar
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

        {!customer.storeAllowsCredit ? (
          <p className="rounded-campo border border-aviso/30 bg-aviso/10 px-3.5 py-2.5 text-[13px] font-medium text-aviso">
            Esta tienda tiene el fiado apagado en su configuración. Aunque se lo
            actives al cliente, la venta a crédito no se lo va a permitir.
          </p>
        ) : null}

        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-texto">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="mt-0.5 size-5 accent-violeta"
          />
          <span>
            A {customer.name} se le fía
            <span className="block text-xs text-tenue">
              Apagarlo no borra su cuenta: el saldo y el historial siguen ahí, y
              puede seguir abonando. Solo deja de poder llevarse cosas fiadas.
            </span>
          </span>
        </label>

        <div>
          <label htmlFor="ct-limit" className={LABEL}>
            Hasta cuánto se le fía
          </label>
          <input
            id="ct-limit"
            type="text"
            inputMode="decimal"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            autoComplete="off"
            disabled={!enabled}
            className={`cifra text-right ${FIELD} disabled:opacity-50`}
          />
          <p className="mt-1.5 text-xs text-tenue">
            Al llegar al límite se avisa, no se bloquea: pasarse lo autoriza el
            dueño y queda registrado.
          </p>
        </div>

        {customer.balance > 0 ? (
          <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
            <div className="flex items-baseline justify-between gap-3 bg-superficie px-3.5 py-2.5">
              <span className="text-sm text-tenue">Debe ahora</span>
              <b className="cifra font-semibold text-texto">
                <Money amount={customer.balance} />
              </b>
            </div>
            <div className="flex items-baseline justify-between gap-3 bg-superficie-2 px-3.5 py-2.5">
              <span className="text-sm font-semibold text-texto">
                Le quedaría de margen
              </span>
              <b
                className={`cifra font-bold ${
                  value - customer.balance < 0 ? "text-error" : "text-texto"
                }`}
              >
                <Money amount={value - customer.balance} />
              </b>
            </div>
          </div>
        ) : null}

        {belowDebt ? (
          <p className="rounded-campo border border-aviso/30 bg-aviso/10 px-3.5 py-2.5 text-[13px] font-medium text-aviso">
            El límite queda por debajo de lo que ya debe. No se le quita la
            deuda: se le cierra el grifo hasta que abone.
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default CreditTermsDialog;
