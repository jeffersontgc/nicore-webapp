"use client";

import React from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client/react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import StatusChip from "@/components/ui/status-chip";
import SuspendDialog from "@/components/cobranza/suspend-dialog";
import useDebounce from "@/hooks/useDebounce";
import { formatDate, overdueTone } from "@/lib/store-labels";
import {
  OVERDUE_STORES,
  REFRESH_OVERDUE,
  SUSPEND_STORE,
} from "@/utils/querys";
import type {
  OverdueStoreRow,
  OverdueStoresData,
  RefreshOverdueData,
} from "@/types/billing";

const TAKE = 20;

/**
 * Tiendas en mora.
 *
 * Es la pantalla que dispara la suspensión, así que ordena por antigüedad de
 * la deuda y no por monto: quien lleva dos meses sin pagar importa más que
 * quien debe más pero desde el martes.
 */
const OverdueView = () => {
  const [search, setSearch] = React.useState<string>("");
  const [minDays, setMinDays] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);
  const [target, setTarget] = React.useState<OverdueStoreRow | null>(null);

  const debouncedSearch: string = useDebounce(search, 300);

  const { data, loading, error, refetch } = useQuery<OverdueStoresData>(
    OVERDUE_STORES,
    {
      variables: {
        page,
        take: TAKE,
        search: debouncedSearch || undefined,
        minDaysOverdue: minDays ? Number(minDays) : undefined,
      },
      // Cuánto deben hoy: servirlo de caché arriesga suspender a quien acaba
      // de pagar.
      fetchPolicy: "network-only",
    },
  );

  const [refresh, { loading: refreshing, data: refreshed }] =
    useMutation<RefreshOverdueData>(REFRESH_OVERDUE, {
      onCompleted: () => void refetch(),
    });

  const [suspend, { loading: suspending }] = useMutation(SUSPEND_STORE, {
    onCompleted: () => {
      setTarget(null);
      void refetch();
    },
  });

  const result = data?.overdueStores;
  const rows = result?.data ?? [];

  const handleSearch = (value: string): void => {
    setSearch(value);
    setPage(1);
  };

  const handleMinDays = (value: string): void => {
    setMinDays(value);
    setPage(1);
  };

  const movidos = refreshed?.refreshOverdueStatuses;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-tenue">
          {movidos
            ? `${movidos.storesMarkedOverdue} entraron en mora · ${movidos.storesBackToActive} salieron`
            : "La lista se calcula por fecha de vencimiento."}
        </p>

        {/* Los listados calculan la mora al vuelo, pero los estados guardados
            —los que cuenta el panel— no se mueven solos. Esto los pone al día.
            Ver pos-be/docs/plans-and-billing.md. */}
        <Button
          variant="secondary"
          type="button"
          loading={refreshing}
          loadingText="Actualizando…"
          onClick={() => void refresh()}
        >
          Actualizar estados
        </Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-borde px-5 py-4">
          <div className="min-w-[240px] flex-1 space-y-1.5">
            <label
              htmlFor="buscar-mora"
              className="block text-xs font-semibold text-texto"
            >
              Buscar
            </label>
            <input
              id="buscar-mora"
              type="search"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Nombre de la tienda"
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div className="w-[170px] space-y-1.5">
            <label
              htmlFor="dias-mora"
              className="block text-xs font-semibold text-texto"
            >
              Desde (días)
            </label>
            <input
              id="dias-mora"
              type="number"
              min="0"
              value={minDays}
              onChange={(e) => handleMinDays(e.target.value)}
              placeholder="Todos"
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>
        </div>

        {error && !data ? (
          <div className="px-5">
            <ErrorNote
              message={`No se pudo cargar la mora. ${error.message}`}
              onRetry={() => void refetch()}
            />
          </div>
        ) : loading && !data ? (
          <Loader label="Buscando deudas…" />
        ) : rows.length === 0 ? (
          <EmptyNote>
            {debouncedSearch || minDays
              ? "Ninguna tienda coincide con ese filtro."
              : "Nadie debe. Es la pantalla que uno quiere ver vacía."}
          </EmptyNote>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-borde text-left">
                    <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                      Tienda
                    </th>
                    <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                      Plan
                    </th>
                    <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                      Vencido desde
                    </th>
                    <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                      Antigüedad
                    </th>
                    <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                      Debe
                    </th>
                    <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                      Acción
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-borde">
                  {rows.map((row: OverdueStoreRow) => (
                    <tr
                      key={row.storeUuid}
                      className="transition-colors hover:bg-superficie-2"
                    >
                      <td className="px-5 py-3">
                        <Link
                          href={`/tiendas/${row.storeUuid}`}
                          className="font-medium text-texto hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                        >
                          {row.storeName}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-tenue">{row.plan}</td>
                      <td className="cifra px-5 py-3 text-xs text-tenue">
                        {formatDate(row.oldestDueDate)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusChip
                          tone={overdueTone(row.daysOverdue)}
                          label={`${row.daysOverdue} ${row.daysOverdue === 1 ? "día" : "días"}`}
                        />
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-error">
                        <Money amount={row.totalDue} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setTarget(row)}
                          className="rounded-campo px-2.5 py-1 text-xs font-semibold text-error transition-colors hover:bg-error/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                        >
                          Suspender
                        </button>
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

      {target ? (
        <SuspendDialog
          key={target.storeUuid}
          store={target}
          saving={suspending}
          onCancel={() => setTarget(null)}
          onConfirm={(reason) =>
            void suspend({
              variables: { input: { storeUuid: target.storeUuid, reason } },
            })
          }
        />
      ) : null}
    </>
  );
};

export default OverdueView;
