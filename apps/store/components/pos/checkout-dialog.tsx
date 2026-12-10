"use client";

import React from "react";
import type { PaymentMethod, PosCustomer, PosInvoicing } from "@nicore/data";
import { Banknote, CreditCard, HandCoins, TriangleAlert } from "lucide-react";

import InvoiceRequestFields from "@/components/pos/invoice-request-fields";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import {
  useInvoiceRequest,
  type InvoiceRequestData,
} from "@/hooks/use-invoice-request";
import { customerName, formatCordobas } from "@/lib/pos-visual";

/** Lo que la pantalla arma y el orquestador manda al servidor. */
export interface ChargeChoice {
  paymentMethodUuid?: string;
  amount: number;
  /** Número de la operación (voucher, transferencia). */
  reference?: string;
  creditAmount: number;
  overLimitApproved: boolean;
  /** `null` = ticket. */
  invoice: InvoiceRequestData | null;
}

interface Props {
  total: number;
  /** El total aún no corresponde al carrito: no se puede cobrar. */
  isTotalPending?: boolean;
  /** Por qué el servidor no pudo calcular el total. */
  totalError?: string | null;
  /** Reintenta el cálculo del total. */
  onRetryTotal?: () => void;
  itemCount: number;
  methods: PaymentMethod[];
  customer: PosCustomer | null;
  /**
   * `null` = no se pudo verificar: la factura queda deshabilitada.
   * Ausente = no se ofrece elegir comprobante (vista previa de ajustes).
   */
  invoicing?: PosInvoicing | null;
  onClose: () => void;
  onCharge: (choice: ChargeChoice) => void;
  isBusy: boolean;
  /** Error del servidor. Se muestra dentro del diálogo, no en un toast. */
  error: string | null;
}

const ICON: Record<string, React.ComponentType<{ size?: number }>> = {
  CASH: Banknote,
  CARD: CreditCard,
  BANK_TRANSFER: CreditCard,
};

/** Los billetes con los que de verdad se paga en Nicaragua. */
const BILLS = [50, 100, 200, 500, 1000];

/**
 * El cobro.
 *
 * Cuatro decisiones que vienen de cómo se cobra en un mostrador:
 *
 * - **Los atajos de billete salen del total**, no de una lista fija: ofrecer
 *   "C$ 500" cuando la venta va en 1.200 no le sirve a nadie.
 * - **El vuelto aparece recién al teclear el monto.** Antes muestra cero, no el
 *   total: un "vuelto C$ 1.553" cuando no se ha recibido nada se lee mal.
 * - **Fiar admite un abono.** "Me paga cien y le fío el resto" es la mitad de
 *   los fiados de una pulpería; obligar a que sea todo o nada empuja al cajero
 *   a hacer dos ventas.
 * - **Pasarse del límite no bloquea**: pide una confirmación explícita, que es
 *   la huella de que alguien lo autorizó.
 */
