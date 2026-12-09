"use client";

import React from "react";
import {
  fetchPaymentMethods,
  fetchSaleReturns,
  type PaymentMethod,
  type SaleReturnRow,
  type SaleReturnsView,
} from "@nicore/data";
import {
  Banknote,
  ChevronDown,
  HandCoins,
  PackageOpen,
  Search,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";

import ReturnForm from "@/components/returns/return-form";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import { DateRangeField } from "@nicore/ui";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  formatDateTime,
  formatQuantity,
  refundShape,
  RETURN_STATUS,
} from "@/lib/return-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar.";

const TAKE = 25;

/**
 * Devoluciones de venta.
 *
 * ## Por qué tiene su propia pantalla
 *
 * Porque así llega el trabajo: **el cliente entra con el ticket en la mano**. No
 * viene desde una lista de ventas ni desde su ficha; viene con un número
 * impreso, y lo que hace falta es un sitio donde teclearlo. De ahí que el botón
 * principal sea "Devolver mercadería" y no un filtro.
 *
 * ## Las tres cifras del encabezado son tres preguntas distintas
 *
 * "Cuánto devolvimos" no es "cuánta plata salió": una devolución sobre una venta
 * al fiado baja la deuda y no toca la caja. Separarlas es lo que permite cuadrar
 * la gaveta sin abrir cada documento — y es también la diferencia que el asiento
 * contable hace por su lado.
 *
 * ## Devolver no es anular
 *
 * Anular deshace la venta del turno en curso como si no hubiera pasado, y vive en
 * el punto de venta. Devolver es un hecho nuevo sobre una venta que sigue
 * existiendo, con su nota de crédito, y puede ser parcial y repetida. La pantalla
 * lo dice, porque es la confusión de la que salen las dos preguntas de soporte.
 */
