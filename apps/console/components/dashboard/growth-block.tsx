"use client";

import { useQuery } from "@apollo/client/react";

import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import { CONSOLE_GROWTH } from "@/utils/querys";
import type { ConsoleGrowthData, GrowthPoint } from "@/types/dashboard";

const MONTHS = 12;

const MONTH_LABEL = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

/** `2026-08` → `ago`. Se corta a tres letras: doce etiquetas no caben enteras. */
const shortMonth = (month: string): string => {
  const index: number = Number(month.slice(5, 7)) - 1;
  return MONTH_LABEL[index] ?? month;
};

/**
 * Evolución de los últimos doce meses.
 *
 * Dibujado con divs y no con una librería de gráficos: son doce barras y meter
 * recharts costaría más kilobytes que todo el panel junto.
 *
 * Los meses sin actividad llegan en cero desde el backend y **se dibujan
 * igual**. Si se filtraran, el gráfico sugeriría una continuidad que no existió.
 */
const GrowthBlock = () => {
  const { data, loading, error, refetch } = useQuery<ConsoleGrowthData>(
    CONSOLE_GROWTH,
    { variables: { months: MONTHS }, fetchPolicy: "cache-and-network" },
  );

  const points: GrowthPoint[] = data?.consoleGrowth.points ?? [];
  const peak: number = Math.max(1, ...points.map((p) => p.collected));
  const totalCollected: number = points.reduce((a, p) => a + p.collected, 0);

  return (
    <Section
      title="Evolución"
      description={`Cobrado en los últimos ${MONTHS} meses`}
      href="/reportes"
    >
      {loading && !data ? <Loader label="Cargando la serie…" /> : null}

      {error && !data ? (
        <ErrorNote
          message={`No se pudo cargar la evolución. ${error.message}`}
          onRetry={() => void refetch()}
        />
      ) : null}

      {points.length > 0 ? (
        <>
          <p className="mb-4 text-2xl font-bold tracking-tight text-texto">
            <Money amount={totalCollected} compact />
          </p>

          <div className="flex h-32 items-end gap-1.5">
            {points.map((point: GrowthPoint) => {
              const height: number = (point.collected / peak) * 100;

              return (
                <div
                  key={point.month}
                  className="group flex min-w-0 flex-1 flex-col items-center gap-1.5"
                >
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-sm transition-colors ${
                        point.collected > 0
                          ? "bg-violeta group-hover:bg-violeta-hondo"
                          : "bg-borde"
                      }`}
                      // Mínimo visible para que un mes en cero se vea como
                      // un mes que existió y no como un hueco.
                      style={{ height: `${Math.max(height, 2)}%` }}
                      title={`${point.month}: C$ ${point.collected.toLocaleString("es-NI")}`}
                    />
                  </div>
                  <span className="truncate text-[10px] text-tenue">
                    {shortMonth(point.month)}
                  </span>
                </div>
              );
            })}
          </div>

          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-borde pt-3 text-xs">
            <div className="flex gap-1.5">
              <dt className="text-tenue">Altas:</dt>
              <dd className="cifra font-semibold text-exito">
                {points.reduce((a, p) => a + p.newStores, 0)}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-tenue">Bajas:</dt>
              <dd className="cifra font-semibold text-error">
                {points.reduce((a, p) => a + p.churnedStores, 0)}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-tenue">Emitido:</dt>
              <dd className="cifra font-semibold text-texto">
                <Money amount={points.reduce((a, p) => a + p.charged, 0)} compact />
              </dd>
            </div>
          </dl>
        </>
      ) : null}
    </Section>
  );
};

export default GrowthBlock;
