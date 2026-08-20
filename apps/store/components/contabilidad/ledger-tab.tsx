"use client";

import React from "react";
import {
  fetchChartOfAccounts,
  fetchGeneralLedger,
  type ChartAccount,
  type GeneralLedgerView,
  type LedgerMovement,
} from "@nicore/data";
import { ListTree } from "lucide-react";

import type { TabProps } from "@/components/contabilidad/tab-props";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import {
  ACCOUNT_TYPE,
  ENTRY_STATUS,
  formatColumn,
  formatDate,
  NORMAL_BALANCE,
} from "@/lib/accounting-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el mayor.";

const TAKE = 50;

/**
 * El libro mayor de una cuenta.
 *
 * **El saldo corre desde el saldo de apertura**, no desde cero. Es lo que hace
 * útil un mayor: la primera línea de agosto arranca donde terminó julio, y el
 * saldo de la última línea es el que va al balance. El servidor lo calcula con
 * una ventana en SQL porque la primera página tiene que saber lo que pasó antes
 * del rango.
 *
 * **Se pide una cuenta.** Un mayor de todas las cuentas y de toda la historia no
 * es un informe, es un volcado; y el sitio para buscar "¿dónde está este
 * importe?" es el libro diario con su filtro por cuenta.
 */
const LedgerTab = ({ storeUuid, from, to }: TabProps) => {
  const [accounts, setAccounts] = React.useState<ChartAccount[]>([]);
  const [accountUuid, setAccountUuid] = React.useState<string>("");
  const [includeDrafts, setIncludeDrafts] = React.useState<boolean>(false);
  const [page, setPage] = React.useState<number>(1);

  const [view, setView] = React.useState<GeneralLedgerView | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    let alive = true;
    void fetchChartOfAccounts({ storeUuid })
      .then((loaded) => {
        if (alive) setAccounts(loaded.filter((account) => !account.isControl));
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      });
    return (): void => {
      alive = false;
    };
  }, [storeUuid]);

  // La cuenta se deriva: la primera con movimientos, o la primera del plan.
  // Fijarla con un efecto en cuanto llega el plan sería escribir estado durante
  // el render, que es lo que React 19 señala.
  const chosen =
    accountUuid ||
    accounts.find((account) => account.entryCount > 0)?.uuid ||
    accounts[0]?.uuid ||
    "";

  const filterKey = [chosen, from, to, page, includeDrafts].join("|");
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    if (!chosen) return () => undefined;
    let alive = true;

    void fetchGeneralLedger({
      storeUuid,
      accountUuid: chosen,
      from,
      to,
      page,
      take: TAKE,
      includeDrafts,
    })
      .then((loaded) => {
        if (!alive) return;
        setView(loaded);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (alive) setLoadedKey(filterKey);
      });

    return (): void => {
      alive = false;
    };
  }, [storeUuid, filterKey, chosen, from, to, page, includeDrafts]);

  const columns: Column<LedgerMovement>[] = [
    {
      key: "fecha",
      header: "Fecha",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap text-texto">
            {formatDate(row.entryDate)}
          </p>
          <p className="cifra truncate text-xs text-tenue">{row.entryNumber}</p>
        </div>
      ),
    },
    {
      key: "concepto",
      header: "Concepto",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-texto" title={row.description ?? undefined}>
            {row.description ?? "—"}
          </p>
          <p className="truncate text-xs text-tenue">
            <span className="cifra">{row.journalCode}</span>
            {row.partyName ? ` · ${row.partyName}` : ""}
            {row.reference ? ` · ${row.reference}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "estado",
      header: "",
      hideBelow: "md",
      render: (row) =>
        row.status === "POSTED" ? null : (
          <StatusChip
            tone={ENTRY_STATUS[row.status].tone}
            label={ENTRY_STATUS[row.status].label}
          />
        ),
    },
    {
      key: "debe",
      header: "Debe",
      align: "right",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-texto">
          {formatColumn(row.debit)}
        </span>
      ),
    },
    {
      key: "haber",
      header: "Haber",
      align: "right",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-texto">
          {formatColumn(row.credit)}
        </span>
      ),
    },
    {
      key: "saldo",
      header: "Saldo",
      align: "right",
      render: (row) => (
        <b
          className={`cifra font-semibold whitespace-nowrap ${
            row.runningBalance < 0 ? "text-error" : "text-texto"
          }`}
        >
          <Money amount={row.runningBalance} />
        </b>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {loadError ? <ErrorNote message={loadError} /> : null}

      <Section
        title="Libro mayor"
        description="Los movimientos de una cuenta, con el saldo corriendo desde el de apertura."
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="space-y-1.5">
            <label
              htmlFor="ledger-account"
              className="block text-sm font-semibold text-texto"
            >
              Cuenta
            </label>
            <select
              id="ledger-account"
              value={chosen}
              onChange={(e) => {
                setAccountUuid(e.target.value);
                setPage(1);
              }}
              className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            >
              {accounts.map((account) => (
                <option key={account.uuid} value={account.uuid}>
                  {account.code} {account.name}
                  {account.entryCount === 0 ? " (sin movimientos)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              aria-pressed={includeDrafts}
              title="Para ver qué pasaría al contabilizarlos"
              onClick={() => {
                setIncludeDrafts((value) => !value);
                setPage(1);
              }}
              className={`h-12 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                includeDrafts
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie-2 text-texto hover:border-violeta"
              }`}
            >
              Contar los borradores
            </button>
          </div>
        </div>

        {view ? (
          <>
            {/* Los cuatro números del mayor: de dónde viene, qué se movió y
                dónde termina. */}
            <div className="grid gap-3 border-b border-borde px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "Saldo de apertura",
                  amount: view.openingBalance,
                  hint: `antes del ${formatDate(from)}`,
                },
                { label: "Debe del rango", amount: view.totalDebit },
                { label: "Haber del rango", amount: view.totalCredit },
                {
                  label: "Saldo de cierre",
                  amount: view.closingBalance,
                  strong: true,
                },
              ].map((item) => (
                <div key={item.label}>
                  <p className="text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                    {item.label}
                  </p>
                  <b
                    className={`cifra block font-bold ${
                      item.strong ? "text-lg" : "text-[15px]"
                    } ${item.amount < 0 ? "text-error" : "text-texto"}`}
                  >
                    <Money amount={item.amount} />
                  </b>
                  {item.hint ? (
                    <span className="text-[11px] text-tenue">{item.hint}</span>
                  ) : null}
                </div>
              ))}
            </div>

            <p className="border-b border-borde px-4 py-2 text-xs text-tenue">
              <b className="cifra font-semibold text-texto">
                {view.accountCode} {view.accountName}
              </b>{" "}
              · {ACCOUNT_TYPE[view.accountType].label} · cuenta{" "}
              {NORMAL_BALANCE[view.normalBalance].toLowerCase()}: el{" "}
              {view.normalBalance === "DEBIT" ? "debe" : "haber"} le suma.
            </p>

            <div
              className={isLoading ? "opacity-60 transition-opacity" : ""}
              aria-busy={isLoading}
            >
              {view.data.length === 0 ? (
                <EmptyState
                  icon={ListTree}
                  title="Sin movimientos en este rango"
                  description="Esta cuenta no se movió entre las fechas elegidas. El saldo de apertura sigue siendo el de cierre."
                />
              ) : (
                <>
                  <Table
                    columns={columns}
                    rows={view.data}
                    rowKey={(row) => `${row.entryUuid}-${row.entryNumber}-${row.debit}-${row.credit}`}
                    caption="Movimientos de la cuenta con el saldo acumulado"
                    minWidth="56rem"
                  />
                  <Pagination
                    page={page}
                    lastPage={view.lastPage}
                    total={view.total}
                    take={TAKE}
                    onChange={setPage}
                  />
                </>
              )}
            </div>
          </>
        ) : (
          <EmptyState
            icon={ListTree}
            title="Elegí una cuenta"
            description="El mayor se lee de una cuenta a la vez."
          />
        )}
      </Section>
    </div>
  );
};

export default LedgerTab;
