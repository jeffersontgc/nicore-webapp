"use client";

import React from "react";
import Link from "next/link";
import { fetchAuditLogDetail, type AuditLogDetail } from "@nicore/data";
import { ChevronLeft } from "lucide-react";

import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTOR_LABEL,
  entityLabel,
  fieldLabel,
  formatDateTime,
} from "@/lib/audit-labels";
import type { AuditAction, AuditActorType } from "@/types/audit";

/** Un valor que puede venir vacío. En auditoría, «vacío» es un dato. */
const Value = ({ value }: { value: string | null | undefined }) =>
  value ? (
    <span className="text-texto">{value}</span>
  ) : (
    <span className="text-tenue italic">sin dato</span>
  );

/** Una fila de «ficha»: rótulo a la izquierda, valor a la derecha. */
const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-borde px-4 py-2.5 last:border-0">
    <span className="text-[12.5px] font-semibold tracking-[0.04em] text-tenue uppercase">
      {label}
    </span>
    <span className="min-w-0 text-right text-sm break-words">{children}</span>
  </div>
);

/**
 * Lo que decía antes y lo que dice ahora, uno debajo del otro.
 *
 * En columnas lado a lado no se pueden comparar dos textos largos —una
 * dirección, una razón social— sin ir saltando la vista. Apilados y con el
 * antes tachado, la diferencia se lee de un vistazo.
 */
const Change = ({
  field,
  before,
  after,
}: {
  field: string;
  before: string | null;
  after: string | null;
}) => (
  <li className="border-b border-borde px-4 py-3 last:border-0">
    <p className="text-[13px] font-semibold text-texto">{fieldLabel(field)}</p>
    <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
      <span className="text-tenue line-through decoration-error/60">
        {before ?? "vacío"}
      </span>
      <span aria-hidden="true" className="text-tenue">
        →
      </span>
      <b className="font-semibold text-texto">{after ?? "vacío"}</b>
    </p>
  </li>
);

/** Una fila de las dos listas de vecindad. */
const Neighbour = ({
  uuid,
  action,
  entityType,
  description,
  userName,
  createdAt,
}: {
  uuid: string;
  action: string;
  entityType: string;
  description: string | null;
  userName: string | null;
  createdAt: string;
}) => {
  const actionLabel = AUDIT_ACTION_LABEL[action as AuditAction];
  return (
    <li className="border-b border-borde last:border-0">
      <Link
        href={`/audit/${uuid}`}
        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta"
      >
        <StatusChip
          tone={actionLabel?.tone ?? "neutro"}
          label={actionLabel?.label ?? action}
        />
        <span className="min-w-0 flex-1 text-sm text-texto">
          {description ?? entityLabel(entityType)}
        </span>
        <span className="text-[12.5px] text-tenue">
          {userName ?? "—"} · {formatDateTime(createdAt)}
        </span>
      </Link>
    </li>
  );
};

/**
 * El detalle de un registro de auditoría.
 *
 * Sustituye al diálogo que había. Un diálogo servía para «ver rápido qué
 * cambió» y para poco más: no se puede enlazar, no sobrevive a una recarga y
 * no tiene sitio donde poner el contexto.
 *
 * Y el contexto es la mitad del valor. Un registro suelto dice «cambió la
 * configuración de la tienda, el 22 de agosto». Lo que trae a alguien a
 * auditoría es lo de al lado: **qué más se escribió en la misma petición**
 * —guardar una pantalla puede tocar tres tablas y en la lista se ven como tres
 * hechos sin relación— y **qué le ha pasado antes a ese mismo objeto**, que es
 * lo que convierte «cambió el impuesto» en «cambió el impuesto por tercera vez
 * este mes».
 */
