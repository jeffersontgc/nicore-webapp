"use client";

import React from "react";
import Link from "next/link";
import {
  fetchCatalogCategories,
  fetchStock,
  setStockLevels,
  type CatalogCategory,
  type InventoryStockRow as StockRow,
} from "@nicore/data";
import { ArrowLeftRight, ClipboardCheck, PackageSearch, Search } from "lucide-react";

import StockLevelsDialog from "@/components/inventario/stock-levels-dialog";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import { formatQuantity, stockState } from "@/lib/inventory-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el inventario.";

/**
 * Las existencias.
 *
 * **Ordenadas de menos a más**, y esa decisión es la pantalla entera: nadie
 * abre el inventario para ver lo que sobra. Lo que está agotado o por acabarse
 * queda arriba sin tocar un filtro.
 *
 * El valor del inventario va en la cabecera y **lo calcula el servidor sobre
 * todo el filtro**, no sobre la página: sumar las veinticinco filas visibles
 * daría el valor de la página y lo llamaría el valor del inventario.
 */
const StockView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  const [rows, setRows] = React.useState<StockRow[]>([]);
  const [total, setTotal] = React.useState<number>(0);
  const [totalValue, setTotalValue] = React.useState<number>(0);
  const [categories, setCategories] = React.useState<CatalogCategory[]>([]);

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [categoryUuid, setCategoryUuid] = React.useState<string>("");
  const [filter, setFilter] = React.useState<"" | "low" | "out">("");

  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<StockRow | null>(null);
  const [dialogError, setDialogError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  const selectedBranch = branchUuid || branches[0]?.uuid || "";
  const filterKey = `${debouncedSearch}|${selectedBranch}|${categoryUuid}|${filter}`;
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

  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    fetchCatalogCategories(store.uuid)
      .then((list) => {
        if (active) setCategories(list.filter((c) => c.isActive));
      })
      .catch(() => undefined);

    return (): void => {
      active = false;
    };
  }, [store]);

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    fetchStock({
      storeUuid: store.uuid,
      branchUuid: selectedBranch || undefined,
      search: debouncedSearch || undefined,
      categoryUuid: categoryUuid || undefined,
      lowStock: filter === "low" || undefined,
      outOfStock: filter === "out" || undefined,
      take: 50,
    })
      .then((page) => {
        if (!active) return;
        setRows(page.data);
        setTotal(page.total);
        setTotalValue(page.totalValue);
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
  }, [
    store,
    selectedBranch,
    debouncedSearch,
    categoryUuid,
    filter,
    filterKey,
    reloadToken,
  ]);

  const saveLevels = async (values: {
    minimumStock: number;
    reorderQuantity: number;
  }): Promise<void> => {
    if (!store || !editing) return;
    setIsBusy(true);
    setDialogError(null);
    try {
      await setStockLevels({
        storeUuid: store.uuid,
        branchUuid: editing.branchUuid,
        variantUuid: editing.variantUuid,
        minimumStock: values.minimumStock,
        reorderQuantity: values.reorderQuantity,
      });
      setEditing(null);
      reload();
    } catch (error: unknown) {
      setDialogError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  if (isShellLoading) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el inventario…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const outCount = rows.filter((row) => row.quantity <= 0).length;
  const lowCount = rows.filter(
    (row) =>
      row.quantity > 0 &&
      row.quantity <= (row.minimumStock > 0 ? row.minimumStock : 5),
  ).length;

  const columns: Column<StockRow>[] = [
    {
      key: "producto",
      header: "Producto",
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/catalogo/${row.productUuid}`}
            className="truncate font-medium text-texto underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.productName}
            {row.variantName ? (
              <span className="text-tenue"> · {row.variantName}</span>
            ) : null}
          </Link>
          <p className="cifra truncate text-xs text-tenue">
            {row.sku}
            {row.categoryName ? ` · ${row.categoryName}` : ""}
          </p>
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
      key: "existencia",
      header: "Hay",
      align: "right",
      render: (row) => {
        const state = stockState(row.quantity, row.minimumStock);
        return (
          <span className="inline-flex items-center justify-end gap-2">
            <b className="cifra font-semibold whitespace-nowrap text-texto">
              {formatQuantity(row.quantity)}{" "}
              <span className="text-xs font-normal text-tenue">{row.unit}</span>
            </b>
            {row.quantity <= (row.minimumStock > 0 ? row.minimumStock : 5) ? (
              <StatusChip tone={state.tone} label={state.label} />
            ) : null}
          </span>
        );
      },
    },
    {
      key: "reservado",
      header: "Reservado",
      align: "right",
      hideBelow: "lg",
      render: (row) =>
        row.reservedQuantity > 0 ? (
          // Solo se pinta cuando hay algo comprometido: una columna de ceros en
          // quinientas filas es ruido que tapa lo que sí importa.
          <span className="cifra text-aviso">
            {formatQuantity(row.reservedQuantity)}
          </span>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "minimo",
      header: "Mínimo",
      align: "right",
      hideBelow: "md",
      render: (row) =>
        row.minimumStock > 0 ? (
          <span className="cifra text-tenue">
            {formatQuantity(row.minimumStock)}
          </span>
        ) : (
          <span className="text-xs text-tenue">sin fijar</span>
        ),
    },
    {
      key: "valor",
      header: "Valor",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          <Money amount={row.stockValue} />
        </span>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) =>
        isOwner ? (
          <Button
            size="md"
            variant="ghost"
            onClick={() => {
              setEditing(row);
              setDialogError(null);
            }}
          >
            Reponer
          </Button>
        ) : null,
    },
  ];

  const hasFilters =
    Boolean(debouncedSearch) || Boolean(categoryUuid) || filter !== "";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Inventario
          </h1>
          <p className="text-sm text-tenue">
            Qué hay, dónde está y qué se está acabando.
          </p>
        </div>

        {isOwner ? (
          <div className="flex flex-wrap gap-2">
            <Button size="md" variant="secondary" href="/inventario/traslados">
              <ArrowLeftRight size={16} aria-hidden="true" />
              Traslados
            </Button>
            <Button size="md" href="/inventario/ajustes">
              <ClipboardCheck size={16} aria-hidden="true" />
              Ajustes
            </Button>
          </div>
        ) : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Valor del inventario"
          value={<Money amount={totalValue} compact />}
          hint={`${total} ${total === 1 ? "línea" : "líneas"} con estos filtros`}
        />
        <StatCard
          label="Agotados"
          value={outCount}
          tone={outCount > 0 ? "danger" : "neutral"}
          hint="No se pueden vender"
        />
        <StatCard
          label="Por acabarse"
          value={lowCount}
          tone={lowCount > 0 ? "warning" : "neutral"}
          hint="En o bajo su mínimo"
        />
      </div>

      {loadError ? <ErrorNote message={loadError} /> : null}

      <Section
        title="Existencias"
        description="De menos a más: lo que hay que reponer queda arriba."
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 sm:grid-cols-[minmax(0,1fr)_180px_180px] lg:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
          <div className="relative min-w-0">
            <Search
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoComplete="off"
              placeholder="Buscar por nombre, SKU o código…"
              aria-label="Buscar en el inventario"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <select
            value={selectedBranch}
            onChange={(e) => setBranchUuid(e.target.value)}
            aria-label="Sucursal"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            {branches.map((branch) => (
              <option key={branch.uuid} value={branch.uuid}>
                {branch.name}
              </option>
            ))}
          </select>

          <select
            value={categoryUuid}
            onChange={(e) => setCategoryUuid(e.target.value)}
            aria-label="Categoría"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category.uuid} value={category.uuid}>
                {category.name}
              </option>
            ))}
          </select>

          <div className="flex gap-1.5">
            {(
              [
                ["low", "Por acabarse", "aviso"],
                ["out", "Agotados", "error"],
              ] as const
            ).map(([value, label, tone]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(filter === value ? "" : value)}
                className={`h-12 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  filter === value
                    ? tone === "aviso"
                      ? "border-aviso bg-aviso/12 text-aviso"
                      : "border-error bg-error/10 text-error"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta hover:text-violeta-texto"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={PackageSearch}
              title={
                hasFilters ? "No hay nada con esos filtros" : "Todavía no hay productos"
              }
              description={
                hasFilters
                  ? "Probá con otra palabra, o quitá los filtros."
                  : "Cargá productos en el catálogo para verlos acá."
              }
            />
          ) : (
            <Table
              columns={columns}
              rows={rows}
              rowKey={(row) => `${row.branchUuid}-${row.variantUuid}`}
              caption="Existencias por producto y sucursal, con su mínimo y su valor"
              minWidth="56rem"
            />
          )}
        </div>
      </Section>

      {editing ? (
        <StockLevelsDialog
          row={editing}
          onClose={() => setEditing(null)}
          onSave={(values) => void saveLevels(values)}
          isBusy={isBusy}
          error={dialogError}
        />
      ) : null}
    </div>
  );
};

export default StockView;
