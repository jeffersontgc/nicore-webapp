"use client";

import React from "react";
import Link from "next/link";
import {
  fetchDebtors,
  registerCreditPayment,
  type CreditAgingBucket,
  type CreditDebtorRow,
} from "@nicore/data";
import { HandCoins, Search, Wallet } from "lucide-react";

import PaymentDialog from "@/components/customers/payment-dialog";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import { AGING_TONE, formatDate, timeAgo } from "@/lib/customer-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 20;

/** Los tramos que ofrece el filtro, en días. */
const AGE_FILTERS: Array<{ days: number | null; label: string }> = [
  { days: null, label: "Todos" },
  { days: 8, label: "Más de 7 días" },
  { days: 31, label: "Más de 30" },
  { days: 91, label: "Más de 90" },
];

const TONE_CLASS: Record<string, string> = {
  exito: "bg-exito",
  neutro: "bg-tenue",
  aviso: "bg-aviso",
  error: "bg-error",
  info: "bg-violeta",
};

/**
 * La cobranza.
 *
 * Es el directorio de clientes visto con otra pregunta encima: no "quiénes son
 * mis clientes" sino **"a quién le cobro hoy"**. Por eso solo salen los que
 * deben, el orden lo manda lo vencido y la acción de cada fila es recibir el
 * abono, no abrir la ficha.
 *
 * **El reparto por antigüedad va arriba** porque es lo que dice si la cartera
 * está sana o se está pudriendo. Se mide sobre la fecha del fiado y no sobre la
 * de vencimiento: en el fiado de barrio la fecha de pago es opcional, y midiendo
 * solo por vencimiento la mayor parte de la cartera se quedaría sin edad.
 *
 * Cada tramo es además un filtro: mirar "más de 90 días" y no poder pulsar para
 * ver quiénes son deja el dato a medio camino.
 */
