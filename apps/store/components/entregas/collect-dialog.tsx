"use client";

import React from "react";
import {
  fetchPaymentMethods,
  type DeliveryRow,
  type PaymentMethod,
} from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { toNumber } from "@/lib/delivery-labels";

export interface CollectValues {
  amount: number;
  paymentMethodUuid?: string;
  reference: string;
}

interface Props {
  storeUuid: string;
  delivery: DeliveryRow;
  onClose: () => void;
  onConfirm: (values: CollectValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * El repartidor volvió con la plata.
 *
 * **Viene puesto lo que hay que cobrar**, que sale de lo que la venta dejó a
 * deber. Cobrar parcialmente se permite —el cliente pagó la mitad y el resto
 * queda fiado— y para eso se borra el número.
 *
 * **Avisa de que el cobro es un abono.** No es un detalle técnico: significa
 * que el mismo movimiento baja el saldo del cliente y entra al arqueo de la
 * noche, y quien lo registra tiene que saber que no hace falta apuntarlo dos
 * veces.
 *
 * Cuando la venta no dejó nada a deber, el diálogo lo dice y no pide monto: no
 * hay nada que abonar y solo se marca la entrega como cobrada.
 */
const CollectDialog = ({
  storeUuid,
  delivery,
  onClose,
  onConfirm,
  isBusy,
  error,
}: Props) => {
  const owed = delivery.amountToCollect;
  const [amount, setAmount] = React.useState<string>(
    owed > 0 ? String(owed) : "",
  );
  const [methodUuid, setMethodUuid] = React.useState<string>("");
  const [reference, setReference] = React.useState<string>("");
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);

  React.useEffect((): (() => void) => {
    let active = true;
    fetchPaymentMethods(storeUuid)
      .then((list) => {
        // El fiado no es forma de cobrar un contra entrega.
        if (active) setMethods(list.filter((m) => m.type !== "CREDIT"));
      })
      .catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [storeUuid]);

  const value = toNumber(amount);
  const tooMuch = owed > 0 && value > owed;
  const left = owed - value;
  const isCash = !methodUuid || methods.find((m) => m.uuid === methodUuid)?.type === "CASH";
  const nothingOwed = owed <= 0;

  return (
    <Modal
      title="Registrar el cobro"
      subtitle={`${delivery.deliveryNumber}${
        delivery.recipientName ? ` · ${delivery.recipientName}` : ""
      }`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onConfirm({
                amount: nothingOwed ? 0 : value,
                ...(methodUuid && { paymentMethodUuid: methodUuid }),
                reference: reference.trim(),
              })
            }
            disabled={!nothingOwed && (value <= 0 || tooMuch)}
            loading={isBusy}
            loadingText="Registrando…"
          >
            {nothingOwed ? "Marcar cobrada" : "Recibir la plata"}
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

        {nothingOwed ? (
          <p className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
            Esta venta no dejó nada a deber, así que no hay abono que registrar:
            solo se marca la entrega como cobrada y la caja no se mueve.
          </p>
        ) : (
          <>
            <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
              {delivery.saleNumber ? (
                <div className="flex items-baseline justify-between gap-3 bg-superficie px-3.5 py-2.5">
                  <span className="text-sm text-tenue">
                    Venta {delivery.saleNumber}
                  </span>
                  <b className="cifra font-semibold text-texto">
                    <Money amount={delivery.saleTotal ?? 0} />
                  </b>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3 bg-superficie-2 px-3.5 py-2.5">
                <span className="text-sm font-semibold text-texto">
                  Hay que cobrar
                </span>
                <b className="cifra text-lg font-bold text-texto">
                  <Money amount={owed} />
                </b>
              </div>
            </div>

            <div>
              <label htmlFor="col-amount" className={LABEL}>
                Cuánto trajo
              </label>
              <input
                id="col-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`cifra text-right text-xl font-bold ${FIELD}`}
              />
              {tooMuch ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-error">
                  No se puede cobrar más de lo que se debe.
                </p>
              ) : left > 0 ? (
                <p className="mt-1.5 text-xs text-aviso">
                  Quedarían debiendo C$ {left.toFixed(2)}, fiados en su cuenta.
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-exito">
                  Con esto la venta queda pagada.
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="col-method" className={LABEL}>
                  Con qué pagó
                </label>
                <select
                  id="col-method"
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
              <div>
                <label htmlFor="col-reference" className={LABEL}>
                  Referencia
                </label>
                <input
                  id="col-reference"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  autoComplete="off"
                  placeholder="Número de recibo"
                  className={FIELD}
                />
              </div>
            </div>

            <p className="flex items-start gap-2 rounded-campo border border-violeta/30 bg-violeta-suave px-3.5 py-2.5 text-[13px] text-violeta-texto">
              <TriangleAlert
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>
                Se registra como abono{delivery.customerName ? ` de ${delivery.customerName}` : ""}: baja
                su saldo{isCash ? " y el efectivo entra a la caja abierta" : ""}.
                No hace falta apuntarlo en ningún otro lado.
                {isCash
                  ? " Hace falta un turno de caja abierto."
                  : ""}
              </span>
            </p>
          </>
        )}
      </div>
    </Modal>
  );
};

export default CollectDialog;
