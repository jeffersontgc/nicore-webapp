"use client";

import React from "react";
import Link from "next/link";
import {
  fetchAuditCatalogs,
  fetchAuditLogs,
  type AuditFilters,
} from "@nicore/data";
import {
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";

import Pagination from "@/components/ui/pagination";
import { DateRangeField } from "@nicore/ui";
import Select from "@/components/ui/select";
import StatusChip from "@/components/ui/status-chip";
import useDebounce from "@/hooks/useDebounce";
import { useShell } from "@/components/layout/shell-provider";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTOR_LABEL,
  entityLabel,
  formatDateTime,
} from "@/lib/audit-labels";
import type {
  AuditAction,
  AuditActor,
  AuditActorType,
  AuditPage,
  AuditRow,
} from "@/types/audit";

const TAKE = 20;

interface Catalogs {
  myAuditActions: AuditAction[];
  myAuditEntityTypes: string[];
  myAuditActors: AuditActor[];
}

/** Los cuatro tipos de actor. Es un enum cerrado, no hace falta pedirlo. */
const ACTOR_TYPES: AuditActorType[] = ["USER", "SYSTEM", "API", "JOB"];

const personName = (row: AuditRow): string => {
  if (row.user) {
    return (
      [row.user.firstname, row.user.lastname].filter(Boolean).join(" ").trim() ||
      row.user.email
    );
  }
  return AUDIT_ACTOR_LABEL[row.actorType] ?? "El sistema";
};

/**
 * Registro de auditoría de la tienda.
 *
 * Los filtros están puestos en el orden en que se pregunta cuando algo no
 * cuadra: **qué** (búsqueda), **quién**, **dónde**, **qué acción**, **sobre
 * qué** y **cuándo**. Los desplegables se llenan con lo que esta tienda tiene
 * de verdad —el backend los calcula—, así que no hay opciones que no devuelvan
 * nada.
 */
/** Una ficha de filtro: la misma forma que en el resto de la aplicación. */
const chipClass = (isOn: boolean): string =>
  `h-9 rounded-campo border px-3 text-[13.5px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
    isOn
      ? "border-violeta bg-violeta-suave text-violeta-texto"
      : "border-borde bg-superficie-2 text-texto hover:border-violeta"
  }`;

