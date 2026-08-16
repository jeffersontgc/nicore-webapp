"use client";

import { useQuery } from "@apollo/client/react";
import { ArrowRight, Minus, Plus } from "lucide-react";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Modal from "@/components/ui/modal";
import StatusChip from "@/components/ui/status-chip";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTOR_LABEL,
  formatDateTime,
} from "@/lib/audit-labels";
import { PLATFORM_AUDIT_LOG } from "@/utils/querys";
import type {
  AuditActorType,
  AuditChangeRow,
  PlatformAuditLogData,
} from "@/types/platform";

interface Props {
  uuid: string;
  onClose: () => void;
}

interface DatoProps {
  label: string;
  children: React.ReactNode;
  /** Ocupa la fila entera. Para valores largos que no deben partirse. */
  wide?: boolean;
  /** Cifras, identificadores y fechas: ancho fijo por dígito. */
  mono?: boolean;
}

const Dato = ({ label, children, wide = false, mono = false }: DatoProps) => {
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
 * El detalle de una entrada de auditoría.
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
  const { data, loading, error } = useQuery<PlatformAuditLogData>(
    PLATFORM_AUDIT_LOG,
    { variables: { uuid } },
  );

  const log = data?.platformAuditLog;
  const accion = log ? AUDIT_ACTION_LABEL[log.action] : null;

  const contexto: string[] = log
    ? [log.entityType, log.storeName, log.branchName].filter(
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
      subtitle={log ? contexto.join(" · ") : "Cargando…"}
      footer={
        <Button variant="secondary" type="button" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {error ? (
        <ErrorNote message={error.message} />
      ) : loading && !log ? (
        <Loader label="Cargando…" />
      ) : !log ? null : (
        <div className="space-y-6">
          {/* 1. Qué cambió — es a lo que se viene. */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-texto">
              Qué cambió
            </h3>

            {log.changes.length === 0 ? (
              <p className="rounded-campo border border-borde bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
                Esta acción no registró cambios campo a campo. Lo que pasó está
                en la descripción de arriba.
              </p>
            ) : (
              <ul className="space-y-2">
                {log.changes.map((c: AuditChangeRow) => (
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
              <Dato label="Persona">
                {log.userEmail ??
                  log.userName ??
                  AUDIT_ACTOR_LABEL[log.actorType as AuditActorType] ??
                  "Sistema"}
              </Dato>
              <Dato label="Cuándo" mono>
                {formatDateTime(log.createdAt)}
              </Dato>
              {log.storeName ? (
                <Dato label="Tienda">{log.storeName}</Dato>
              ) : null}
              {log.branchName ? (
                <Dato label="Sucursal">{log.branchName}</Dato>
              ) : null}
            </dl>
          </section>

          {/* 3. El rastro técnico. Va al final y en tenue: solo hace falta
                cuando algo no cuadra y hay que cruzarlo con el log. */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-tenue">
              Rastro técnico
            </h3>
            <dl className="grid gap-4 rounded-campo bg-superficie-2 px-4 py-3 sm:grid-cols-2">
              <Dato label="Sobre" mono>
                {log.entityType}
              </Dato>
              <Dato label="Desde" mono>
                {log.ipAddress ?? "—"}
              </Dato>
              {log.entityId ? (
                <Dato label="Identificador" mono wide>
                  {log.entityId}
                </Dato>
              ) : null}
              {log.requestId ? (
                <Dato label="Petición" mono wide>
                  {log.requestId}
                </Dato>
              ) : null}
              {log.userAgent ? (
                <Dato label="Cliente" wide>
                  {log.userAgent}
                </Dato>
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
