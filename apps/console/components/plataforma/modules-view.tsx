"use client";

import { useMutation, useQuery } from "@apollo/client/react";

import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import StatusChip from "@/components/ui/status-chip";
import { PLATFORM_MODULES, SET_MODULE_ACTIVE } from "@/utils/querys";
import type { PlatformModuleRow, PlatformModulesData } from "@/types/platform";

/**
 * El catálogo de módulos del sistema.
 *
 * `storeCount` está a la vista porque la pregunta al mirar esta tabla es
 * "¿esto lo usa alguien?": un módulo que nadie tiene encendido es candidato a
 * revisar, y ese dato no está en la tabla de módulos.
 */
const ModulesView = () => {
  const { data, loading, error, refetch } =
    useQuery<PlatformModulesData>(PLATFORM_MODULES);

  const [setActive, { loading: saving }] = useMutation(SET_MODULE_ACTIVE, {
    onCompleted: () => void refetch(),
  });

  if (error && !data) {
    return (
      <ErrorNote
        message={`No se pudieron cargar los módulos. ${error.message}`}
        onRetry={() => void refetch()}
      />
    );
  }

  if (loading && !data) return <Loader label="Cargando los módulos…" />;

  const rows = data?.platformModules ?? [];

  return (
    <Card>
      <header className="border-b border-borde px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight text-texto">
          Módulos del sistema
        </h2>
        <p className="text-xs text-tenue">
          Apagar uno lo saca de las altas nuevas; las tiendas que ya lo tienen
          lo conservan.
        </p>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-borde text-left">
              {["Módulo", "Código", "Tipo", "Tiendas", "Giros", "Estado"].map(
                (h, i) => (
                  <th
                    key={h}
                    className={`px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase ${
                      i === 3 || i === 4 ? "text-right" : ""
                    }`}
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-borde">
            {rows.map((m: PlatformModuleRow) => (
              <tr key={m.uuid} className="transition-colors hover:bg-superficie-2">
                <td className="px-5 py-3">
                  <span className="block font-medium text-texto">{m.name}</span>
                  {m.description ? (
                    <span className="text-xs text-tenue">{m.description}</span>
                  ) : null}
                </td>
                <td className="cifra px-5 py-3 text-xs text-tenue">{m.code}</td>
                <td className="px-5 py-3">
                  {m.isCore ? (
                    <StatusChip tone="info" label="Base" />
                  ) : (
                    <span className="text-xs text-tenue">Opcional</span>
                  )}
                </td>
                <td className="cifra px-5 py-3 text-right text-texto">
                  {m.storeCount}
                </td>
                <td className="cifra px-5 py-3 text-right text-tenue">
                  {m.businessTypeCount}
                </td>
                <td className="px-5 py-3">
                  {m.isCore ? (
                    // Un módulo base no se puede apagar: ofrecer el interruptor
                    // sería ofrecer una decisión que el backend va a rechazar.
                    <span className="text-xs text-tenue">Siempre activo</span>
                  ) : (
                    <label className="flex cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={m.isActive}
                        disabled={saving}
                        onChange={(e) =>
                          void setActive({
                            variables: {
                              input: {
                                code: m.code,
                                isActive: e.target.checked,
                              },
                            },
                          })
                        }
                        className="h-4 w-4 rounded-[4px] accent-violeta"
                      />
                      <span className={m.isActive ? "text-exito" : "text-tenue"}>
                        {m.isActive ? "Disponible" : "Retirado"}
                      </span>
                    </label>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export default ModulesView;