const AuditView = () => {
  const { context } = useShell();

  const [filters, setFilters] = React.useState<AuditFilters>({ page: 1 });
  const [rawSearch, setRawSearch] = React.useState<string>("");
  const search = useDebounce(rawSearch, 300);

  const [page, setPage] = React.useState<AuditPage | null>(null);
  const [catalogs, setCatalogs] = React.useState<Catalogs | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  /**
   * "Cargando" se **deriva**, no se guarda.
   *
   * Es la firma de lo que se está pidiendo comparada con la de lo último que
   * llegó. Un `setIsLoading(true)` al principio del efecto sería `setState`
   * síncrono dentro del efecto —que React 19 marca como error— y además puede
   * quedarse encendido si una respuesta se pierde. Así no hay estado que
   * desincronizar: si no coinciden, se está esperando.
   */
  const requestKey: string = JSON.stringify({ ...filters, search });
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading: boolean = loadedKey !== requestKey;

  // Los catálogos se piden una vez: no cambian mientras la pantalla está
  // abierta, y volver a pedirlos con cada filtro sería un viaje por tecla.
  React.useEffect((): (() => void) => {
    let isCurrent = true;
    fetchAuditCatalogs<Catalogs>()
      .then((data) => {
        if (isCurrent) setCatalogs(data);
      })
      .catch(() => {
        // Sin catálogos la pantalla sigue sirviendo: se pierden los
        // desplegables, no el listado.
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  React.useEffect((): (() => void) => {
    let isCurrent = true;

    fetchAuditLogs<AuditPage>({ ...filters, search, take: TAKE })
      .then((data) => {
        if (!isCurrent) return;
        setPage(data);
        setError(null);
        setLoadedKey(requestKey);
      })
      .catch((failure: unknown) => {
        if (!isCurrent) return;
        setError(
          failure instanceof Error
            ? failure.message
            : "No se pudo cargar la auditoría.",
        );
        // Se marca como llegada igual: si no, el esqueleto se quedaría girando
        // encima del aviso de error.
        setLoadedKey(requestKey);
      });

    return () => {
      isCurrent = false;
    };
  }, [filters, search, requestKey]);

  /** Cualquier filtro devuelve a la primera página: si no, se ve un vacío. */
  const set = (patch: Partial<AuditFilters>): void =>
    setFilters((current) => ({ ...current, ...patch, page: 1 }));

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);

  /** Cuántos filtros hay puestos de los que están plegados. */
  const advancedCount: number =
    (filters.userUuid ? 1 : 0) +
    (filters.entityType ? 1 : 0) +
    (filters.branchUuid ? 1 : 0) +
    (filters.actorType ? 1 : 0) +
    (filters.dateFrom || filters.dateTo ? 1 : 0);

  const hasFilters: boolean =
    Boolean(rawSearch) ||
    Object.entries(filters).some(
      ([key, value]) => key !== "page" && value !== undefined && value !== "",
    );

  const reset = (): void => {
    setRawSearch("");
    setFilters({ page: 1 });
  };

  const branches = context?.branches ?? [];

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Auditoría
        </h1>
        <p className="text-[15px] text-tenue">
          Quién hizo qué en tu tienda, cuándo y desde dónde.
        </p>
      </header>

      {/* ── Filtros ────────────────────────────────────────────────────────

          Antes eran seis desplegables etiquetados en una rejilla de 2×3, más
          la búsqueda: unos 260 px de alto **antes de la primera fila de
          datos**, en una pantalla que muchas veces trae cinco registros. Los
          filtros ocupaban más que lo filtrado.

          Ahora siguen el patrón que ya usa el resto de la aplicación —personal,
          contabilidad, permisos—: una línea de búsqueda, las acciones como
          fichas (que es por lo que de verdad se filtra: «enseñame lo que se
          borró»), y el resto plegado detrás de «Más filtros» con un contador de
          cuántos hay puestos. De 260 px a unos 100, y sin perder ni un filtro.
       */}
      <section className="rounded-tarjeta border border-borde bg-superficie">
        <h2 className="sr-only">Filtros</h2>

        <div className="flex flex-wrap items-center gap-2 p-3">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              aria-hidden="true"
              className="absolute top-1/2 left-3 -translate-y-1/2 text-tenue"
            />
            <input
              type="search"
              value={rawSearch}
              onChange={(e) => setRawSearch(e.target.value)}
              placeholder="Buscar en la descripción"
              aria-label="Buscar en la auditoría"
              className="h-11 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-9 text-base text-texto placeholder:text-tenue/70 focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((value) => !value)}
            className="flex h-11 shrink-0 items-center gap-2 rounded-campo border border-borde bg-superficie px-3.5 text-sm font-semibold text-texto transition-colors hover:border-violeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            Más filtros
            {advancedCount > 0 ? (
              <span className="cifra rounded-full bg-violeta px-1.5 text-xs font-bold text-sobre-violeta">
                {advancedCount}
              </span>
            ) : null}
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={showAdvanced ? "rotate-180 transition-transform" : "transition-transform"}
            />
          </button>
        </div>

        {/* Las acciones, como fichas: es el filtro que se usa. */}
        <div
          role="group"
          aria-label="Filtrar por acción"
          className="flex flex-wrap gap-1.5 border-t border-borde px-3 py-2.5"
        >
          <button
            type="button"
            aria-pressed={!filters.action}
            onClick={() => set({ action: "" })}
            className={chipClass(!filters.action)}
          >
            Todo
          </button>
          {(catalogs?.myAuditActions ?? []).map((action) => (
            <button
              key={action}
              type="button"
              aria-pressed={filters.action === action}
              onClick={() =>
                set({ action: filters.action === action ? "" : action })
              }
              className={chipClass(filters.action === action)}
            >
              {AUDIT_ACTION_LABEL[action]?.label ?? action}
            </button>
          ))}
        </div>

        {showAdvanced ? (
          <div className="grid gap-3 border-t border-borde p-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Quién"
              value={filters.userUuid ?? ""}
              placeholder="Cualquiera"
              onChange={(value) => set({ userUuid: value })}
              options={(catalogs?.myAuditActors ?? []).map((actor) => ({
                value: actor.uuid,
                label: actor.name,
              }))}
            />

            <Select
              label="Sobre qué"
              value={filters.entityType ?? ""}
              placeholder="Todo"
              onChange={(value) => set({ entityType: value })}
              options={(catalogs?.myAuditEntityTypes ?? []).map((type) => ({
                value: type,
                label: entityLabel(type),
              }))}
            />

            <Select
              label="Sucursal"
              value={filters.branchUuid ?? ""}
              placeholder="Todas"
              onChange={(value) => set({ branchUuid: value })}
              options={branches.map((branch) => ({
                value: branch.uuid,
                label: branch.name,
              }))}
            />

            <Select
              label="Origen"
              value={filters.actorType ?? ""}
              placeholder="Cualquiera"
              onChange={(value) => set({ actorType: value })}
              options={ACTOR_TYPES.map((type) => ({
                value: type,
                label: AUDIT_ACTOR_LABEL[type],
              }))}
            />

            <div className="sm:col-span-2">
              <DateRangeField
                label="Cuándo"
                from={filters.dateFrom ?? ""}
                to={filters.dateTo ?? ""}
                onChange={(range) =>
                  set({ dateFrom: range.from, dateTo: range.to })
                }
              />
            </div>

            {hasFilters ? (
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex h-11 items-center gap-1.5 rounded-campo text-sm font-medium text-violeta-texto transition-colors hover:text-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Quitar los filtros
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-4 py-3 text-sm font-medium text-error"
        >
          <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0" />
          {error}
        </p>
      ) : null}

      {/* ── Listado ────────────────────────────────────────────────────── */}
      {isLoading && !page ? (
        <div className="space-y-2" role="status" aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-tarjeta bg-superficie-2"
            />
          ))}
          <span className="sr-only">Cargando la auditoría…</span>
        </div>
      ) : page && page.data.length === 0 ? (
        <p className="rounded-tarjeta border border-borde bg-superficie px-5 py-10 text-center text-sm text-tenue">
          {hasFilters
            ? "Nada con esos filtros. Probá con un rango de fechas más amplio."
            : "Todavía no hay nada registrado en tu tienda."}
        </p>
      ) : (
        /* Tabla y no filas apiladas: los seis datos de cada registro son los
           mismos en todas, y en columnas se comparan de un vistazo — dos
           cambios seguidos del mismo campo, o todo lo que hizo una persona en
           una tarde. Apilados había que leer cada uno.

           El contenedor lleva su propio scroll horizontal para que el cuerpo de
           la página nunca se desplace de lado. En pantallas chicas se ocultan
           las dos columnas menos urgentes en vez de encoger las seis: sucursal
           y tipo de entidad siguen en el detalle. */
        <div
          className={`overflow-hidden rounded-tarjeta border border-borde bg-superficie transition-opacity ${
            isLoading ? "opacity-60" : ""
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] border-collapse text-left">
              <caption className="sr-only">
                Registro de auditoría de la tienda, del más reciente al más
                antiguo
              </caption>
              <thead>
                <tr className="border-b border-borde bg-superficie-2">
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold tracking-[0.04em] text-tenue uppercase"
                  >
                    Cuándo
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold tracking-[0.04em] text-tenue uppercase"
                  >
                    Acción
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold tracking-[0.04em] text-tenue uppercase"
                  >
                    Qué pasó
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-xs font-semibold tracking-[0.04em] text-tenue uppercase"
                  >
                    Quién
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-2.5 text-xs font-semibold tracking-[0.04em] text-tenue uppercase lg:table-cell"
                  >
                    Sucursal
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-2.5 text-xs font-semibold tracking-[0.04em] text-tenue uppercase md:table-cell"
                  >
                    Sobre qué
                  </th>
                </tr>
              </thead>

              <tbody>
                {(page?.data ?? []).map((row) => {
                  const action = AUDIT_ACTION_LABEL[row.action];

                  return (
                    <tr
                      key={row.uuid}
                      className="relative border-b border-borde transition-colors last:border-0 hover:bg-superficie-2 focus-within:bg-superficie-2"
                    >
                      <td className="cifra px-4 py-3 align-top text-sm whitespace-nowrap text-tenue">
                        {formatDateTime(row.createdAt)}
                      </td>

                      <td className="px-4 py-3 align-top">
                        <StatusChip
                          tone={action?.tone ?? "neutro"}
                          label={action?.label ?? row.action}
                        />
                      </td>

                      <td className="px-4 py-3 align-top">
                        {/* El botón cubre la fila entera con un pseudoelemento:
                            así se puede pulsar en cualquier parte y sigue
                            habiendo un solo elemento enfocable por fila, en vez
                            de seis celdas que el tabulador recorre una a una. */}
                        {/* Un enlace y no un botón: el detalle es una página
                            con su propia dirección, así que se puede abrir en
                            otra pestaña, marcar y compartir —«mirá este
                            cambio»—, que es justo lo que se hace con un
                            registro de auditoría y lo que un modal impedía. */}
                        <Link
                          href={`/auditoria/${row.uuid}`}
                          className="text-left text-sm font-medium text-texto after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta"
                        >
                          {row.description ?? entityLabel(row.entityType)}
                        </Link>
                      </td>

                      <td className="px-4 py-3 align-top text-sm text-tenue">
                        {personName(row)}
                      </td>

                      <td className="hidden px-4 py-3 align-top text-sm text-tenue lg:table-cell">
                        {row.storeBranch?.name ?? "—"}
                      </td>

                      <td className="hidden px-4 py-3 align-top text-sm text-tenue md:table-cell">
                        {/* El nombre, no la tabla. «store_settings» es una
                            pista de depuración: no le dice nada al dueño, y a
                            quien sabe tampoco le aporta. */}
                        {entityLabel(row.entityType)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {page && page.total > TAKE ? (
        <Pagination
          page={filters.page ?? 1}
          lastPage={page.lastPage ?? 1}
          total={page.total}
          take={TAKE}
          onChange={(next) =>
            setFilters((current) => ({ ...current, page: next }))
          }
        />
      ) : null}


    </div>
  );
};

export default AuditView;
