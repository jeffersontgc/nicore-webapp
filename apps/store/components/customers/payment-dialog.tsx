"use client";

import React from "react";
import {
  fetchPaymentMethods,
  type PaymentMethod,
  type ShellBranch,
} from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { toNumber } from "@/lib/customer-labels";

export interface PaymentValues {
  branchUuid: string;
  amount: number;
  paymentMethodUuid?: string;
  reference: string;
  notes: string;
}

interface Props {
  storeUuid: string;
  customerName: string;
  /** Lo que debe hoy. Es el tope del abono. */
  balance: number;
  /** Lo que ya se pasó de fecha, para cobrarlo primero. */
  overdue: number;
  branches: ShellBranch[];
  branchUuid: string;
  onClose: () => void;
  onConfirm: (values: PaymentValues) => void;
  isBusy: boolean;
  error: string | null;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Recibir un abono.
 *
 * **Viene puesto el saldo completo** porque pagar todo es lo que se hace la
 * mayoría de las veces; el abono parcial es la excepción y para eso se borra el
 * número. Cuando hay algo vencido, ofrece además el atajo de cobrar solo eso:
 * es la conversación real del mostrador —"pagame al menos lo atrasado"—.
 *
 * **Avisa de que el efectivo entra a la gaveta.** Es plata que no corresponde a
 * ninguna venta del turno, y quien cierra la caja por la noche tiene que saber
 * de dónde salió el sobrante.
 */
const PaymentDialog = ({
  storeUuid,
  customerName,
  balance,
  overdue,
  branches,
  branchUuid,
  onClose,
  onConfirm,
  isBusy,
  error,
}: Props) => {
  const [amount, setAmount] = React.useState<string>(String(balance));
  const [methodUuid, setMethodUuid] = React.useState<string>("");
  const [branch, setBranch] = React.useState<string>(
    branchUuid || (branches[0]?.uuid ?? ""),
  );
  const [reference, setReference] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);

  React.useEffect((): (() => void) => {
    let active = true;
    fetchPaymentMethods(storeUuid)
      .then((list) => {
        // El fiado no es forma de pagar un fiado.
        if (active) setMethods(list.filter((m) => m.type !== "CREDIT"));
      })
      .catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [storeUuid]);

  const value = toNumber(amount);
  const tooMuch = value > balance;
  const left = balance - value;
  // Sin forma de pago elegida se asume efectivo, que es lo que ocurre casi
  // siempre; el aviso de la gaveta tiene que salir también en ese caso.
  const chosen = methods.find((m) => m.uuid === methodUuid);
  const isCash = !methodUuid || chosen?.type === "CASH";

  return (
    <Modal
      title={`Abono de ${customerName}`}
      subtitle={`Debe C$ ${balance.toFixed(2)}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onConfirm({
                branchUuid: branch,
                amount: value,
                ...(methodUuid && { paymentMethodUuid: methodUuid }),
                reference: reference.trim(),
                notes: notes.trim(),
              })
            }
            disabled={value <= 0 || tooMuch || !branch}
            loading={isBusy}
            loadingText="Registrando…"
          >
            Recibir el abono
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

        <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
          <div className="flex items-baseline justify-between gap-3 bg-superficie px-3.5 py-2.5">
            <span className="text-sm text-tenue">Debe</span>
            <b className="cifra font-semibold text-texto">
              <Money amount={balance} />
            </b>
          </div>
          {overdue > 0 ? (
            <div className="flex items-baseline justify-between gap-3 bg-superficie px-3.5 py-2.5">
              <span className="text-sm text-tenue">De eso, vencido</span>
              <b className="cifra font-semibold text-error">
                <Money amount={overdue} />
              </b>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between gap-3 bg-superficie-2 px-3.5 py-2.5">
            <span className="text-sm font-semibold text-texto">
              Quedaría debiendo
            </span>
            <b className="cifra text-lg font-bold text-texto">
              <Money amount={Math.max(0, left)} />
            </b>
          </div>
        </div>

        <div>
          <label htmlFor="ab-amount" className={LABEL}>
            Cuánto abona
          </label>
          <input
            id="ab-amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`cifra text-right text-xl font-bold ${FIELD}`}
          />

          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAmount(String(balance))}
              className="h-9 rounded-campo border border-borde bg-superficie-2 px-3 text-xs font-semibold text-texto transition-colors hover:border-violeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              Todo
            </button>
            {overdue > 0 && overdue < balance ? (
              <button
                type="button"
                onClick={() => setAmount(String(overdue))}
                className="h-9 rounded-campo border border-error/40 bg-error/10 px-3 text-xs font-semibold text-error transition-colors hover:border-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                Solo lo vencido
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setAmount(String(Math.round(balance / 2)))}
              className="h-9 rounded-campo border border-borde bg-superficie-2 px-3 text-xs font-semibold text-texto transition-colors hover:border-violeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              La mitad
            </button>
          </div>

          {tooMuch ? (
            <p role="alert" className="mt-2 text-xs font-medium text-error">
              No se puede abonar más de lo que se debe. Esta cuenta no lleva
              saldo a favor.
            </p>
          ) : left <= 0 ? (
            <p className="mt-2 text-xs text-exito">Con esto queda al día.</p>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ab-method" className={LABEL}>
              Con qué paga
            </label>
            <select
              id="ab-method"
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

          {branches.length > 1 ? (
            <div>
              <label htmlFor="ab-branch" className={LABEL}>
                Dónde entra
              </label>
              <select
                id="ab-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className={FIELD}
              >
                {branches.map((item) => (
                  <option key={item.uuid} value={item.uuid}>
                    {item.name}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-tenue">
                Puede abonar en cualquier sucursal, no solo donde fió.
              </p>
            </div>
          ) : (
            <div />
          )}
        </div>

        {isCash ? (
          <p className="flex items-start gap-2 rounded-campo border border-aviso/30 bg-aviso/10 px-3.5 py-2.5 text-[13px] text-aviso">
            <TriangleAlert
              size={16}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>
              El efectivo entra a la caja abierta. Hace falta tener un turno
              abierto: si no, el dinero queda en la gaveta sin registrar y el
              arqueo sale sobrado.
            </span>
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ab-reference" className={LABEL}>
              Referencia
            </label>
            <input
              id="ab-reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              autoComplete="off"
              placeholder="Número de recibo o transferencia"
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="ab-notes" className={LABEL}>
              Nota
            </label>
            <input
              id="ab-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              autoComplete="off"
              placeholder="Lo trajo el hijo"
              className={FIELD}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default PaymentDialog;