const CheckoutDialog = ({
  total,
  isTotalPending = false,
  totalError = null,
  onRetryTotal,
  itemCount,
  methods,
  customer,
  invoicing,
  onClose,
  onCharge,
  isBusy,
  error,
}: Props) => {
  const cashMethod = methods.find((m) => m.type === "CASH") ?? null;
  const chargeable = methods.filter((m) => m.type !== "CREDIT");

  const [methodUuid, setMethodUuid] = React.useState<string>(
    cashMethod?.uuid ?? chargeable[0]?.uuid ?? "",
  );
  const [onCredit, setOnCredit] = React.useState<boolean>(false);
  const [receivedText, setReceivedText] = React.useState<string>("");
  const [downPaymentText, setDownPaymentText] = React.useState<string>("");
  const [approved, setApproved] = React.useState<boolean>(false);
  const [referenceText, setReferenceText] = React.useState<string>("");

  const selected = chargeable.find((m) => m.uuid === methodUuid) ?? null;
  const isCash = selected?.type === "CASH";
  const needsReference = !onCredit && Boolean(selected?.requiresReference);
  const reference = referenceText.trim();

  const received = parseFloat(receivedText.replace(/[^\d.]/g, "")) || 0;
  const downPayment = Math.min(
    parseFloat(downPaymentText.replace(/[^\d.]/g, "")) || 0,
    total,
  );
  const creditAmount = onCredit ? Math.max(total - downPayment, 0) : 0;
  const due = total - creditAmount;
  const change = received > 0 ? received - due : 0;
  const isShort = received > 0 && change < 0;

  const invoiceRequest = useInvoiceRequest(invoicing ?? null, customer);

  const canPay = onCredit
    ? Boolean(customer)
    : (!isCash || received >= due) && (!needsReference || reference !== "");
  const canCharge = canPay && invoiceRequest.isValid && !isTotalPending;

  const submit = (): void => {
    if (onCredit) {
      onCharge({
        paymentMethodUuid: downPayment > 0 ? cashMethod?.uuid : undefined,
        amount: downPayment,
        creditAmount,
        overLimitApproved: approved,
        invoice: invoiceRequest.buildRequest(),
      });
      return;
    }
    onCharge({
      paymentMethodUuid: methodUuid,
      // Con tarjeta se cobra el total exacto; en efectivo, lo que puso el
      // cliente: el servidor calcula el vuelto y lo saca de la gaveta.
      amount: isCash ? Math.max(received, due) : due,
      reference: reference || undefined,
      creditAmount: 0,
      overLimitApproved: false,
      invoice: invoiceRequest.buildRequest(),
    });
  };

  const shortcuts = [...BILLS.filter((b) => b > due).slice(0, 3), due];

  return (
    <Modal
      title="Cobrar"
      subtitle={
        <>
          <span className="cifra font-semibold text-texto">
            {formatCordobas(total)}
          </span>{" "}
          · {itemCount} {itemCount === 1 ? "artículo" : "artículos"}
          {isTotalPending && !totalError ? " · Calculando…" : ""}
        </>
      }
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button
            size="touch"
            variant="secondary"
            onClick={onClose}
            disabled={isBusy}
          >
            Volver
          </Button>
          <Button
            size="touch"
            onClick={submit}
            disabled={!canCharge}
            loading={isBusy}
            loadingText="Registrando…"
          >
            {onCredit ? "Fiar esta venta" : `Cobrar ${formatCordobas(due)}`}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <span className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase">
            Forma de pago
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {chargeable.map((m) => {
              const Icon = ICON[m.type] ?? Banknote;
              const isActive = !onCredit && m.uuid === methodUuid;
              return (
                <button
                  key={m.uuid}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setOnCredit(false);
                    setMethodUuid(m.uuid);
                    // El número de un voucher no vale para otra forma de pago.
                    if (m.uuid !== methodUuid) setReferenceText("");
                  }}
                  className={`flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-campo border text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    isActive
                      ? "border-violeta bg-violeta-suave font-semibold text-violeta-texto"
                      : "border-borde bg-superficie font-medium text-texto shadow-sm hover:border-borde-3 hover:bg-superficie-2"
                  }`}
                >
                  <Icon size={20} />
                  {m.name}
                </button>
              );
            })}

            <button
              type="button"
              aria-pressed={onCredit}
              onClick={() => setOnCredit(true)}
              className={`flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-campo border text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                onCredit
                  ? "border-violeta bg-violeta-suave font-semibold text-violeta-texto"
                  : "border-borde bg-superficie font-medium text-texto shadow-sm hover:border-borde-3 hover:bg-superficie-2"
              }`}
            >
              <HandCoins size={20} />
              Fiado
            </button>
          </div>
        </div>

        {!onCredit && isCash ? (
          <div>
            <label
              htmlFor="recibido"
              className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
            >
              Con cuánto paga
            </label>
            <input
              id="recibido"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={receivedText}
              onChange={(e) => setReceivedText(e.target.value)}
              className="cifra h-16 w-full rounded-campo border border-borde bg-superficie px-4 text-right text-3xl font-bold text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
            />

            <div className="mt-2.5 flex flex-wrap gap-2">
              {shortcuts.map((n, i) => (
                <button
                  key={`${n}-${i}`}
                  type="button"
                  onClick={() => setReceivedText(n.toFixed(2))}
                  className="cifra h-12 rounded-campo border border-borde bg-superficie px-4 text-[15px] font-semibold text-texto shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  {n === due ? "Justo" : formatCordobas(n)}
                </button>
              ))}
            </div>

            <div
              className={`mt-4 flex items-baseline justify-between gap-3 rounded-tarjeta px-4 py-4 ${
                isShort ? "bg-error-suave" : "bg-superficie-2"
              }`}
            >
              <span
                className={`text-[11px] font-bold tracking-[0.07em] uppercase ${
                  isShort ? "text-error-texto" : "text-tenue"
                }`}
              >
                {isShort ? "Falta" : "Vuelto"}
              </span>
              <span
                className={`cifra text-4xl font-bold tracking-[-0.034em] whitespace-nowrap ${
                  isShort ? "text-error-texto" : "text-texto"
                }`}
              >
                <Money amount={Math.abs(change)} />
              </span>
            </div>
          </div>
        ) : null}

        {needsReference && selected ? (
          <div>
            <label
              htmlFor="referencia"
              className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
            >
              Número de operación
            </label>
            <input
              id="referencia"
              type="text"
              autoComplete="off"
              autoFocus
              value={referenceText}
              onChange={(e) => setReferenceText(e.target.value)}
              aria-describedby="referencia-ayuda"
              className="cifra h-14 w-full rounded-campo border border-borde bg-superficie px-4 text-xl font-semibold text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
            />
            <p id="referencia-ayuda" className="mt-2 text-[13px] text-tenue">
              El que trae el comprobante de {selected.name.toLowerCase()}. Con
              él se encuentra el cobro en el estado del banco.
            </p>
          </div>
        ) : null}

        {onCredit ? (
          <div className="space-y-3">
            {!customer ? (
              <p
                role="alert"
                className="flex items-start gap-2.5 rounded-campo bg-aviso-suave px-3.5 py-3 text-[13.5px] font-medium text-aviso-texto"
              >
                <TriangleAlert
                  size={17}
                  aria-hidden="true"
                  className="mt-px shrink-0"
                />
                Para fiar hay que elegir al cliente en el carrito. Sin nombre no
                hay a quién cobrarle después.
              </p>
            ) : (
              <>
                <p className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13.5px] text-tenue">
                  <b className="font-semibold text-texto">
                    {customerName(customer)}
                  </b>{" "}
                  se lleva {formatCordobas(total)}. Esta venta{" "}
                  <b className="font-semibold text-texto">no entra a la caja</b>
                  .
                </p>

                <div>
                  <label
                    htmlFor="abono"
                    className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
                  >
                    Abona ahora (opcional)
                  </label>
                  <input
                    id="abono"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={downPaymentText}
                    onChange={(e) => setDownPaymentText(e.target.value)}
                    placeholder="0.00"
                    className="cifra h-14 w-full rounded-campo border border-borde bg-superficie px-4 text-right text-2xl font-bold text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
                  />
                  <p className="mt-2 text-[13px] text-tenue">
                    Queda a crédito{" "}
                    <b className="cifra font-semibold text-texto">
                      <Money amount={creditAmount} />
                    </b>
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-campo border border-borde px-3.5 py-3 text-[13.5px] text-texto">
                  <input
                    type="checkbox"
                    checked={approved}
                    onChange={(e) => setApproved(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--violeta)]"
                  />
                  <span>
                    El dueño autoriza pasar del límite de crédito
                    <span className="mt-0.5 block text-xs text-tenue">
                      Marcalo solo si hace falta. El servidor rechaza la venta
                      si se pasa y esto no viene marcado.
                    </span>
                  </span>
                </label>
              </>
            )}
          </div>
        ) : null}

        {invoicing !== undefined ? (
          <InvoiceRequestFields
            invoicing={invoicing}
            request={invoiceRequest}
            hasCustomer={customer !== null}
          />
        ) : null}

        {(error ?? totalError) ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error-suave px-3.5 py-3 text-sm font-medium text-error-texto"
          >
            <TriangleAlert
              size={17}
              aria-hidden="true"
              className="mt-px shrink-0"
            />
            <span className="min-w-0 flex-1">{error ?? totalError}</span>
            {!error && totalError && onRetryTotal ? (
              <Button size="touch" variant="secondary" onClick={onRetryTotal}>
                Reintentar
              </Button>
            ) : null}
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default CheckoutDialog;
