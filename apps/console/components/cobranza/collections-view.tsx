"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client/react";
import { HandCoins, Receipt } from "lucide-react";

import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Select from "@/components/ui/select";
import StatCard from "@/components/ui/stat-card";
import useDebounce from "@/hooks/useDebounce";
import { formatDate, PAYMENT_METHOD_LABEL } from "@/lib/store-labels";
import { COLLECTION_SUMMARY, PLATFORM_PAYMENTS } from "@/utils/querys";
import type { PlatformPaymentMethod } from "@/types/dashboard";
import type {
  CollectionSummaryData,
  PaymentRow,
  PlatformPaymentsData,
} from "@/types/billing";

const TAKE = 20;

/** Primer y último día del mes en curso, en `YYYY-MM-DD`. */
const monthRange = (): { from: string; to: string } => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const pad = (n: number): string => String(n).padStart(2, "0");
  const last = new Date(year, month + 1, 0).getDate();
  return {
    from: `${year}-${pad(month + 1)}-01`,
    to: `${year}-${pad(month + 1)}-${pad(last)}`,
  };
};

const METODOS: PlatformPaymentMethod[] = ["CASH", "TRANSFER", "CHECK"];

/**
 * Recaudación: cuánto entró y con qué formas de cobro.
 *
 * El rango va sobre la **fecha de cobro** y no sobre el período del cargo: aquí
 * la pregunta es cuánta plata entró, y en agosto se cobra lo emitido en julio
 * (ver `pos-be/docs/dashboards.md`).
 */
const CollectionsView = () => {
  const inicial = monthRange();
  const [from, setFrom] = React.useState<string>(inicial.from);
  const [to, setTo] = React.useState<string>(inicial.to);
  const [method, setMethod] = React.useState<PlatformPaymentMethod | "">("");
  const [search, setSearch] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  const debouncedSearch: string = useDebounce(search, 300);

  const { data: summary } = useQuery<CollectionSummaryData>(
    COLLECTION_SUMMARY,
    {
      variables: { dateFrom: from, dateTo: to },
      fetchPolicy: "cache-and-network",
    },
  );

  const { data, loading, error, refetch } = useQuery<PlatformPaymentsData>(
    PLATFORM_PAYMENTS,
    {
      variables: {
        page,
        take: TAKE,
        dateFrom: from,
        dateTo: to,
        method: method || undefined,
        search: debouncedSearch || undefined,
      },
      fetchPolicy: "cache-and-network",
    },
  );

  const result = data?.platformPayments;
  const rows = result?.data ?? [];
  const totals = summary?.collectionSummary;

  const reset = (fn: () => void): void => {
    fn();
    setPage(1);
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cobrado en el rango"
          value={
            totals ? <Money amount={totals.totalCollected} compact /> : "—"
          }
          hint={`${totals?.paymentCount ?? 0} ${
            totals?.paymentCount === 1 ? "pago" : "pagos"
          }`}
          tone={totals && totals.totalCollected > 0 ? "success" : "neutral"}
          icon={HandCoins}
        />

        {METODOS.map((m: PlatformPaymentMethod) => {
          const fila = totals?.byMethod.find((b) => b.method === m);
          return (
            <StatCard
              key={m}
              label={PAYMENT_METHOD_LABEL[m]}
              value={<Money amount={fila?.total ?? 0} compact />}
              hint={`${fila?.paymentCount ?? 0} ${
                fila?.paymentCount === 1 ? "pago" : "pagos"
              }`}
              icon={Receipt}
            />
          );
        })}
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-borde px-5 py-4">
          <div className="w-[160px] space-y-1.5">
            <label
              htmlFor="desde"
              className="block text-xs font-semibold text-texto"
            >
              Desde
            </label>
            <input
              id="desde"
              type="date"
              value={from}
              onChange={(e) => reset(() => setFrom(e.target.value))}
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div className="w-[160px] space-y-1.5">
            <label
              htmlFor="hasta"
              className="block text-xs font-semibold text-texto"
            >
              Hasta
            </label>
            <input
              id="hasta"
              type="date"
              value={to}
              min={from}
              onChange={(e) => reset(() => setTo(e.target.value))}
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div className="w-[170px]">
            <Select
              label="Forma de cobro"
              placeholder="Todas"
              value={method}
              onChange={(e) =>
                reset(() => setMethod(e.target.value as PlatformPaymentMethod | ""))
              }
              options={METODOS.map((m) => ({
                value: m,
                label: PAYMENT_METHOD_LABEL[m],
              }))}
            />
          </div>

          <div className="min-w-[200px] flex-1 space-y-1.5">
            <label
              htmlFor="buscar-pago"
              className="block text-xs font-semibold text-texto"
            >
              Buscar
            </label>
            <input
              id="buscar-pago"
              type="search"
              value={search}
              onChange={(e) => reset(() => setSearch(e.target.value))}
              placeholder="Tienda o número de recibo"
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>
        </div>

        {error && !data ? (
          <div className="px-5">
            <ErrorNote
              message={`No se pudo cargar la recaudación. ${error.message}`}
              onRetry={() => void refetch()}
            />
          </div>
        ) : loading && !data ? (
          <Loader label="Cargando los pagos…" />
        ) : rows.length === 0 ? (
          <EmptyNote>No se cobró nada en ese rango.</EmptyNote>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-borde text-left">
                    {["Tienda", "Período cubierto", "Cobrado", "Forma", "Recibo", "Monto"].map(
                      (h, i) => (
                        <th
                          key={h}
                          className={`px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase ${
                            i === 5 ? "text-right" : ""
                          }`}
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-borde">
                  {rows.map((row: PaymentRow) => (
                    <tr
                      key={row.uuid}
                      className="transition-colors hover:bg-superficie-2"
                    >
                      <td className="px-5 py-3">
                        <Link
                          href={`/cobranza/${row.chargeUuid}`}
                          className="font-medium text-texto hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                        >
                          {row.storeName}
                        </Link>
                      </td>
                      <td className="cifra px-5 py-3 text-xs text-tenue">
                        {formatDate(row.periodStart)} →{" "}
                        {formatDate(row.periodEnd)}
                      </td>
                      <td className="cifra px-5 py-3 text-xs text-tenue">
                        {formatDate(row.paidAt)}
                      </td>
                      <td className="px-5 py-3 text-tenue">
                        {PAYMENT_METHOD_LABEL[row.method]}
                      </td>
                      <td className="cifra px-5 py-3 text-xs text-tenue">
                        {row.receiptNumber ?? "—"}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-texto">
                        <Money amount={row.amount} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              lastPage={result?.lastPage ?? 1}
              total={result?.total ?? 0}
              take={TAKE}
              onChange={setPage}
            />
          </>
        )}
      </Card>
    </>
  );
};

export default CollectionsView;
