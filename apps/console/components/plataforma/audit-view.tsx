"use client";

import React from "react";
import { useQuery } from "@apollo/client/react";

import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Pagination from "@/components/ui/pagination";
import Select from "@/components/ui/select";
import StatusChip from "@/components/ui/status-chip";
import AuditDetailDialog from "@/components/plataforma/audit-detail-dialog";
import useDebounce from "@/hooks/useDebounce";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTOR_LABEL,
  formatDateTime,
} from "@/lib/audit-labels";
import { AUDIT_FILTERS, PLATFORM_AUDIT_LOGS } from "@/utils/querys";
import type {
  AuditAction,
  AuditActorType,
  AuditFiltersData,
  PlatformAuditLogsData,
  PlatformAuditRow,
} from "@/types/platform";

const TAKE = 20;

/**
 * El registro de auditoría de plataforma.
 *
 * En un módulo donde se le corta el servicio a un cliente, poder responder
 * *"¿quién hizo esto y cuándo?"* no es opcional. Es solo lectura: un registro
 * que se puede editar no sirve para responder esa pregunta.
 *
 * Ofrece **todos** los filtros que acepta el backend —texto, acción, actor,
 * tabla y rango de fechas—: un registro que solo se puede recorrer hacia atrás
 * deja de servir en cuanto pasa de dos pantallas.
 */
const AuditView = () => {
  const [search, setSearch] = React.useState<string>("");
  const [action, setAction] = React.useState<AuditAction | "">("");
  const [actorType, setActorType] = React.useState<AuditActorType | "">("");
  const [entityType, setEntityType] = React.useState<string>("");
  const [from, setFrom] = React.useState<string>("");
  const [to, setTo] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);
  const [detalle, setDetalle] = React.useState<PlatformAuditRow | null>(null);

  const debouncedSearch: string = useDebounce(search, 300);

  // Los catálogos salen de los propios datos: ofrecer las veinticuatro acciones
  // del enum llenaría el desplegable de opciones que devuelven cero.
  const { data: filtros } = useQuery<AuditFiltersData>(AUDIT_FILTERS, {
    fetchPolicy: "cache-and-network",
  });

  const { data, loading, error, refetch } = useQuery<PlatformAuditLogsData>(
    PLATFORM_AUDIT_LOGS,
    {
      variables: {
        page,
        take: TAKE,
        search: debouncedSearch || undefined,
        action: action || undefined,
        actorType: actorType || undefined,
        entityType: entityType || undefined,
        dateFrom: from || undefined,
        dateTo: to || undefined,
      },
      fetchPolicy: "cache-and-network",
    },
  );

  const result = data?.platformAuditLogs;
  const rows = result?.data ?? [];

  const reset = (fn: () => void): void => {
    fn();
    setPage(1);
  };

  const hayFiltros: boolean = Boolean(
    debouncedSearch || action || actorType || entityType || from || to,
  );

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-borde px-5 py-4">
          <div className="min-w-[200px] flex-1 space-y-1.5">
            <label
              htmlFor="buscar-auditoria"
              className="block text-xs font-semibold text-texto"
            >
              Buscar
            </label>
            <input
              id="buscar-auditoria"
              type="search"
              value={search}
              onChange={(e) => reset(() => setSearch(e.target.value))}
              placeholder="Qué pasó o sobre qué tabla"
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div className="w-[165px]">
            <Select
              label="Acción"
              placeholder="Todas"
              value={action}
              onChange={(e) =>
                reset(() => setAction(e.target.value as AuditAction | ""))
              }
              options={(filtros?.auditActions ?? []).map((a: AuditAction) => ({
                value: a,
                label: AUDIT_ACTION_LABEL[a]?.label ?? a,
              }))}
            />
          </div>

          <div className="w-[155px]">
            <Select
              label="Quién"
              placeholder="Cualquiera"
              value={actorType}
              onChange={(e) =>
                reset(() => setActorType(e.target.value as AuditActorType | ""))
              }
              options={(Object.keys(AUDIT_ACTOR_LABEL) as AuditActorType[]).map(
                (a) => ({ value: a, label: AUDIT_ACTOR_LABEL[a] }),
              )}
            />
          </div>

          <div className="w-[185px]">
            <Select
              label="Sobre"
              placeholder="Todo"
              value={entityType}
              onChange={(e) => reset(() => setEntityType(e.target.value))}
              options={(filtros?.auditEntityTypes ?? []).map((t: string) => ({
                value: t,
                label: t,
              }))}
            />
          </div>

          <div className="w-[150px] space-y-1.5">
            <label
              htmlFor="audit-desde"
              className="block text-xs font-semibold text-texto"
            >
              Desde
            </label>
            <input
              id="audit-desde"
              type="date"
              value={from}
              onChange={(e) => reset(() => setFrom(e.target.value))}
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <div className="w-[150px] space-y-1.5">
            <label
              htmlFor="audit-hasta"
              className="block text-xs font-semibold text-texto"
            >
              Hasta
            </label>
            <input
              id="audit-hasta"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => reset(() => setTo(e.target.value))}
              className="h-10 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          {hayFiltros ? (
            <button
              type="button"
              onClick={() =>
                reset(() => {
                  setSearch("");
                  setAction("");
                  setActorType("");
                  setEntityType("");
                  setFrom("");
                  setTo("");
                })
              }
              className="h-10 rounded-campo px-3 text-xs font-semibold text-tenue transition-colors hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              Limpiar
            </button>
          ) : null}
        </div>

        {error && !data ? (
          <div className="px-5">
            <ErrorNote
              message={`No se pudo cargar el registro. ${error.message}`}
              onRetry={() => void refetch()}
            />
          </div>
        ) : loading && !data ? (
          <Loader label="Cargando el registro…" />
        ) : rows.length === 0 ? (
          <EmptyNote>
            {hayFiltros
              ? "Nada coincide con esos filtros."
              : "Todavía no hay nada registrado."}
          </EmptyNote>
        ) : (
          <>
            <ul className="divide-y divide-borde">
              {rows.map((row: PlatformAuditRow) => {
                const accion = AUDIT_ACTION_LABEL[row.action] ?? {
                  label: row.action,
                  tone: "neutro" as const,
                };

                // Quién: la persona si la hay; si no, qué proceso fue. Un
                // "Sistema" fijo escondería que lo hizo la API o una tarea.
                const quien: string =
                  row.userName ??
                  AUDIT_ACTOR_LABEL[row.actorType as AuditActorType] ??
                  "Sistema";

                const contexto: string[] = [
                  quien,
                  row.storeName,
                  row.branchName,
                  row.entityType,
                  row.ipAddress,
                  row.changeCount > 0
                    ? `${row.changeCount} ${row.changeCount === 1 ? "campo" : "campos"}`
                    : null,
                ].filter((x): x is string => Boolean(x));

                return (
                  <li key={row.uuid}>
                    <button
                      type="button"
                      onClick={() => setDetalle(row)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <StatusChip tone={accion.tone} label={accion.label} />
                          <span className="text-sm text-texto">
                            {row.description ?? row.entityType}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-tenue">
                          {contexto.join(" · ")}
                        </span>
                      </span>

                      <span className="cifra shrink-0 text-xs text-tenue">
                        {formatDateTime(row.createdAt)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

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

      {detalle ? (
        <AuditDetailDialog
          key={detalle.uuid}
          uuid={detalle.uuid}
          onClose={() => setDetalle(null)}
        />
      ) : null}
    </>
  );
};

export default AuditView;
