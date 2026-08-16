"use client";

import Link from "next/link";
import { useQuery } from "@apollo/client/react";

import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import {
  CHARGE_STATUS_LABEL,
  formatDate,
  PAYMENT_METHOD_LABEL,
} from "@/lib/store-labels";
import { PLATFORM_CHARGE } from "@/utils/querys";
import type { ChargePayment, PlatformChargeData } from "@/types/billing";

interface Props {
  uuid: string;
}

interface DatoProps {
  label: string;
  children: React.ReactNode;
}

const Dato = ({ label, children }: DatoProps) => {
  return (
    <div className="space-y-0.5">
      <dt className="text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
        {label}
      </dt>
      <dd className="text-sm text-texto">{children}</dd>
    </div>
  );
};

/**
 * Detalle de un cargo con sus pagos aplicados.
 *
 * Es la pantalla de la discusión *"yo ya pagué"*: por eso los pagos van con su
 * fecha, su forma de cobro y su número de recibo, que es lo que se enseña.
 */
const ChargeDetail = ({ uuid }: Props) => {
  const { data, loading, error, refetch } = useQuery<PlatformChargeData>(
    PLATFORM_CHARGE,
    { variables: { uuid }, fetchPolicy: "cache-and-network" },
  );

  if (error && !data) {
    return (
      <ErrorNote
        message={`No se pudo cargar el cargo. ${error.message}`}
        onRetry={() => void refetch()}
      />
    );
  }

  if (loading && !data) return <Loader label="Cargando el cargo…" />;
  if (!data) return null;

  const charge = data.platformCharge;
  const estado = CHARGE_STATUS_LABEL[charge.status];
  const pending = charge.amount - charge.paidAmount;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <StatusChip tone={estado.tone} label={estado.label} />
        <Link
          href={`/tiendas/${charge.store.uuid}`}
          className="text-sm font-medium text-violeta-texto hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          {charge.store.name}
        </Link>
      </div>

      <Card>
        <header className="border-b border-borde px-5 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            El cargo
          </h2>
        </header>

        <dl className="grid gap-5 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato label="Monto">
            <Money amount={charge.amount} />
          </Dato>
          <Dato label="Cobrado">
            <Money amount={charge.paidAmount} />
          </Dato>
          <Dato label="Pendiente">
            {pending > 0 ? (
              <span className="font-semibold text-error">
                <Money amount={pending} />
              </span>
            ) : (
              <span className="text-exito">Saldado</span>
            )}
          </Dato>
          <Dato label="Vence">{formatDate(charge.dueDate)}</Dato>
          <Dato label="Período">
            {formatDate(charge.periodStart)} → {formatDate(charge.periodEnd)}
          </Dato>
          <Dato label="Emitido">{formatDate(charge.issuedAt)}</Dato>
          <Dato label="Moneda">{charge.currencyCode}</Dato>
          {charge.notes ? <Dato label="Notas">{charge.notes}</Dato> : null}
        </dl>
      </Card>

      <Card>
        <header className="border-b border-borde px-5 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            Pagos aplicados
          </h2>
          <p className="text-xs text-tenue">
            {charge.payments.length === 0
              ? "Todavía no se ha cobrado nada."
              : `${charge.payments.length} ${charge.payments.length === 1 ? "pago" : "pagos"} registrados.`}
          </p>
        </header>

        {charge.payments.length === 0 ? (
          <EmptyNote>Sin pagos. Se registran desde la lista de cargos.</EmptyNote>
        ) : (
          <ul className="divide-y divide-borde px-5">
            {charge.payments.map((p: ChargePayment) => (
              <li
                key={p.uuid}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <span className="cifra block text-sm text-texto">
                    {formatDate(p.paidAt)} · {PAYMENT_METHOD_LABEL[p.method]}
                  </span>
                  <span className="text-xs text-tenue">
                    {p.receiptNumber
                      ? `Recibo ${p.receiptNumber}`
                      : "Sin número de recibo"}
                    {p.notes ? ` · ${p.notes}` : ""}
                  </span>
                </div>
                <span className="shrink-0 font-semibold text-texto">
                  <Money amount={p.amount} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
};

export default ChargeDetail;
