"use client";

import React from "react";
import Link from "next/link";
import {
  createCustomer,
  fetchCustomerDirectory,
  type CustomerRow,
  type CustomerStatus,
  type CustomerType,
} from "@nicore/data";
import { Plus, Search, UsersRound } from "lucide-react";

import CustomerForm from "@/components/customers/customer-form";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import {
  CUSTOMER_STATUS,
  CUSTOMER_TYPE,
  debtState,
  timeAgo,
} from "@/lib/customer-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 20;

type Filter = "all" | "credit" | "debt";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "credit", label: "Con fiado" },
  { id: "debt", label: "Deben" },
];

/**
 * El directorio de clientes.
 *
 * **Los que deben van arriba**, y entre ellos primero el que lleva más tiempo
 * debiendo. Una lista alfabética es un fichero; lo que la tienda mira al abrir
 * esta pantalla es a quién hay que cobrarle.
 *
 * Cada fila lleva **el saldo y el disponible**, que son las dos cifras que se
 * consultan antes de fiar. El historial de compras y el estado de cuenta están
 * una pulsación más adentro, en la ficha.
 *
 * Para salir a cobrar está `/store-credit`, que es la misma información con otra
 * pregunta encima: ahí solo salen los que deben, ordenados por lo vencido.
 */
const CustomersView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const isOwner = context?.isOwner ?? false;

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [status, setStatus] = React.useState<CustomerStatus | "">("");
  const [type, setType] = React.useState<CustomerType | "">("");
  const [page, setPage] = React.useState<number>(1);

  const [rows, setRows] = React.useState<CustomerRow[]>([]);
  const [totals, setTotals] = React.useState<{
    total: number;
    lastPage: number | null;
    owed: number;
    overdue: number;
    active: number;
    withCredit: number;
    withDebt: number;
  }>({
    total: 0,
    lastPage: 1,
    owed: 0,
    overdue: 0,
    active: 0,
    withCredit: 0,
    withDebt: 0,
  });

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = React.useState<boolean>(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const filterKey = `${debouncedSearch}|${filter}|${status}|${type}|${page}`;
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
    let active = true;

    fetchCustomerDirectory({
      storeUuid: store.uuid,
      search: debouncedSearch || undefined,
      status: status || undefined,
      type: type || undefined,
      creditOnly: filter === "credit" || undefined,
      withDebtOnly: filter === "debt" || undefined,
      page,
      take: TAKE,
    })
      .then((directory) => {
        if (!active) return;
        setRows(directory.data);
        setTotals({
          total: directory.total,
          lastPage: directory.lastPage,
          owed: directory.totalOwed,
          overdue: directory.totalOverdue,
          active: directory.activeCount,
          withCredit: directory.withCreditCount,
          withDebt: directory.withDebtCount,
        });
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorText(error));
      })
      .finally(() => {
        if (!active) return;
        setLoadedKey(filterKey);
        setIsResolved(true);
      });

    return (): void => {
      active = false;
    };
  }, [
    store,
    debouncedSearch,
    filter,
    status,
    type,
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
        <span className="sr-only">Cargando clientes…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const storeUuid = store.uuid;

  const columns: Column<CustomerRow>[] = [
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
              CUSTOMER_TYPE[row.type]
            )}
            {row.priceListName ? ` · ${row.priceListName}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "telefono",
      header: "Teléfono",
      hideBelow: "md",
      render: (row) =>
        row.phone ? (
          // Enlace `tel:` y no texto plano: en el teléfono, que es donde se
          // cobra, marcar es la acción siguiente al hecho de mirarlo.
          <a
            href={`tel:${row.phone.replace(/\s/g, "")}`}
            className="cifra whitespace-nowrap text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.phone}
          </a>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "compras",
      header: "Compras",
      hideBelow: "lg",
      render: (row) => (
        <div className="min-w-0">
          <p className="whitespace-nowrap text-tenue">
            {timeAgo(row.lastPurchaseDate)}
          </p>
          {row.purchasedLastYear > 0 ? (
            <p className="cifra text-xs text-tenue">
              <Money amount={row.purchasedLastYear} compact /> en 12 meses
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "estado",
      header: "Cómo va",
      render: (row) => {
        const state = debtState(row.balance, row.overdue, row.oldestDebtDays);
        return row.status === "ACTIVE" ? (
          <StatusChip tone={state.tone} label={state.label} />
        ) : (
          <StatusChip
            tone={CUSTOMER_STATUS[row.status].tone}
            label={CUSTOMER_STATUS[row.status].label}
          />
        );
      },
    },
    {
      key: "deuda",
      header: "Debe",
      align: "right",
      render: (row) =>
        row.balance > 0 ? (
          <div className="flex flex-col items-end">
            <b className="cifra font-semibold whitespace-nowrap text-texto">
              <Money amount={row.balance} />
            </b>
            {row.overdue > 0 ? (
              <span className="cifra text-[11px] font-semibold text-error">
                <Money amount={row.overdue} /> vencido
              </span>
            ) : row.oldestDebtDays !== null ? (
              <span className="text-[11px] text-tenue">
                hace {row.oldestDebtDays}{" "}
                {row.oldestDebtDays === 1 ? "día" : "días"}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-tenue">nada</span>
        ),
    },
    {
      key: "disponible",
      header: "Le queda",
      align: "right",
      hideBelow: "md",
      render: (row) =>
        row.creditEnabled ? (
          <b
            className={`cifra font-semibold whitespace-nowrap ${
              row.available < 0 ? "text-error" : "text-texto"
            }`}
          >
            <Money amount={row.available} />
          </b>
        ) : (
          <span className="text-xs text-tenue">no se le fía</span>
        ),
    },
    {
      key: "ver",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="md" variant="ghost" href={`/customers/${row.uuid}`}>
          Ver ficha
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Clientes
          </h1>
          <p className="text-sm text-tenue">
            Quiénes son, cuánto deben y cuánto crédito les queda.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="md" variant="secondary" href="/store-credit">
            Salir a cobrar
          </Button>
          <Button
            size="md"
            onClick={() => {
              setFormError(null);
              setIsFormOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Nuevo cliente
          </Button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Me deben"
          value={<Money amount={totals.owed} compact />}
          hint={`${totals.withDebt} ${totals.withDebt === 1 ? "cliente" : "clientes"} con saldo`}
        />
        <StatCard
          label="Vencido"
          value={<Money amount={totals.overdue} compact />}
          tone={totals.overdue > 0 ? "danger" : "success"}
          hint={totals.overdue > 0 ? "Cobralo primero" : "Todo al día"}
        />
        <StatCard
          label="Clientes activos"
          value={totals.active}
          hint={`${totals.total} en total con estos filtros`}
        />
        <StatCard
          label="Con fiado abierto"
          value={totals.withCredit}
          hint="A estos se les puede fiar"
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

      <Section
        title="Directorio"
        description="Los que deben van arriba, y entre ellos primero el que lleva más tiempo debiendo."
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto_170px_150px]">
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
              aria-label="Buscar clientes"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar por fiado"
            className="flex gap-1.5"
          >
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => {
                  setFilter(item.id);
                  setPage(1);
                }}
                className={`h-12 flex-1 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta lg:flex-none ${
                  filter === item.id
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as CustomerStatus | "");
              setPage(1);
            }}
            aria-label="Estado del cliente"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Cualquier estado</option>
            {(Object.keys(CUSTOMER_STATUS) as CustomerStatus[]).map((item) => (
              <option key={item} value={item}>
                {CUSTOMER_STATUS[item].label}
              </option>
            ))}
          </select>

          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as CustomerType | "");
              setPage(1);
            }}
            aria-label="Tipo de cliente"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Personas y negocios</option>
            <option value="PERSON">Solo personas</option>
            <option value="BUSINESS">Solo negocios</option>
          </select>
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={UsersRound}
              title={
                debouncedSearch || filter !== "all" || status || type
                  ? "Nada con esos filtros"
                  : "Todavía no hay clientes"
              }
              description={
                debouncedSearch || filter !== "all" || status || type
                  ? "Probá con otro nombre o quitá los filtros."
                  : "Registrá a quien le fiás para llevarle la cuenta sin cuaderno."
              }
            />
          ) : (
            <>
              <Table
                columns={columns}
                rows={rows}
                rowKey={(row) => row.uuid}
                caption="Clientes con lo que deben y el crédito que les queda"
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

      {isFormOpen ? (
        <CustomerForm
          customer={null}
          isOwner={isOwner}
          // Sin ficha cargada no se sabe la política de la tienda, así que se
          // ofrece el fiado y el servidor decide: es preferible a esconder el
          // interruptor en una tienda que sí fía.
          storeAllowsCredit
          defaultCreditLimit={0}
          onClose={() => setIsFormOpen(false)}
          onSave={(values) => {
            setIsBusy(true);
            setFormError(null);
            void createCustomer({
              storeUuid,
              type: values.type,
              ...(values.firstname && { firstname: values.firstname }),
              ...(values.lastname && { lastname: values.lastname }),
              ...(values.businessName && { businessName: values.businessName }),
              ...(values.identityDocument && {
                identityDocument: values.identityDocument,
              }),
              ...(values.taxId && { taxId: values.taxId }),
              ...(values.email && { email: values.email }),
              ...(values.phone && { phone: values.phone }),
              ...(values.notes && { notes: values.notes }),
              creditEnabled: values.creditEnabled,
              ...(values.creditEnabled && { creditLimit: values.creditLimit }),
            })
              .then((result) => {
                setIsFormOpen(false);
                notify(result.message);
                // Vuelve a la primera página sin filtros: el cliente nuevo no
                // debe nada y el orden lo manda al final, así que sin esto
                // quien acaba de registrarlo no lo ve por ninguna parte.
                setPage(1);
                setSearch("");
                setFilter("all");
                setReloadToken((token) => token + 1);
              })
              .catch((error: unknown) => setFormError(errorText(error)))
              .finally(() => setIsBusy(false));
          }}
          isBusy={isBusy}
          error={formError}
        />
      ) : null}
    </div>
  );
};

export default CustomersView;