const AuditLogDetailView = ({ uuid }: { uuid: string }) => {
  /**
   * Lo loaded, **junto al uuid al que pertenece**.
   *
   * Se guarda así y no en dos estados sueltos para no tener que limpiarlos
   * dentro del efecto al cambiar de registro: un `setState` síncrono en un
   * efecto encadena renders, y además deja un parpadeo en el que se ve el
   * registro anterior con la dirección del nuevo. Comparando el uuid, lo viejo
   * simplemente deja de contar.
   */
  const [loaded, setLoaded] = React.useState<{
    uuid: string;
    detail: AuditLogDetail | null;
    error: string | null;
  }>({ uuid, detail: null, error: null });

  const current = loaded.uuid === uuid ? loaded : null;
  const detail = current?.detail ?? null;
  const error = current?.error ?? null;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchAuditLogDetail(uuid)
      .then((data) => {
        if (alive) setLoaded({ uuid, detail: data, error: null });
      })
      .catch((caught: unknown) => {
        if (!alive) return;
        setLoaded({
          uuid,
          detail: null,
          error:
            caught instanceof Error
              ? caught.message
              : "No se pudo cargar el registro.",
        });
      });

    return () => {
      alive = false;
    };
  }, [uuid]);

  const action = detail
    ? AUDIT_ACTION_LABEL[detail.action as AuditAction]
    : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/audit"
          className="inline-flex items-center gap-1 text-sm font-medium text-tenue transition-colors hover:text-texto"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          Auditoría
        </Link>

        {detail ? (
          <header className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusChip
                tone={action?.tone ?? "neutro"}
                label={action?.label ?? detail.action}
              />
              <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
                {entityLabel(detail.entityType)}
              </h1>
            </div>
            <p className="text-[15px] text-tenue">
              {detail.description ?? "Sin descripción."}
            </p>
          </header>
        ) : (
          <div className="h-16 w-2/3 animate-pulse rounded-campo bg-superficie-2" />
        )}
      </div>

      {error ? <ErrorNote message={error} /> : null}

      {detail ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Quién y cuándo" flush>
              <div>
                <Field label="Quién">
                  <Value value={detail.userName} />
                  {detail.userEmail ? (
                    <span className="block text-[12.5px] text-tenue">
                      {detail.userEmail}
                    </span>
                  ) : null}
                </Field>
                <Field label="Desde dónde entró">
                  {AUDIT_ACTOR_LABEL[detail.actorType as AuditActorType] ??
                    detail.actorType}
                </Field>
                <Field label="Cuándo">
                  {/* Con segundos: en auditoría dos acciones del mismo minuto
                      son cosas distintas, y el orden entre ellas importa. */}
                  <span className="cifra">
                    {new Intl.DateTimeFormat("es-NI", {
                      dateStyle: "long",
                      timeStyle: "medium",
                    }).format(new Date(detail.createdAt))}
                  </span>
                </Field>
                <Field label="Tienda">
                  <Value value={detail.storeName} />
                </Field>
                <Field label="Sucursal">
                  <Value value={detail.branchName} />
                </Field>
              </div>
            </Section>

            <Section title="Desde qué equipo" flush>
              <div>
                <Field label="Dirección IP">
                  <span className="cifra">
                    <Value value={detail.ipAddress} />
                  </span>
                </Field>
                <Field label="Navegador">
                  <span className="text-[12.5px]">
                    <Value value={detail.userAgent} />
                  </span>
                </Field>
                <Field label="Petición">
                  <span className="cifra text-[12.5px]">
                    <Value value={detail.requestId} />
                  </span>
                </Field>
                <Field label="Sobre qué registro">
                  <span className="cifra text-[12.5px]">
                    <Value value={detail.entityId} />
                  </span>
                </Field>
                <Field label="Referencia de este registro">
                  <span className="cifra text-[12.5px]">{detail.uuid}</span>
                </Field>
              </div>
            </Section>
          </div>

          <Section
            title={
              detail.changeCount === 1
                ? "Cambió un campo"
                : `Cambiaron ${detail.changeCount} campos`
            }
            description="Lo que decía antes, tachado, y lo que dice ahora."
            flush
          >
            {detail.changes.length > 0 ? (
              <ul>
                {/* `Change` ya es un `<li>`: envolverlo en otro daba HTML
                    inválido y un error de hidratación en consola. */}
                {detail.changes.map((change) => (
                  <Change
                    key={change.fieldName}
                    field={change.fieldName}
                    before={change.oldValue}
                    after={change.newValue}
                  />
                ))}
              </ul>
            ) : (
              <p className="px-4 py-8 text-center text-sm text-tenue">
                Este registro no guarda cambios campo a campo. Pasa con las
                altas y con las acciones que no modifican datos, como entrar al
                sistema.
              </p>
            )}
          </Section>

          {detail.sameRequest.length > 0 ? (
            <Section
              title="Lo demás que pasó en el mismo momento"
              description="Se escribió todo en la misma petición: fue un solo acto, aunque en la lista salgan por separado."
              flush
            >
              <ul>
                {detail.sameRequest.map((row) => (
                  <Neighbour key={row.uuid} {...row} />
                ))}
              </ul>
            </Section>
          ) : null}

          {detail.entityHistory.length > 0 ? (
            <Section
              title={`Qué más le ha pasado a esto`}
              description={
                detail.entityTouchCount > 1
                  ? `Se ha tocado ${detail.entityTouchCount} veces en total, contando esta.`
                  : "El historial de este mismo registro."
              }
              flush
            >
              <ul>
                {detail.entityHistory.map((row) => (
                  <Neighbour key={row.uuid} {...row} />
                ))}
              </ul>
            </Section>
          ) : null}

          {detail.metadata ? (
            <Section
              title="Lo que guardó el sistema"
              description="Datos técnicos del momento. No hace falta entenderlos para leer el resto."
            >
              <pre className="cifra overflow-x-auto rounded-campo bg-superficie-2 p-3.5 text-[12px] leading-relaxed text-tenue">
                {JSON.stringify(detail.metadata, null, 2)}
              </pre>
            </Section>
          ) : null}
        </>
      ) : !error ? (
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-tarjeta bg-superficie-2" />
          <div className="h-32 animate-pulse rounded-tarjeta bg-superficie-2" />
        </div>
      ) : null}
    </div>
  );
};

export default AuditLogDetailView;
