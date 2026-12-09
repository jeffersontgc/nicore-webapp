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
import Select from "@/components/ui/select";
import TextField from "@/components/ui/text-field";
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
            className="rounded-campo border border-error/30 bg-error-suave px-3.5 py-2.5 text-sm font-medium text-error-texto"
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
              <b className="cifra font-semibold text-error-texto">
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
          <TextField
            label="Cuánto abona"
            id="ab-amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="cifra text-right text-xl font-bold"
          />

          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setAmount(String(balance))}
            >
              Todo
            </Button>
            {overdue > 0 && overdue < balance ? (
              <Button
                size="sm"
                variant="dangerGhost"
                onClick={() => setAmount(String(overdue))}
              >
                Solo lo vencido
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setAmount(String(Math.round(balance / 2)))}
            >
              La mitad
            </Button>
          </div>

          {tooMuch ? (
            <p
              role="alert"
              className="mt-2 text-xs font-medium text-error-texto"
            >
              No se puede abonar más de lo que se debe. Esta cuenta no lleva
              saldo a favor.
            </p>
          ) : left <= 0 ? (
            <p className="mt-2 text-xs text-exito-texto">
              Con esto queda al día.
            </p>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Select
              label="Con qué paga"
              value={methodUuid}
              onChange={setMethodUuid}
              placeholder="Efectivo"
              isEmptyValueMeaningful
              options={methods.map((method) => ({
                value: method.uuid,
                label: method.name,
              }))}
            />
          </div>

          {branches.length > 1 ? (
            <div>
              <Select
                label="Dónde entra"
                value={branch}
                onChange={setBranch}
                hasEmptyOption={false}
                options={branches.map((item) => ({
                  value: item.uuid,
                  label: item.name,
                }))}
              />
              <p className="mt-1.5 text-xs text-tenue">
                Puede abonar en cualquier sucursal, no solo donde fió.
              </p>
            </div>
          ) : (
            <div />
          )}
        </div>

        {isCash ? (
          <p className="flex items-start gap-2 rounded-campo border border-aviso/30 bg-aviso-suave px-3.5 py-2.5 text-[13px] text-aviso-texto">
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
          <TextField
            label="Referencia"
            id="ab-reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            autoComplete="off"
            placeholder="Número de recibo o transferencia"
          />
          <TextField
            label="Nota"
            id="ab-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            autoComplete="off"
            placeholder="Lo trajo el hijo"
          />
        </div>
      </div>
    </Modal>
  );
};

export default PaymentDialog;
