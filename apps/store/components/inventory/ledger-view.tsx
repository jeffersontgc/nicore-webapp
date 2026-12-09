"use client";

import React from "react";
import {
  fetchLedger,
  type LedgerRow,
  type MovementType,
} from "@nicore/data";
import { DateRangeField } from "@nicore/ui";
import { BookOpen } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import EmptyState from "@/components/ui/empty-state";
import SearchField from "@/components/ui/search-field";
import PageHeader from "@/components/ui/page-header";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Select from "@/components/ui/select";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import {
  FILTERABLE_MOVEMENTS,
  formatDateTime,
  formatQuantity,
  MOVEMENT,
  signedQuantity,
} from "@/lib/inventory-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el libro.";

/**
 * El libro de inventario.
 *
 * Es el registro de por qué el saldo es el que es. Cada fila trae **de qué
 * documento salió** —la venta, el ajuste, el traslado—: sin eso el libro dice
 * que salieron tres unidades y no por qué, que es justo la pregunta que trae a
 * alguien aquí.
 *
 * También trae el saldo **antes y después**, y esa pareja es lo que permite
 * seguir la pista hacia atrás: si el después de una fila no es el antes de la
 * siguiente para la misma variante, algo se movió por fuera del libro.
 */
const LedgerView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];

  const [rows, setRows] = React.useState<LedgerRow[]>([]);
  const [total, setTotal] = React.useState<number>(0);

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [movementType, setMovementType] = React.useState<MovementType | "">("");
  const [from, setFrom] = React.useState<string>("");
  const [to, setTo] = React.useState<string>("");

  const [loadError, setLoadError] = React.useState<string | null>(null);

  const filterKey = `${debouncedSearch}|${branchUuid}|${movementType}|${from}|${to}`;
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

    fetchLedger({
      storeUuid: store.uuid,
      branchUuid: branchUuid || undefined,
      movementType: movementType || undefined,
      search: debouncedSearch || undefined,
      from: from || undefined,
      to: to || undefined,
      take: 100,
    })
      .then((page) => {
        if (!active) return;
        setRows(page.data);
        setTotal(page.total);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorText(error));
      })
      .finally(() => {
        if (active) setLoadedKey(filterKey);
      });

    return (): void => {
      active = false;
    };
  }, [store, branchUuid, movementType, debouncedSearch, from, to, filterKey]);

  if (isShellLoading) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-10 w-64 animate-pulse rounded-campo bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el libro…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const columns: Column<LedgerRow>[] = [
    {
      key: "cuando",
      header: "Cuándo",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: "tipo",
      header: "Qué pasó",
      render: (row) => (
        <StatusChip
          tone={MOVEMENT[row.movementType].tone}
          label={MOVEMENT[row.movementType].label}
        />
      ),
    },
    {
      key: "producto",
      header: "Producto",
      render: (row) => (
        <div className="min-w-0">
          <TruncatedText className="text-texto">{row.productName}</TruncatedText>
          <p className="cifra truncate text-xs text-tenue">{row.sku}</p>
        </div>
      ),
    },
    {
      key: "sucursal",
      header: "Sucursal",
      hideBelow: "lg",
      render: (row) => <span className="text-tenue">{row.branchName}</span>,
    },
    {
      key: "documento",
      header: "Documento",
      hideBelow: "md",
      render: (row) =>
        row.documentNumber ? (
          <span className="cifra text-tenue">{row.documentNumber}</span>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "quien",
      header: "Quién",
      hideBelow: "lg",
      render: (row) => (
        <TruncatedText className="text-tenue">{row.userName ?? "—"}</TruncatedText>
      ),
    },
    {
      key: "cantidad",
      header: "Entra / sale",
      align: "right",
      render: (row) => (
        <b
          className={`cifra font-semibold whitespace-nowrap ${
            row.quantity < 0 ? "text-error-texto" : "text-exito-texto"
          }`}
        >
          {signedQuantity(row.quantity)}
        </b>
      ),
    },
    {
      key: "saldo",
      header: "Quedó",
      align: "right",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-texto">
          {row.quantityAfter === null ? "—" : formatQuantity(row.quantityAfter)}
          {/* El antes va en tenue debajo: es lo que permite seguir la pista
              hacia atrás sin abrir otra pantalla. */}
          {row.quantityBefore !== null ? (
            <span className="block text-[11px] text-tenue">
              antes {formatQuantity(row.quantityBefore)}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "costo",
      header: "Costo",
      align: "right",
      hideBelow: "lg",
      render: (row) =>
        row.unitCost === null ? (
          <span className="text-tenue">—</span>
        ) : (
          <span className="cifra whitespace-nowrap text-tenue">
            <Money amount={row.unitCost} />
          </span>
        ),
    },
  ];

  const hasFilters =
    Boolean(debouncedSearch) ||
    Boolean(branchUuid) ||
    Boolean(movementType) ||
    Boolean(from) ||
    Boolean(to);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Movimientos"
        description="Todo lo que entró y salió, con el documento que lo originó y quién lo hizo."
      />

      {loadError ? <ErrorNote message={loadError} /> : null}

      <Section
        title="El libro"
        description={
          total > 0
            ? `${total.toLocaleString("es-NI")} ${total === 1 ? "movimiento" : "movimientos"}${hasFilters ? " con estos filtros" : ""}`
            : undefined
        }
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_170px_180px_190px]">
          <SearchField
            label="Buscar en el libro"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch("")}
            placeholder="Buscar producto o SKU…"
          />

          <Select
            label="Sucursal"
            hideLabel
            fieldSize="sm"
            value={branchUuid}
            onChange={setBranchUuid}
            placeholder="Todas las sucursales"
            options={branches.map((branch) => ({
              value: branch.uuid,
              label: branch.name,
            }))}
          />

          <Select
            label="Tipo de movimiento"
            hideLabel
            fieldSize="sm"
            value={movementType}
            onChange={(value) => setMovementType(value as MovementType | "")}
            placeholder="Todo lo que pasó"
            options={FILTERABLE_MOVEMENTS.map((type) => ({
              value: type,
              label: MOVEMENT[type].label,
            }))}
          />

          <DateRangeField
            size="toolbar"
            label="Cuándo"
            hideLabel
            from={from}
            to={to}
            onChange={(range) => {
              setFrom(range.from);
              setTo(range.to);
            }}
          />
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={BookOpen}
              title={
                hasFilters
                  ? "No hay movimientos con esos filtros"
                  : "El libro está vacío"
              }
              description={
                hasFilters
                  ? "Probá con otro rango de fechas, o quitá los filtros."
                  : "Cada venta, compra, ajuste y traslado va apareciendo acá."
              }
            />
          ) : (
            <Table
              columns={columns}
              rows={rows}
              rowKey={(row) => row.uuid}
              caption="Movimientos de inventario con su documento, su cantidad y el saldo que dejaron"
              minWidth="66rem"
            />
          )}
        </div>
      </Section>
    </div>
  );
};

export default LedgerView;
