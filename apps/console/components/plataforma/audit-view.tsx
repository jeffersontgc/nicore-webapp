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
import { AUDIT_ENTITY_TYPES, PLATFORM_AUDIT_LOGS } from "@/utils/querys";
import type {
  AuditAction,
  AuditEntityTypesData,
  PlatformAuditLogsData,
  PlatformAuditRow,
} from "@/types/platform";

const TAKE = 20;

/** Cómo se nombra cada acción y con qué color. */
const ACTION_LABEL: Partial<
  Record<AuditAction, { label: string; tone: "exito" | "aviso" | "error" | "info" | "neutro" }>
> = {
  CREATE: { label: "Creó", tone: "exito" },
  UPDATE: { label: "Cambió", tone: "info" },
  DELETE: { label: "Borró", tone: "error" },
  RESTORE: { label: "Restauró", tone: "aviso" },
  LOGIN: { label: "Entró", tone: "neutro" },
  LOGOUT: { label: "Salió", tone: "neutro" },
  LOGIN_FAILED: { label: "Falló al entrar", tone: "error" },
  PASSWORD_CHANGED: { label: "Cambió clave", tone: "aviso" },
};

const ACCIONES: AuditAction[] = ["CREATE", "UPDATE", "DELETE", "LOGIN"];

/** `2026-08-16T09:20:00Z` → `16 ago, 3:20 a. m.` */
const formatDateTime = (value: string): string => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
};

/**
 * El registro de auditoría de plataforma.
 *
 * En un módulo donde se le corta el servicio a un cliente, poder responder
 * *"¿quién hizo esto y cuándo?"* no es opcional. Es solo lectura: un registro
 * que se puede editar no sirve para responder esa pregunta.
 */
const AuditView = () => {
  const [search, setSearch] = React.useState<string>("");
  const [action, setAction] = React.useState<AuditAction | "">("");
  const [entityType, setEntityType] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);
  const [detalle, setDetalle] = React.useState<PlatformAuditRow | null>(null);

  const debouncedSearch: string = useDebounce(search, 300);

  const { data: tipos } = useQuery<AuditEntityTypesData>(AUDIT_ENTITY_TYPES, {
    fetchPolicy: "cache-first",
  });

  const { data, loading, error, refetch } = useQuery<PlatformAuditLogsData>(
    PLATFORM_AUDIT_LOGS,
    {
      variables: {
        page,
        take: TAKE,
        search: debouncedSearch || undefined,
        action: action || undefined,
        entityType: entityType || undefined,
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

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-end gap-3 border-b border-borde px-5 py-4">
          <div className="min-w-[220px] flex-1 space-y-1.5">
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

          <div className="w-[160px]">
            <Select
              label="Acción"
              placeholder="Todas"
              value={action}
              onChange={(e) =>
                reset(() => setAction(e.target.value as AuditAction | ""))
              }
              options={ACCIONES.map((a) => ({
                value: a,
                label: ACTION_LABEL[a]?.label ?? a,
              }))}
            />
          </div>

          <div className="w-[200px]">
            <Select
              label="Sobre"
              placeholder="Todo"
              value={entityType}
              onChange={(e) => reset(() => setEntityType(e.target.value))}
              options={(tipos?.auditEntityTypes ?? []).map((t: string) => ({
                value: t,
                label: t,
              }))}
            />
          </div>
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
            {debouncedSearch || action || entityType
              ? "Nada coincide con esos filtros."
              : "Todavía no hay nada registrado."}
          </EmptyNote>
        ) : (
          <>
            <ul className="divide-y divide-borde">
              {rows.map((row: PlatformAuditRow) => {
                const accion = ACTION_LABEL[row.action] ?? {
                  label: row.action,
                  tone: "neutro" as const,
                };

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
                          {row.userName ?? "Sistema"}
                          {row.storeName ? ` · ${row.storeName}` : ""}
                          {row.changeCount > 0
                            ? ` · ${row.changeCount} ${row.changeCount === 1 ? "campo" : "campos"}`
                            : ""}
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
