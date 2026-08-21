"use client";

import React from "react";
import Link from "next/link";
import {
  fetchCatalogCategories,
  fetchCatalogProducts,
  type CatalogCategory,
  type CatalogProduct,
  type ProductStatus,
} from "@nicore/data";
import { PackageSearch, Plus, Search } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import {
  formatQuantity,
  PRODUCT_STATUS,
  stockLabel,
  stockTone,
} from "@/lib/catalog-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el catálogo.";

/**
 * El catálogo.
 *
 * La tabla contesta cuatro preguntas y en este orden: **qué es**, **a cuánto se
 * vende**, **cuánto queda** y **si está a la venta**. El resto —marca, tipo,
 * fecha de alta— es contexto y se esconde en pantallas chicas.
 *
 * El filtro de "por acabarse" está a la vista y no dentro de un desplegable
 * porque es la pregunta que de verdad trae a alguien aquí: no "enseñame el
 * catálogo" sino "qué tengo que comprar".
 */
const CatalogView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branch = context?.branches[0] ?? null;
  const isOwner = context?.isOwner ?? false;

  const [products, setProducts] = React.useState<CatalogProduct[]>([]);
  const [categories, setCategories] = React.useState<CatalogCategory[]>([]);
  const [total, setTotal] = React.useState<number>(0);

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [categoryUuid, setCategoryUuid] = React.useState<string>("");
  const [status, setStatus] = React.useState<ProductStatus | "">("");
  const [lowStock, setLowStock] = React.useState<boolean>(false);

  const [loadError, setLoadError] = React.useState<string | null>(null);

  /**
   * La tabla no lleva bandera de carga: lleva la clave de filtro que ya tiene
   * pintada. Encenderla dentro del efecto sería escribir estado en su cuerpo
   * —un render en cascada— y comparar dos cadenas da la misma respuesta.
   */
  const filterKey = `${debouncedSearch}|${categoryUuid}|${status}|${lowStock}`;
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

    fetchCatalogProducts({
      storeUuid: store.uuid,
      branchUuid: branch?.uuid,
      search: debouncedSearch || undefined,
      categoryUuid: categoryUuid || undefined,
      status: status || undefined,
      lowStock: lowStock || undefined,
      take: 50,
    })
      .then((page) => {
        if (!active) return;
        setProducts(page.data);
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
  }, [store, branch, debouncedSearch, categoryUuid, status, lowStock, filterKey]);

  if (isShellLoading) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-10 w-64 animate-pulse rounded-campo bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el catálogo…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const columns: Column<CatalogProduct>[] = [
    {
      key: "producto",
      header: "Producto",
      render: (row) => (
        <div className="min-w-0">
          <Link
            href={`/catalogo/${row.uuid}`}
            className="truncate font-medium text-texto underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.name}
          </Link>
          <p className="cifra truncate text-xs text-tenue">
            {row.sku ??
              `${row.variantCount} ${row.variantCount === 1 ? "variante" : "variantes"}`}
            {row.categoryName ? ` · ${row.categoryName}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "marca",
      header: "Marca",
      hideBelow: "lg",
      render: (row) => (
        <span className="text-tenue">{row.brandName ?? "—"}</span>
      ),
    },
    {
      key: "precio",
      header: "Precio",
      align: "right",
      render: (row) => (
        <span className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.minPrice} />
          {/* Con varias variantes se enseña el rango: un solo número mentiría
              sobre lo que cuesta llevarse el producto. */}
          {row.maxPrice > row.minPrice ? (
            <span className="text-tenue">
              {" – "}
              <Money amount={row.maxPrice} />
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "existencia",
      header: "Existencia",
      align: "right",
      render: (row) => (
        <span className="inline-flex items-center justify-end gap-2">
          <b className="cifra font-semibold text-texto">
            {formatQuantity(row.stock)}
          </b>
          <StatusChip tone={stockTone(row.stock)} label={stockLabel(row.stock)} />
        </span>
      ),
    },
    {
      key: "codigos",
      header: "Códigos",
      align: "right",
      hideBelow: "lg",
      render: (row) =>
        row.barcodeCount > 0 ? (
          <span className="cifra text-tenue">{row.barcodeCount}</span>
        ) : (
          // Sin código no se puede escanear, y eso frena la caja. Se dice, no
          // se deja en blanco.
          <span className="text-xs font-medium text-aviso">Sin código</span>
        ),
    },
    {
      key: "estado",
      header: "Estado",
      hideBelow: "sm",
      render: (row) => (
        <StatusChip
          tone={PRODUCT_STATUS[row.status].tone}
          label={PRODUCT_STATUS[row.status].label}
        />
      ),
    },
  ];

  const hasFilters =
    Boolean(debouncedSearch) || Boolean(categoryUuid) || Boolean(status) || lowStock;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Catálogo
          </h1>
          <p className="text-sm text-tenue">
            Lo que se vende, a cuánto y cuánto queda
            {branch ? ` en ${branch.name}` : ""}.
          </p>
        </div>

        {isOwner ? (
          <Button size="md" href="/catalogo/nuevo">
            <Plus size={16} aria-hidden="true" />
            Nuevo producto
          </Button>
        ) : null}
      </header>

      {loadError ? <ErrorNote message={loadError} /> : null}

      <Section
        title="Productos"
        description={
          total > 0
            ? `${total} ${total === 1 ? "producto" : "productos"}${hasFilters ? " con estos filtros" : ""}`
            : undefined
        }
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 sm:grid-cols-[minmax(0,1fr)_190px_170px] lg:grid-cols-[minmax(0,1fr)_190px_170px_auto]">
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
              placeholder="Buscar por nombre, SKU o código de barras…"
              aria-label="Buscar en el catálogo"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <select
            value={categoryUuid}
            onChange={(e) => setCategoryUuid(e.target.value)}
            aria-label="Filtrar por categoría"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category.uuid} value={category.uuid}>
                {category.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ProductStatus | "")}
            aria-label="Filtrar por estado"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Todos los estados</option>
            <option value="ACTIVE">A la venta</option>
            <option value="INACTIVE">Pausados</option>
            <option value="ARCHIVED">Archivados</option>
          </select>

          <button
            type="button"
            onClick={() => setLowStock((value) => !value)}
            aria-pressed={lowStock}
            className={`h-12 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              lowStock
                ? "border-aviso bg-aviso/12 text-aviso"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta hover:text-violeta-texto"
            }`}
          >
            Por acabarse
          </button>
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {products.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={PackageSearch}
              title={
                hasFilters
                  ? "No hay nada con esos filtros"
                  : "El catálogo está vacío"
              }
              description={
                hasFilters
                  ? "Probá con otra palabra, o quitá los filtros."
                  : isOwner
                    ? "Cargá el primer producto para poder venderlo en el punto de venta."
                    : "Todavía no hay productos cargados."
              }
            />
          ) : (
            <Table
              columns={columns}
              rows={products}
              rowKey={(row) => row.uuid}
              caption="Productos del catálogo con su precio, existencia y estado"
              minWidth="52rem"
            />
          )}
        </div>
      </Section>
    </div>
  );
};

export default CatalogView;
