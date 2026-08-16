"use client";

import React from "react";
import { fetchAuditLog } from "@nicore/data";
import { ArrowRight, Minus, Plus, TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import StatusChip from "@/components/ui/status-chip";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTOR_LABEL,
  formatDateTime,
} from "@/lib/audit-labels";
import type { AuditActorType, AuditChange, AuditDetail } from "@/types/audit";

interface Props {
  uuid: string;
  onClose: () => void;
}

interface FactProps {
  label: string;
  children: React.ReactNode;
  /** Ocupa la fila entera. Para valores largos que no deben partirse. */
  wide?: boolean;
  /** Cifras, identificadores y fechas: ancho fijo por dígito. */
  mono?: boolean;
}

const Fact = ({ label, children, wide = false, mono = false }: FactProps) => {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
        {label}
      </dt>
      <dd
        className={`mt-0.5 text-sm break-words text-texto ${mono ? "cifra" : ""}`}
      >
        {children}
      </dd>
    </div>
  );
};

/**
 * El detalle de una entrada de la auditoría de la tienda.
 *
 * Se lee en un orden concreto y por eso está partido así: **qué cambió**
 * primero, porque es a lo que se viene; **quién y cuándo** después; y el rastro
 * técnico al final, plegado visualmente, porque solo hace falta cuando algo no
 * cuadra y hay que ir al log del servidor.
 *
 * El diff usa color **y** signo. Rojo y verde solos dejan fuera a quien no los
 * distingue, y aquí lo que se lee es justamente qué se quitó y qué se puso.
 */
const AuditDetailDialog = ({ uuid, onClose }: Props) => {
  const [log, setLog] = React.useState<AuditDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    let isCurrent = true;
    fetchAuditLog<AuditDetail>(uuid)
      .then((detail) => {
        if (isCurrent) setLog(detail);
      })
      .catch((failure: unknown) => {
        if (isCurrent) {
          setError(
            failure instanceof Error
              ? failure.message
              : "No se pudo cargar el detalle.",
          );
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [uuid]);

  const accion = log ? AUDIT_ACTION_LABEL[log.action] : null;

  const context: string[] = log
    ? [log.entityType, log.storeBranch?.name].filter(
        (x): x is string => Boolean(x),
      )
    : [];

  return (
    <Modal
      size="lg"
      onClose={onClose}
      badge={
        accion ? <StatusChip tone={accion.tone} label={accion.label} /> : null
      }
      title={log?.description ?? "Detalle del registro"}
      subtitle={log ? context.join(" · ") : "Cargando…"}
      footer={
        <Button variant="secondary" type="button" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-4 py-3 text-sm font-medium text-error"
        >
          <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0" />
          {error}
        </p>
      ) : !log ? (
        <div className="space-y-3" role="status" aria-live="polite">
          <div className="h-24 animate-pulse rounded-campo bg-superficie-2" />
          <div className="h-20 animate-pulse rounded-campo bg-superficie-2" />
          <span className="sr-only">Cargando el detalle…</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Qué cambió — es a lo que se viene. */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-texto">
              Qué cambió
            </h3>

            {(log.changes ?? []).length === 0 ? (
              <p className="rounded-campo border border-borde bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
                Esta acción no registró cambios campo a campo. Lo que pasó está
                en la descripción de arriba.
              </p>
            ) : (
              <ul className="space-y-2">
                {(log.changes ?? []).map((c: AuditChange) => (
                  <li
                    key={c.fieldName}
                    className="overflow-hidden rounded-campo border border-borde"
                  >
                    <p className="border-b border-borde bg-superficie-2 px-3 py-1.5 text-xs font-semibold text-texto">
                      {c.fieldName}
                    </p>

                    <div className="grid gap-px bg-borde sm:grid-cols-[1fr_auto_1fr]">
                      <div className="flex gap-2 bg-superficie px-3 py-2.5">
                        <Minus
                          size={13}
                          aria-hidden="true"
                          className="mt-0.5 shrink-0 text-error"
                        />
                        <span className="min-w-0 text-xs break-words text-tenue">
                          {c.oldValue ?? (
                            <em className="not-italic opacity-70">vacío</em>
                          )}
                        </span>
                      </div>

                      <div className="hidden items-center justify-center bg-superficie px-2 sm:flex">
                        <ArrowRight
                          size={13}
                          aria-hidden="true"
                          className="text-tenue"
                        />
                      </div>

                      <div className="flex gap-2 bg-superficie px-3 py-2.5">
                        <Plus
                          size={13}
                          aria-hidden="true"
                          className="mt-0.5 shrink-0 text-exito"
                        />
                        <span className="min-w-0 text-xs font-medium break-words text-texto">
                          {c.newValue ?? (
                            <em className="not-italic opacity-70">vacío</em>
                          )}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 2. Quién y cuándo. */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-texto">
              Quién y cuándo
            </h3>
            <dl className="grid gap-4 rounded-campo border border-borde px-4 py-3 sm:grid-cols-2">
              <Fact label="Persona">
                {log.user
                  ? [log.user.firstname, log.user.lastname]
                      .filter(Boolean)
                      .join(" ")
                      .trim() || log.user.email
                  : (AUDIT_ACTOR_LABEL[log.actorType as AuditActorType] ??
                    "El sistema")}
              </Fact>
              <Fact label="Cuándo" mono>
                {formatDateTime(log.createdAt)}
              </Fact>
              {log.storeBranch ? (
                <Fact label="Sucursal">{log.storeBranch.name}</Fact>
              ) : null}
              <Fact label="Origen">
                {AUDIT_ACTOR_LABEL[log.actorType as AuditActorType]}
              </Fact>
            </dl>
          </section>

          {/* 3. El rastro técnico. Va al final y en tenue: solo hace falta
                cuando algo no cuadra y hay que cruzarlo con el log. */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-tenue">
              Rastro técnico
            </h3>
            <dl className="grid gap-4 rounded-campo bg-superficie-2 px-4 py-3 sm:grid-cols-2">
              <Fact label="Sobre" mono>
                {log.entityType}
              </Fact>
              <Fact label="Desde" mono>
                {log.ipAddress ?? "—"}
              </Fact>
              {log.entityId ? (
                <Fact label="Identificador" mono wide>
                  {log.entityId}
                </Fact>
              ) : null}
              {log.requestId ? (
                <Fact label="Petición" mono wide>
                  {log.requestId}
                </Fact>
              ) : null}
              {log.userAgent ? (
                <Fact label="Cliente" wide>
                  {log.userAgent}
                </Fact>
              ) : null}
            </dl>

            {log.metadata ? (
              <>
                <p className="mt-3 mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                  Datos adicionales
                </p>
                {/* JSON crudo a propósito: darle forma exigiría saber qué
                    escribió cada operación, y son libres. */}
                <pre className="cifra overflow-x-auto rounded-campo border border-borde bg-superficie-2 p-3 text-[11px] leading-relaxed text-texto">
                  {JSON.stringify(log.metadata, null, 2)}
                </pre>
              </>
            ) : null}
          </section>
        </div>
      )}
    </Modal>
  );
};

export default AuditDetailDialog;
