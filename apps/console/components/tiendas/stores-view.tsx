"use client";

import React from "react";
import { useQuery } from "@apollo/client/react";
import { Plus } from "lucide-react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Pagination from "@/components/ui/pagination";
import StoresFilters, {
  EMPTY_FILTERS,
  type StoreFilters,
} from "@/components/tiendas/stores-filters";
import StoresTable from "@/components/tiendas/stores-table";
import useDebounce from "@/hooks/useDebounce";
import { PLATFORM_STORES, STORE_FORM_CATALOGS } from "@/utils/querys";
import type {
  PlatformStoresData,
  PlatformStoresVars,
  StoreFormCatalogsData,
} from "@/types/stores";

const TAKE = 20;

/**
 * Listado de tiendas de la plataforma.
 *
 * El backend hace **todo** el filtrado: aquí solo se arman las variables. Nunca
 * se recorta la lista en el cliente, porque lo que llega es una página de
 * veinte y filtrar sobre eso daría resultados que mienten (docs/data.md).
 */
const StoresView = () => {
  const [filters, setFilters] = React.useState<StoreFilters>(EMPTY_FILTERS);
  const [page, setPage] = React.useState<number>(1);

  // El input responde a cada tecla; la consulta espera 300 ms.
  const debouncedSearch: string = useDebounce(filters.search, 300);

  /**
   * Cambiar un filtro devuelve a la primera página: si estabas en la tres y el
   * filtro nuevo deja dos, la consulta vuelve vacía y parece que no hay
   * resultados.
   *
   * Va aquí y no en un efecto sobre `filters`: un `setState` dentro de un
   * efecto dispara un render en cascada —React lo marca como error— y además
   * pinta una vez con la página vieja antes de corregirse.
   */
  const handleFilters = (next: StoreFilters): void => {
    setFilters(next);
    setPage(1);
  };

  const { data: catalogs } = useQuery<StoreFormCatalogsData>(
    STORE_FORM_CATALOGS,
    // Seis giros y tres planes: cambian una vez al año.
    { fetchPolicy: "cache-first" },
  );

  const variables: PlatformStoresVars = {
    page,
    take: TAKE,
    // Cadena vacía es "sin filtro", no "buscar la cadena vacía".
    search: debouncedSearch || undefined,
    subscriptionStatus: filters.subscriptionStatus || undefined,
    planCode: filters.planCode || undefined,
    businessTypeUuid: filters.businessTypeUuid || undefined,
  };

  const { data, loading, error, refetch } = useQuery<
    PlatformStoresData,
    PlatformStoresVars
  >(PLATFORM_STORES, { variables, fetchPolicy: "cache-and-network" });

  const result = data?.platformStores;
  const rows = result?.data ?? [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-tenue">
          {result ? (
            <>
              <span className="cifra font-semibold text-texto">
                {result.total}
              </span>{" "}
              {result.total === 1 ? "tienda" : "tiendas"}
            </>
          ) : (
            "Cargando…"
          )}
        </p>

        <Button href="/tiendas/nueva">
          <Plus size={16} aria-hidden="true" />
          Nueva tienda
        </Button>
      </div>

      <Card>
        <div className="border-b border-borde">
          <StoresFilters
            value={filters}
            onChange={handleFilters}
            businessTypes={catalogs?.businessTypes ?? []}
            plans={catalogs?.plans ?? []}
          />
        </div>

        {error && !data ? (
          <div className="px-5">
            <ErrorNote
              message={`No se pudieron cargar las tiendas. ${error.message}`}
              onRetry={() => void refetch()}
            />
          </div>
        ) : loading && !data ? (
          // Spinner y no skeleton: Boneyard captura cada celda como un bloque
          // del ancho de su columna, así que la tabla salía como una mancha
          // gris. Ver docs/skeletons.md, "Lo que falta afinar".
          <Loader label="Cargando las tiendas…" />
        ) : rows.length === 0 ? (
          <EmptyNote>
            {filters.search || filters.subscriptionStatus || filters.planCode
              ? "Ninguna tienda coincide con esos filtros."
              : "Todavía no hay tiendas dadas de alta."}
          </EmptyNote>
        ) : (
          <>
            <StoresTable rows={rows} />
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
    </>
  );
};

export default StoresView;
