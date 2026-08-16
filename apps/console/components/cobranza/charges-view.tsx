"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client/react";

import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import ChipToggle from "@/components/ui/chip-toggle";
import Select from "@/components/ui/select";
import StatusChip from "@/components/ui/status-chip";
import GenerateChargesPanel from "@/components/cobranza/generate-charges-panel";
import PaymentDialog from "@/components/cobranza/payment-dialog";
import useDebounce from "@/hooks/useDebounce";
import {
  CHARGE_STATUS_LABEL,
  formatDate,
  overdueTone,
} from "@/lib/store-labels";
import { PLATFORM_CHARGES } from "@/utils/querys";
import type {
  ChargeListRow,
  ChargeStatus,
  PlatformChargesData,
} from "@/types/billing";

const TAKE = 20;

const ESTADOS: { value: ChargeStatus; label: string }[] = [
  { value: "PENDING", label: "Pendiente" },
  { value: "PARTIAL", label: "Abonado" },
  { value: "PAID", label: "Pagado" },
  { value: "OVERDUE", label: "Vencido" },
  { value: "CANCELLED", label: "Anulado" },
];

/**
 * Cargos del período y su cobro.
 *
 * Es la pantalla de trabajo diario: se genera el mes, se ve quién debe y se
 * registra lo que se cobró en la calle.
 */
const ChargesView = () => {
  const [search, setSearch] = React.useState<string>("");
  const [status, setStatus] = React.useState<ChargeStatus | "">("");
  const [onlyOverdue, setOnlyOverdue] = React.useState<boolean>(false);
  const [page, setPage] = React.useState<number>(1);
  const [target, setTarget] = React.useState<ChargeListRow | null>(null);

  const debouncedSearch: string = useDebounce(search, 300);

  const { data, loading, error, refetch } = useQuery<PlatformChargesData>(
    PLATFORM_CHARGES,
    {
      variables: {
        page,
        take: TAKE,
        search: debouncedSearch || undefined,
        status: status || undefined,
        onlyOverdue: onlyOverdue || undefined,
      },
      // Saldos: no se sirven de caché. Sobre este número se decide a quién
      // cobrar y a quién suspender.
      fetchPolicy: "network-only",
    },
  );

  const result = data?.platformCharges;
  const rows = result?.data ?? [];

  const reset = (fn: () => void): void => {
    fn();
    setPage(1);
  };

  return (
    <>
      <GenerateChargesPanel onGenerated={() => void refetch()} />

      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-borde px-5 py-4">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <label
              htmlFor="buscar-cargo"
              className="block text-xs font-semibold text-texto"
            >
              Buscar
            </label>
            <input
              id="buscar-cargo"
              type="search"
              value={search}
              onChange={(e) => reset(() => setSearch(e.target.value))}
              placeholder="Nombre de la tienda"
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div className="w-[170px]">
            <Select
              label="Estado"
              placeholder="Todos"
              value={status}
              onChange={(e) =>
                reset(() => setStatus(e.target.value as ChargeStatus | ""))
              }
              options={ESTADOS.map((s) => ({ value: s.value, label: s.label }))}
            />
          </div>

          {/* Chip y no casilla: es un filtro, y encendido tiene que verse
              desde lejos para que nadie lea la lista creyendo que está
              completa.

              Sin envoltorio: el contenedor alinea por abajo (`items-end`), que
              es donde terminan los campos de al lado. */}
          <ChipToggle
            label="Solo vencidos con saldo"
            checked={onlyOverdue}
            onChange={(v) => reset(() => setOnlyOverdue(v))}
          />

          {result ? (
            <p className="ml-auto text-xs text-tenue">
              Pendiente del filtro:{" "}
              <span className="font-semibold text-texto">
                <Money amount={result.totalPending} />
              </span>
            </p>
          ) : null}
        </div>

        {error && !data ? (
          <div className="px-5">
            <ErrorNote
              message={`No se pudieron cargar los cargos. ${error.message}`}
              onRetry={() => void refetch()}
            />
          </div>
        ) : loading && !data ? (
          <Loader label="Cargando los cargos…" />
        ) : rows.length === 0 ? (
          <EmptyNote>
            {debouncedSearch || status || onlyOverdue
              ? "Ningún cargo coincide con esos filtros."
              : "Todavía no hay cargos emitidos. Generá los del período."}
          </EmptyNote>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-borde text-left">
                    {[
                      "Tienda",
                      "Período",
                      "Vence",
                      "Estado",
                      "Monto",
                      "Pendiente",
                      "",
                    ].map((h, i) => (
                      <th
                        key={h || `acc-${i}`}
                        className={`px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase ${
                          i >= 4 ? "text-right" : ""
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-borde">
                  {rows.map((row: ChargeListRow) => {
                    const estado = CHARGE_STATUS_LABEL[row.status];

                    return (
                      <tr
                        key={row.uuid}
                        className="transition-colors hover:bg-superficie-2"
                      >
                        <td className="px-5 py-3">
                          <Link
                            href={`/cobranza/${row.uuid}`}
                            className="block font-medium text-texto hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                          >
                            {row.storeName}
                          </Link>
                          <span className="text-xs text-tenue">
                            {row.planName ?? "Sin plan"}
                          </span>
                        </td>

                        <td className="cifra px-5 py-3 text-xs text-tenue">
                          {formatDate(row.periodStart)} →{" "}
                          {formatDate(row.periodEnd)}
                        </td>

                        <td className="px-5 py-3">
                          <span className="cifra text-xs text-tenue">
                            {formatDate(row.dueDate)}
                          </span>
                          {row.daysOverdue > 0 && row.pending > 0 ? (
                            <span className="ml-2">
                              <StatusChip
                                tone={overdueTone(row.daysOverdue)}
                                label={`+${row.daysOverdue} d`}
                              />
                            </span>
                          ) : null}
                        </td>

                        <td className="px-5 py-3">
                          <StatusChip tone={estado.tone} label={estado.label} />
                        </td>

                        <td className="px-5 py-3 text-right">
                          <Money amount={row.amount} />
                        </td>

                        <td className="px-5 py-3 text-right">
                          {row.pending > 0 ? (
                            <span className="font-semibold text-error">
                              <Money amount={row.pending} />
                            </span>
                          ) : (
                            <span className="text-tenue">—</span>
                          )}
                        </td>

                        <td className="px-5 py-3 text-right">
                          {row.pending > 0 && row.status !== "CANCELLED" ? (
                            <button
                              type="button"
                              onClick={() => setTarget(row)}
                              className="rounded-campo px-2.5 py-1 text-xs font-semibold text-violeta-texto transition-colors hover:bg-violeta-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                            >
                              Registrar pago
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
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
        <PaymentDialog
          key={target.uuid}
          charge={target}
          onClose={() => setTarget(null)}
          onDone={() => {
            setTarget(null);
            void refetch();
          }}
        />
      ) : null}
    </>
  );
};

export default ChargesView;
