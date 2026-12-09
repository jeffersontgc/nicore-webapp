"use client";

import React from "react";
import Link from "next/link";
import {
  createSupplier,
  fetchSupplierDirectory,
  type SupplierDirectoryRow,
  type SupplierStatus,
  type SupplierType,
} from "@nicore/data";
import { Plus, Search, Users } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import SupplierForm from "@/components/suppliers/supplier-form";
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
  debtState,
  SUPPLIER_STATUS,
  SUPPLIER_TYPE,
  timeAgo,
} from "@/lib/supplier-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 20;

type Filter = "all" | "debt" | "overdue";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "debt", label: "Se les debe" },
  { id: "overdue", label: "Vencidos" },
];

/**
 * El directorio de proveedores.
 *
 * **Abre ordenado por lo vencido**, no por nombre. Un listado alfabético es un
 * fichero; lo que la tienda necesita al abrir esta pantalla es saber a quién
 * hay que pagarle antes de que llame, y eso pone arriba al que lleva más días
 * de atraso.
 *
 * Cada fila lleva **el saldo y a quién llamar**, que son las dos cosas que se
 * buscan de un proveedor. El resto —qué surte, su estado de cuenta, su
 * historial— está una pulsación más adentro, en la ficha.
 */
const SuppliersView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const isOwner = context?.isOwner ?? false;

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [status, setStatus] = React.useState<SupplierStatus | "">("");
  const [type, setType] = React.useState<SupplierType | "">("");
  const [page, setPage] = React.useState<number>(1);

  const [rows, setRows] = React.useState<SupplierDirectoryRow[]>([]);
  const [totals, setTotals] = React.useState<{
    total: number;
    lastPage: number | null;
    owed: number;
    overdue: number;
    active: number;
    withDebt: number;
  }>({ total: 0, lastPage: 1, owed: 0, overdue: 0, active: 0, withDebt: 0 });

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

    fetchSupplierDirectory({
      storeUuid: store.uuid,
      search: debouncedSearch || undefined,
      status: status || undefined,
      type: type || undefined,
      withDebtOnly: filter === "debt" || undefined,
      overdueOnly: filter === "overdue" || undefined,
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
        <span className="sr-only">Cargando proveedores…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const storeUuid = store.uuid;

  const columns: Column<SupplierDirectoryRow>[] = [
    {
      key: "proveedor",
      header: "Proveedor",
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/suppliers/${row.uuid}`}
            className="truncate font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.name}
          </Link>
          <p className="truncate text-xs text-tenue">
            {row.supplierCode ? (
              <span className="cifra">{row.supplierCode}</span>
            ) : (
              SUPPLIER_TYPE[row.type]
            )}
            {row.productCount > 0
              ? ` · surte ${row.productCount} ${row.productCount === 1 ? "producto" : "productos"}`
              : ""}
          </p>
        </div>
      ),
    },
    {
      key: "contacto",
      header: "A quién llamar",
      hideBelow: "md",
      render: (row) => {
        const phone = row.primaryContactPhone ?? row.phone;
        return (
          <div className="min-w-0">
            {phone ? (
              // Enlace `tel:` y no texto plano: en el teléfono, que es donde se
              // usa, marcar es la acción siguiente al hecho de mirarlo.
              <a
                href={`tel:${phone.replace(/\s/g, "")}`}
                className="cifra whitespace-nowrap text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                {phone}
              </a>
            ) : (
              <span className="text-tenue">—</span>
            )}
            {row.primaryContact ? (
              <p className="truncate text-xs text-tenue">
                {row.primaryContact}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "plazo",
      header: "Plazo",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {row.paymentTermsDays > 0 ? `${row.paymentTermsDays} d` : "contado"}
        </span>
      ),
    },
    {
      key: "compra",
      header: "Última compra",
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
        const state = debtState(row.balance, row.overdue, row.worstDaysOverdue);
        return row.status === "ACTIVE" ? (
          <StatusChip tone={state.tone} label={state.label} />
        ) : (
          <StatusChip
            tone={SUPPLIER_STATUS[row.status].tone}
            label={SUPPLIER_STATUS[row.status].label}
          />
        );
      },
    },
    {
      key: "saldo",
      header: "Se le debe",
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
            ) : (
              <span className="text-[11px] text-tenue">
                {row.openInvoiceCount}{" "}
                {row.openInvoiceCount === 1 ? "factura" : "facturas"}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-tenue">nada</span>
        ),
    },
    {
      key: "ver",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="md" variant="ghost" href={`/suppliers/${row.uuid}`}>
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
            Proveedores
          </h1>
          <p className="text-sm text-tenue">
            Con quién se compra, cuánto se le debe y a quién hay que llamar.
          </p>
        </div>

        <Button
          size="md"
          onClick={() => {
            setFormError(null);
            setIsFormOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Nuevo proveedor
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Se le debe a proveedores"
          value={<Money amount={totals.owed} compact />}
          hint={`${totals.withDebt} ${totals.withDebt === 1 ? "proveedor" : "proveedores"} con saldo`}
        />
        <StatCard
          label="Vencido"
          value={<Money amount={totals.overdue} compact />}
          tone={totals.overdue > 0 ? "danger" : "neutral"}
          hint={totals.overdue > 0 ? "Pagalo primero" : "Todo al día"}
        />
        <StatCard
          label="Proveedores activos"
          value={totals.active}
          hint={`${totals.total} en total con estos filtros`}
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
        description="Ordenado por lo vencido: arriba está a quien hay que pagarle antes de que llame."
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
              placeholder="Buscar por nombre, código, RUC o teléfono…"
              aria-label="Buscar proveedores"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar por deuda"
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
              setStatus(e.target.value as SupplierStatus | "");
              setPage(1);
            }}
            aria-label="Estado del proveedor"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Cualquier estado</option>
            {(Object.keys(SUPPLIER_STATUS) as SupplierStatus[]).map((item) => (
              <option key={item} value={item}>
                {SUPPLIER_STATUS[item].label}
              </option>
            ))}
          </select>

          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as SupplierType | "");
              setPage(1);
            }}
            aria-label="Tipo de proveedor"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Negocios y personas</option>
            <option value="BUSINESS">Solo negocios</option>
            <option value="PERSON">Solo personas</option>
          </select>
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={Users}
              title={
                debouncedSearch || filter !== "all" || status || type
                  ? "Nada con esos filtros"
                  : "Todavía no hay proveedores"
              }
              description={
                debouncedSearch || filter !== "all" || status || type
                  ? "Probá con otro nombre o quitá los filtros."
                  : "Registrá con quién se compra para llevar sus precios, sus plazos y lo que se le debe."
              }
            />
          ) : (
            <>
              <Table
                columns={columns}
                rows={rows}
                rowKey={(row) => row.uuid}
                caption="Proveedores con lo que se les debe y a quién llamar"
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
        <SupplierForm
          storeUuid={storeUuid}
          supplier={null}
          isOwner={isOwner}
          onClose={() => setIsFormOpen(false)}
          onSave={(values) => {
            setIsBusy(true);
            setFormError(null);
            void createSupplier({
              storeUuid,
              type: values.type,
              ...(values.businessName && { businessName: values.businessName }),
              ...(values.firstname && { firstname: values.firstname }),
              ...(values.lastname && { lastname: values.lastname }),
              ...(values.supplierCode && { supplierCode: values.supplierCode }),
              ...(values.taxId && { taxId: values.taxId }),
              ...(values.fiscalRegime && { fiscalRegime: values.fiscalRegime }),
              ...(values.irWithholdingCode && {
                irWithholdingCode: values.irWithholdingCode,
              }),
              ...(values.isIrWithholdingExempt && { isIrWithholdingExempt: true }),
              ...(values.email && { email: values.email }),
              ...(values.phone && { phone: values.phone }),
              paymentTermsDays: values.paymentTermsDays,
              creditLimit: values.creditLimit,
              ...(values.notes && { notes: values.notes }),
            })
              .then((result) => {
                setIsFormOpen(false);
                notify(result.message);
                // Vuelve a la primera página: el nuevo proveedor no tiene deuda
                // y el orden lo manda al final, así que sin esto quien acaba de
                // registrarlo no lo ve por ninguna parte.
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

export default SuppliersView;