const ReturnsView = () => {
  const { today, monthStart } = useStoreToday();
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? null;

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [from, setFrom] = React.useState<string>(() => monthStart());
  const [to, setTo] = React.useState<string>(() => today());
  const [page, setPage] = React.useState<number>(1);

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [cashOnly, setCashOnly] = React.useState<boolean>(false);
  const [againstDebtOnly, setAgainstDebtOnly] = React.useState<boolean>(false);

  const activeAdvanced = (cashOnly ? 1 : 0) + (againstDebtOnly ? 1 : 0);

  const [view, setView] = React.useState<SaleReturnsView | null>(null);
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [isCreating, setIsCreating] = React.useState<boolean>(false);
  const [active, setActive] = React.useState<SaleReturnRow | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  const filterKey = [
    debouncedSearch,
    from,
    to,
    cashOnly,
    againstDebtOnly,
    page,
    reloadToken,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchSaleReturns({
      storeUuid,
      ...(debouncedSearch && { search: debouncedSearch }),
      ...(cashOnly && { cashOnly: true }),
      ...(againstDebtOnly && { againstDebtOnly: true }),
      from,
      to,
      page,
      take: TAKE,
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
        if (!alive) return;
        setLoadedKey(filterKey);
        setIsResolved(true);
      });

    return (): void => {
      alive = false;
    };
  }, [
    storeUuid,
    filterKey,
    debouncedSearch,
    from,
    to,
    cashOnly,
    againstDebtOnly,
    page,
  ]);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;
    void fetchPaymentMethods(storeUuid)
      .then((loaded) => {
        if (alive) setMethods(loaded);
      })
      .catch(() => undefined);
    return (): void => {
      alive = false;
    };
  }, [storeUuid]);

  const toastTimer = React.useRef<number | null>(null);
  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 8000);
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando las devoluciones…</span>
      </div>
    );
  }

  if (!store || !storeUuid) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const columns: Column<SaleReturnRow>[] = [
    {
      key: "documento",
      header: "Nota",
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => setActive(row)}
            className="cifra truncate text-left font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.returnNumber}
          </button>
          <p className="cifra truncate text-xs text-tenue">
            {formatDateTime(row.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "venta",
      header: "De qué venta",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra truncate text-texto">{row.saleNumber}</p>
          <p className="truncate text-xs text-tenue">
            {row.customerName ?? "Cliente de paso"}
          </p>
        </div>
      ),
    },
    {
      key: "que",
      header: "Qué volvió",
      hideBelow: "md",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra text-sm text-texto">
            {formatQuantity(row.quantity)}{" "}
            {row.quantity === 1 ? "artículo" : "artículos"}
          </p>
          <p className="cifra text-xs text-tenue">
            {row.lineCount} {row.lineCount === 1 ? "línea" : "líneas"}
          </p>
        </div>
      ),
    },
    {
      key: "motivo",
      header: "Por qué",
      hideBelow: "lg",
      render: (row) => (
        <span className="block max-w-56 truncate text-xs text-tenue">
          {row.reason}
        </span>
      ),
    },
    {
      key: "destino",
      header: "A dónde fue",
      render: (row) => {
        const shape = refundShape(row);
        return (
          <div className="flex min-w-0 flex-col items-start gap-1">
            <StatusChip tone={shape.tone} label={shape.label} />
            {row.journalEntryNumber ? (
              <span className="cifra truncate text-xs text-tenue">
                {row.journalEntryNumber}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "importe",
      header: "Importe",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.total} />
        </b>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Devoluciones
          </h1>
          <p className="text-sm text-tenue">
            Cuando el cliente vuelve con el ticket. Devolver no es anular: la
            venta sigue existiendo y se emite una nota de crédito.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          {/*
            `DateRangeField` y no dos `input type="date"`: el nativo se pinta con
            el calendario del sistema —distinto en cada navegador— y sobre todo
            **no sabe que las dos fechas son un rango**, así que deja elegir un
            "hasta" anterior al "desde" sin decir nada. Este además trae los
            atajos de hoy, ayer y este mes, que es lo que se pide de verdad.
          */}
          <DateRangeField
            label="Cuándo"
            from={from}
            to={to}
            onChange={(range) => {
              setFrom(range.from);
              setTo(range.to);
              setPage(1);
            }}
          />
          <Button onClick={() => setIsCreating(true)}>
            <Undo2 size={16} aria-hidden="true" />
            Devolver mercadería
          </Button>
        </div>
      </header>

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

      {/* ─── Las tres preguntas distintas ──────────────────────────────────── */}

      <div
        className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-4 ${
          isLoading ? "opacity-60 transition-opacity" : ""
        }`}
        aria-busy={isLoading}
      >
        <StatCard
          label="Devuelto en el rango"
          value={<Money amount={view?.filteredTotal ?? 0} compact />}
          hint={`${view?.total ?? 0} ${(view?.total ?? 0) === 1 ? "nota" : "notas"} de crédito`}
          icon={Undo2}
        />
        <StatCard
          label="Salió de la caja"
          value={<Money amount={view?.filteredCash ?? 0} compact />}
          tone={(view?.filteredCash ?? 0) > 0 ? "warning" : "neutral"}
          hint="Efectivo entregado al cliente"
          icon={Banknote}
        />
        <StatCard
          label="Bajó deuda"
          value={<Money amount={view?.filteredAgainstDebt ?? 0} compact />}
          tone="success"
          hint="No tocó la gaveta"
          icon={HandCoins}
        />
        <StatCard
          label="Volvió al inventario"
          value={formatQuantity(view?.filteredQuantity ?? 0)}
          hint="Artículos que se pueden vender otra vez"
          icon={PackageOpen}
        />
      </div>

      {/* ─── El historial ──────────────────────────────────────────────────── */}

      <Section
        title="Notas de crédito"
        description="Cada devolución con su motivo, a dónde fue la plata y su asiento."
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto]">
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
              placeholder="Buscar por nota, venta o cliente…"
              aria-label="Buscar devoluciones"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((value) => !value)}
            className={`flex h-12 items-center justify-center gap-2 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              activeAdvanced > 0
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta"
            }`}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Más filtros
            {activeAdvanced > 0 ? (
              <span className="cifra rounded-full bg-violeta px-1.5 text-xs font-bold text-sobre-violeta">
                {activeAdvanced}
              </span>
            ) : (
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={showAdvanced ? "rotate-180" : ""}
              />
            )}
          </button>
        </div>

        {showAdvanced ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-borde bg-superficie-2 p-3">
            {[
              {
                on: cashOnly,
                set: setCashOnly,
                label: "Solo las que sacaron efectivo",
                title: "Las que hay que descontar del arqueo",
              },
              {
                on: againstDebtOnly,
                set: setAgainstDebtOnly,
                label: "Solo las que bajaron deuda",
                title: "No tocaron la gaveta",
              },
            ].map((toggle) => (
              <button
                key={toggle.label}
                type="button"
                aria-pressed={toggle.on}
                title={toggle.title}
                onClick={() => {
                  toggle.set((value) => !value);
                  setPage(1);
                }}
                className={`h-10 rounded-campo border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  toggle.on
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie text-texto hover:border-violeta"
                }`}
              >
                {toggle.label}
              </button>
            ))}

            {activeAdvanced > 0 ? (
              <Button
                size="md"
                variant="ghost"
                onClick={() => {
                  setCashOnly(false);
                  setAgainstDebtOnly(false);
                  setPage(1);
                }}
              >
                Quitar los filtros
              </Button>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {view && view.data.length === 0 ? (
            <EmptyState
              icon={Undo2}
              title={
                debouncedSearch || activeAdvanced > 0
                  ? "Nada con esos filtros"
                  : "No hubo devoluciones en este rango"
              }
              description={
                debouncedSearch || activeAdvanced > 0
                  ? "Probá con otro rango o quitá los filtros."
                  : "Cuando un cliente vuelva con el ticket, la devolución queda acá con su nota de crédito."
              }
            />
          ) : view ? (
            <>
              <Table
                columns={columns}
                rows={view.data}
                rowKey={(row) => row.uuid}
                caption="Devoluciones con su venta, lo que volvió, el motivo y a dónde fue la plata"
                minWidth="62rem"
              />
              <Pagination
                page={page}
                lastPage={view.lastPage}
                total={view.total}
                take={TAKE}
                onChange={setPage}
              />
            </>
          ) : null}
        </div>
      </Section>

      {/* ─── Diálogos ─────────────────────────────────────────────────────── */}

      {isCreating ? (
        <ReturnForm
          storeUuid={storeUuid}
          methods={methods}
          onClose={() => setIsCreating(false)}
          onDone={(message) => {
            setIsCreating(false);
            notify(message);
            setReloadToken((token) => token + 1);
          }}
        />
      ) : null}

      {active ? (
        <Modal
          title={`Nota de crédito ${active.returnNumber}`}
          subtitle={formatDateTime(active.createdAt)}
          badge={
            <StatusChip
              tone={RETURN_STATUS[active.status]?.tone ?? "neutro"}
              label={RETURN_STATUS[active.status]?.label ?? active.status}
            />
          }
          size="md"
          onClose={() => setActive(null)}
          footer={<Button onClick={() => setActive(null)}>Listo</Button>}
        >
          <div className="space-y-3">
            <dl className="divide-y divide-borde rounded-campo border border-borde">
              {[
                { label: "De la venta", value: active.saleNumber },
                {
                  label: "Cliente",
                  value: active.customerName ?? "De paso",
                },
                { label: "La recibió", value: active.createdByName ?? "—" },
                {
                  label: "Artículos",
                  value: `${formatQuantity(active.quantity)} en ${active.lineCount} ${
                    active.lineCount === 1 ? "línea" : "líneas"
                  }`,
                },
                {
                  label: "Base",
                  value: <Money amount={active.subtotal} />,
                },
                {
                  label: "Impuesto recuperado",
                  value: <Money amount={active.taxTotal} />,
                },
                {
                  label: "Total",
                  value: (
                    <b className="cifra font-bold text-texto">
                      <Money amount={active.total} />
                    </b>
                  ),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2.5"
                >
                  <dt className="text-xs font-semibold tracking-[0.04em] text-tenue uppercase">
                    {item.label}
                  </dt>
                  <dd className="text-sm text-texto">{item.value}</dd>
                </div>
              ))}
            </dl>

            {/* A dónde fue la plata, desglosado: es la mitad del documento. */}
            <div className="space-y-1 rounded-campo bg-superficie-2 px-3 py-2.5 text-sm">
              {active.againstDebt > 0.005 ? (
                <p className="flex justify-between gap-2">
                  <span className="text-tenue">Bajó la deuda del cliente</span>
                  <b className="cifra font-semibold text-exito">
                    <Money amount={active.againstDebt} />
                  </b>
                </p>
              ) : null}
              {active.refundedInCash > 0 ? (
                <p className="flex justify-between gap-2">
                  <span className="text-tenue">Salió de la caja</span>
                  <b className="cifra font-semibold text-aviso">
                    <Money amount={active.refundedInCash} />
                  </b>
                </p>
              ) : null}
              {active.refundedByOther > 0 ? (
                <p className="flex justify-between gap-2">
                  <span className="text-tenue">Se devolvió por banco</span>
                  <b className="cifra font-semibold text-texto">
                    <Money amount={active.refundedByOther} />
                  </b>
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-[0.04em] text-tenue uppercase">
                Por qué volvió
              </p>
              <p className="text-sm text-texto">{active.reason}</p>
            </div>

            <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
              {active.journalEntryNumber
                ? `Contabilizada en el asiento ${active.journalEntryNumber}: la venta se revierte, el impuesto se recupera y la mercadería vuelve al inventario.`
                : "Sin asiento: esta tienda no lleva libros, o el barrido contable todavía no la alcanzó."}
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default ReturnsView;