const CollectionsView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [overdueOnly, setOverdueOnly] = React.useState<boolean>(false);
  const [minimumAge, setMinimumAge] = React.useState<number | null>(null);
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  const [rows, setRows] = React.useState<CreditDebtorRow[]>([]);
  const [aging, setAging] = React.useState<CreditAgingBucket[]>([]);
  const [totals, setTotals] = React.useState<{
    total: number;
    lastPage: number | null;
    owed: number;
    overdue: number;
    collected: number;
  }>({ total: 0, lastPage: 1, owed: 0, overdue: 0, collected: 0 });

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [active, setActive] = React.useState<CreditDebtorRow | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const filterKey = `${debouncedSearch}|${overdueOnly}|${minimumAge}|${branchUuid}|${page}`;
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;
  // `isLoading` también es cierto en la primera carga, cuando todavía no se puede
  // decir "no hay nada". Este distingue las dos cosas, y hace falta: con solo
  // `!isLoading`, al cambiar un filtro desde una lista vacía la vista soltaba el
  // aviso de vacío y pintaba una tabla sin filas —más baja— hasta que llegaban
  // los datos. La página encogía y volvía a crecer en dos fotogramas, y como el
  // navegador recorta el scroll cuando la página se acorta por debajo de donde
  // estabas, se veía un tirón hacia abajo y otro hacia arriba.
  const hasLoadedOnce = loadedKey !== null;

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let alive = true;

    fetchDebtors({
      storeUuid: store.uuid,
      search: debouncedSearch || undefined,
      overdueOnly: overdueOnly || undefined,
      branchUuid: branchUuid || undefined,
      minimumAgeDays: minimumAge ?? undefined,
      page,
      take: TAKE,
    })
      .then((view) => {
        if (!alive) return;
        setRows(view.data);
        setAging(view.aging);
        setTotals({
          total: view.total,
          lastPage: view.lastPage,
          owed: view.totalOwed,
          overdue: view.totalOverdue,
          collected: view.collectedLast30Days,
        });
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (!alive) return;
        setLoadedKey(filterKey);
        setIsResolved(true);
      });

    return (): void => {
      alive = false;
    };
  }, [
    store,
    debouncedSearch,
    overdueOnly,
    minimumAge,
    branchUuid,
    page,
    filterKey,
    reloadToken,
  ]);

  const notify = (message: string | null): void => {
    setToast(message);
    window.setTimeout(() => setToast(null), 5000);
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando la cobranza…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const storeUuid = store.uuid;
  const agingTotal = aging.reduce((sum, bucket) => sum + bucket.amount, 0);

  const columns: Column<CreditDebtorRow>[] = [
    {
      key: "cliente",
      header: "Cliente",
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/customers/${row.uuid}`}
            className="truncate font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.name}
          </Link>
          <p className="truncate text-xs text-tenue">
            {row.identityDocument ? (
              <span className="cifra">{row.identityDocument}</span>
            ) : (
              `${row.openChargeCount} ${row.openChargeCount === 1 ? "fiado" : "fiados"}`
            )}
            {row.branchNames ? ` · ${row.branchNames}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "telefono",
      header: "Llamar",
      hideBelow: "md",
      render: (row) =>
        row.phone ? (
          <a
            href={`tel:${row.phone.replace(/\s/g, "")}`}
            className="cifra whitespace-nowrap text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.phone}
          </a>
        ) : (
          <span className="text-xs text-tenue">sin teléfono</span>
        ),
    },
    {
      key: "antiguedad",
      header: "Desde cuándo",
      render: (row) => (
        <div className="min-w-0">
          <p className="whitespace-nowrap text-texto">
            {row.oldestDebtDays === null
              ? "—"
              : row.oldestDebtDays === 0
                ? "hoy"
                : `${row.oldestDebtDays} ${row.oldestDebtDays === 1 ? "día" : "días"}`}
          </p>
          <p className="truncate text-xs text-tenue">
            {row.nextDueDate
              ? `paga el ${formatDate(row.nextDueDate)}`
              : "sin fecha de pago"}
          </p>
        </div>
      ),
    },
    {
      key: "abono",
      header: "Último abono",
      hideBelow: "lg",
      render: (row) => (
        <span className="whitespace-nowrap text-tenue">
          {timeAgo(row.lastPaymentDate)}
        </span>
      ),
    },
    {
      key: "vencido",
      header: "Vencido",
      align: "right",
      render: (row) =>
        row.overdue > 0 ? (
          <b className="cifra font-semibold whitespace-nowrap text-error">
            <Money amount={row.overdue} />
          </b>
        ) : (
          <StatusChip tone="neutro" label="sin vencer" />
        ),
    },
    {
      key: "debe",
      header: "Debe",
      align: "right",
      render: (row) => (
        <div className="flex flex-col items-end">
          <b className="cifra font-semibold whitespace-nowrap text-texto">
            <Money amount={row.balance} />
          </b>
          {row.available < 0 ? (
            <span className="text-[11px] font-semibold text-error">
              pasado del límite
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "cobrar",
      header: "",
      align: "right",
      render: (row) => (
        <Button
          size="md"
          onClick={() => {
            setActive(row);
            setPanelError(null);
          }}
        >
          <Wallet size={16} aria-hidden="true" />
          Abono
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Fiado
          </h1>
          <p className="text-sm text-tenue">
            A quién hay que cobrarle, desde cuándo debe y cuánto está vencido.
          </p>
        </div>

        <Button size="md" variant="secondary" href="/customers">
          Ver todos los clientes
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Me deben"
          value={<Money amount={totals.owed} compact />}
          hint={`${totals.total} ${totals.total === 1 ? "deudor" : "deudores"}`}
        />
        <StatCard
          label="Vencido"
          value={<Money amount={totals.overdue} compact />}
          tone={totals.overdue > 0 ? "danger" : "success"}
          hint={totals.overdue > 0 ? "Empezá por acá" : "Nada vencido"}
        />
        <StatCard
          label="Cobrado en 30 días"
          value={<Money amount={totals.collected} compact />}
          tone={totals.collected > 0 ? "success" : "neutral"}
          hint="Abonos recibidos"
        />
        <StatCard
          label="Deuda de más de 90 días"
          value={
            <Money
              amount={
                aging.find((b) => b.label === "Más de 90 días")?.amount ?? 0
              }
              compact
            />
          }
          tone={
            (aging.find((b) => b.label === "Más de 90 días")?.amount ?? 0) > 0
              ? "danger"
              : "success"
          }
          hint="Lo que más cuesta recuperar"
        />
      </div>

      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-tarjeta border border-exito/30 bg-exito/10 px-4 py-3 text-sm font-medium text-exito"
        >
          {toast}
        </p>
      ) : null}

      {loadError ? <ErrorNote message={loadError} /> : null}

      {/* ─── Antigüedad de la cartera ─────────────────────────────────── */}

      {agingTotal > 0 ? (
        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borde px-4 py-3">
            <h3 className="text-[15px] font-semibold tracking-tight text-texto">
              Desde cuándo se debe
            </h3>
            <p className="text-xs text-tenue">
              Sobre la fecha del fiado, no la de vencimiento
            </p>
          </div>

          <div className="space-y-3 p-4">
            {/* Una sola barra repartida: lo que importa es la proporción de
                cartera vieja, no cinco cifras sueltas. */}
            <div className="flex h-3 overflow-hidden rounded-full bg-superficie-2">
              {aging
                .filter((bucket) => bucket.amount > 0)
                .map((bucket) => (
                  <div
                    key={bucket.label}
                    title={`${bucket.label}: C$ ${bucket.amount.toFixed(2)}`}
                    style={{
                      width: `${(bucket.amount / agingTotal) * 100}%`,
                    }}
                    className={TONE_CLASS[AGING_TONE[bucket.label] ?? "neutro"]}
                  />
                ))}
            </div>

            <ul className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {aging.map((bucket) => {
                const isActive =
                  minimumAge !== null &&
                  bucket.label ===
                    AGE_FILTERS.find((f) => f.days === minimumAge)?.label;
                return (
                  <li key={bucket.label}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      disabled={bucket.amount === 0}
                      onClick={() => {
                        // Cada tramo filtra la lista de abajo. Enseñar "más de
                        // 90 días" sin poder ver quiénes son deja el dato a
                        // medio camino.
                        const map: Record<string, number | null> = {
                          "Hasta 7 días": null,
                          "8 a 30 días": 8,
                          "31 a 60 días": 31,
                          "61 a 90 días": 61,
                          "Más de 90 días": 91,
                        };
                        setMinimumAge(map[bucket.label] ?? null);
                        setPage(1);
                      }}
                      className="w-full rounded-campo border border-borde bg-superficie-2 p-2.5 text-left transition-colors hover:border-violeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:opacity-45 disabled:hover:border-borde"
                    >
                      <span className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`size-2 rounded-full ${TONE_CLASS[AGING_TONE[bucket.label] ?? "neutro"]}`}
                        />
                        <span className="text-[11px] font-semibold text-tenue">
                          {bucket.label}
                        </span>
                      </span>
                      <b className="cifra mt-1 block text-[15px] font-bold text-texto">
                        <Money amount={bucket.amount} compact />
                      </b>
                      <span className="text-[11px] text-tenue">
                        {bucket.customerCount}{" "}
                        {bucket.customerCount === 1 ? "cliente" : "clientes"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </Card>
      ) : null}

      <Section
        title="A quién cobrar"
        description="Primero lo vencido, después lo más viejo. El abono se recibe desde acá."
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_170px]">
          <div className="relative min-w-0">
            <Search
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              autoComplete="off"
              placeholder="Buscar por nombre, cédula o teléfono…"
              aria-label="Buscar deudores"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <button
            type="button"
            aria-pressed={overdueOnly}
            onClick={() => {
              setOverdueOnly((value) => !value);
              setPage(1);
            }}
            className={`h-12 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              overdueOnly
                ? "border-error bg-error/10 text-error"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta"
            }`}
          >
            Solo vencidos
          </button>

          <div
            role="group"
            aria-label="Filtrar por antigüedad"
            className="flex gap-1.5"
          >
            {AGE_FILTERS.map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={minimumAge === item.days}
                onClick={() => {
                  setMinimumAge(item.days);
                  setPage(1);
                }}
                className={`h-12 flex-1 rounded-campo border px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta lg:flex-none ${
                  minimumAge === item.days
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {branches.length > 1 ? (
            <select
              value={branchUuid}
              onChange={(e) => {
                setBranchUuid(e.target.value);
                setPage(1);
              }}
              aria-label="Sucursal donde se fió"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            >
              <option value="">Todas las sucursales</option>
              {branches.map((item) => (
                <option key={item.uuid} value={item.uuid}>
                  {item.name}
                </option>
              ))}
            </select>
          ) : (
            <div />
          )}
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={HandCoins}
              title={
                debouncedSearch || overdueOnly || minimumAge !== null
                  ? "Nada con esos filtros"
                  : "Nadie debe nada"
              }
              description={
                debouncedSearch || overdueOnly || minimumAge !== null
                  ? "Probá con otro nombre o quitá los filtros."
                  : "Cuando se venda a crédito, los deudores aparecen acá ordenados por lo vencido."
              }
            />
          ) : (
            <>
              <Table
                columns={columns}
                rows={rows}
                rowKey={(row) => row.uuid}
                caption="Clientes que deben, con lo vencido y desde cuándo"
                minWidth="62rem"
              />
              <Pagination
                page={page}
                lastPage={totals.lastPage}
                total={totals.total}
                take={TAKE}
                onChange={setPage}
              />
            </>
          )}
        </div>
      </Section>

      {active ? (
        <PaymentDialog
          storeUuid={storeUuid}
          customerName={active.name}
          balance={active.balance}
          overdue={active.overdue}
          branches={branches}
          branchUuid={branchUuid || (branches[0]?.uuid ?? "")}
          onClose={() => setActive(null)}
          onConfirm={(values) => {
            setIsBusy(true);
            setPanelError(null);
            void registerCreditPayment({
              storeUuid,
              customerUuid: active.uuid,
              branchUuid: values.branchUuid,
              amount: values.amount,
              ...(values.paymentMethodUuid && {
                paymentMethodUuid: values.paymentMethodUuid,
              }),
              ...(values.reference && { reference: values.reference }),
              ...(values.notes && { notes: values.notes }),
            })
              .then((result) => {
                setActive(null);
                notify(result.message);
                setReloadToken((token) => token + 1);
              })
              .catch((error: unknown) => setPanelError(errorText(error)))
              .finally(() => setIsBusy(false));
          }}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}
    </div>
  );
};

export default CollectionsView;
