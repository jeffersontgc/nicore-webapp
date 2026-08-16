"use client";

import { useQuery } from "@apollo/client/react";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import { PLATFORM_AUDIT_LOG } from "@/utils/querys";
import type { AuditChangeRow, PlatformAuditLogData } from "@/types/platform";

interface Props {
  uuid: string;
  onClose: () => void;
}

/**
 * El detalle de una entrada, con su diff campo a campo.
 *
 * El diff es lo que convierte "cambió la suscripción" en algo verificable:
 * sin el valor anterior, el registro dice que algo pasó pero no desde qué.
 */
const AuditDetailDialog = ({ uuid, onClose }: Props) => {
  const { data, loading, error } = useQuery<PlatformAuditLogData>(
    PLATFORM_AUDIT_LOG,
    { variables: { uuid } },
  );

  const log = data?.platformAuditLog;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auditoria-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo/40 p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-modal border border-borde bg-superficie shadow-lg">
        <header className="border-b border-borde px-5 py-4">
          <h2
            id="auditoria-titulo"
            className="text-sm font-semibold tracking-tight text-texto"
          >
            {log?.description ?? "Detalle del registro"}
          </h2>
          <p className="text-xs text-tenue">
            {log
              ? `${log.userName ?? "Sistema"} · ${log.entityType}${log.storeName ? ` · ${log.storeName}` : ""}`
              : "Cargando…"}
          </p>
        </header>

        <div className="px-5 py-4">
          {error ? (
            <ErrorNote message={error.message} />
          ) : loading && !log ? (
            <Loader label="Cargando…" />
          ) : !log ? null : (
            <>
              <dl className="mb-4 grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-tenue uppercase">Cuándo</dt>
                  <dd className="cifra text-texto">
                    {new Date(log.createdAt).toLocaleString("es-NI")}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-tenue uppercase">Quién</dt>
                  <dd className="text-texto">
                    {log.userEmail ?? log.userName ?? "Sistema"}
                  </dd>
                </div>
                {log.entityId ? (
                  <div>
                    <dt className="font-semibold text-tenue uppercase">
                      Identificador
                    </dt>
                    <dd className="cifra break-all text-texto">{log.entityId}</dd>
                  </div>
                ) : null}
                {log.ipAddress ? (
                  <div>
                    <dt className="font-semibold text-tenue uppercase">Desde</dt>
                    <dd className="cifra text-texto">{log.ipAddress}</dd>
                  </div>
                ) : null}
              </dl>

              {log.changes.length === 0 ? (
                <p className="text-xs text-tenue">
                  Sin diff: la acción no registró cambios campo a campo.
                </p>
              ) : (
                <div className="overflow-hidden rounded-campo border border-borde">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-borde bg-superficie-2 text-left">
                        <th className="px-3 py-2 font-semibold text-tenue">Campo</th>
                        <th className="px-3 py-2 font-semibold text-tenue">Antes</th>
                        <th className="px-3 py-2 font-semibold text-tenue">Después</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borde">
                      {log.changes.map((c: AuditChangeRow) => (
                        <tr key={c.fieldName}>
                          <td className="px-3 py-2 font-medium text-texto">
                            {c.fieldName}
                          </td>
                          <td className="px-3 py-2 text-tenue line-through">
                            {c.oldValue ?? "—"}
                          </td>
                          <td className="px-3 py-2 text-texto">
                            {c.newValue ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        <footer className="flex justify-end border-t border-borde px-5 py-4">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cerrar
          </Button>
        </footer>
      </div>
    </div>
  );
};

export default AuditDetailDialog;
