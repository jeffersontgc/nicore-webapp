"use client";

import React from "react";
import {
  fetchAuditCatalogs,
  fetchAuditLogs,
  type AuditFilters,
} from "@nicore/data";
import { RotateCcw, Search, TriangleAlert } from "lucide-react";

import AuditDetailDialog from "@/components/auditoria/audit-detail-dialog";
import Pagination from "@/components/ui/pagination";
import DateRangeField from "@/components/ui/date-range-field";
import Select from "@/components/ui/select";
import StatusChip from "@/components/ui/status-chip";
import useDebounce from "@/hooks/useDebounce";
import { useShell } from "@/components/layout/shell-provider";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTOR_LABEL,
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
const AuditView = () => {
  const { context } = useShell();

  const [filters, setFilters] = React.useState<AuditFilters>({ page: 1 });
  const [rawSearch, setRawSearch] = React.useState<string>("");
  const search = useDebounce(rawSearch, 300);

  const [page, setPage] = React.useState<AuditPage | null>(null);
  const [catalogs, setCatalogs] = React.useState<Catalogs | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);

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

      {/* ── Filtros ────────────────────────────────────────────────────── */}
      <section className="rounded-tarjeta border border-borde bg-superficie p-4">
        <h2 className="sr-only">Filtros</h2>

        <div className="relative mb-3">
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
            className="h-11 w-full rounded-campo border border-borde bg-superficie pr-3 pl-9 text-base text-texto placeholder:text-tenue/70 focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
            label="Acción"
            value={filters.action ?? ""}
            placeholder="Cualquiera"
            onChange={(value) => set({ action: value })}
            options={(catalogs?.myAuditActions ?? []).map((action) => ({
              value: action,
              label: AUDIT_ACTION_LABEL[action]?.label ?? action,
            }))}
          />

          <Select
            label="Sobre qué"
            value={filters.entityType ?? ""}
            placeholder="Todo"
            onChange={(value) => set({ entityType: value })}
            options={(catalogs?.myAuditEntityTypes ?? []).map((type) => ({
              value: type,
              label: type,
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
          <button
            type="button"
            onClick={reset}
            className="mt-3 inline-flex items-center gap-1.5 rounded-campo text-sm font-medium text-violeta-texto transition-colors hover:text-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <RotateCcw size={14} aria-hidden="true" />
            Quitar los filtros
          </button>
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
                        <button
                          type="button"
                          onClick={() => setSelected(row.uuid)}
                          className="text-left text-sm font-medium text-texto after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta"
                        >
                          {row.description ?? row.entityType}
                        </button>
                      </td>

                      <td className="px-4 py-3 align-top text-sm text-tenue">
                        {personName(row)}
                      </td>

                      <td className="hidden px-4 py-3 align-top text-sm text-tenue lg:table-cell">
                        {row.storeBranch?.name ?? "—"}
                      </td>

                      <td className="cifra hidden px-4 py-3 align-top text-sm text-tenue md:table-cell">
                        {row.entityType}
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

      {selected ? (
        <AuditDetailDialog
          key={selected}
          uuid={selected}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  );
};

export default AuditView;
