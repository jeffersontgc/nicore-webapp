import Money from "@/components/ui/money";
import type { GrowthPoint } from "@/types/dashboard";

/** Meses que pide el bloque. Vive aquí porque el pie del gráfico lo nombra. */
export const GROWTH_MONTHS = 12;

/**
 * Encabezado de la sección. Exportado porque lo usan dos sitios —el bloque real
 * y la página de captura de `/bones`— y si divergen, el skeleton se genera con
 * una cabecera de otra altura y queda corrido.
 */
export const GROWTH_SECTION = {
  title: "Evolución",
  description: `Cobrado en los últimos ${GROWTH_MONTHS} meses`,
  href: "/reportes",
} as const;

const MONTH_LABEL = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

/** `2026-08` → `ago`. Se corta a tres letras: doce etiquetas no caben enteras. */
const shortMonth = (month: string): string => {
  const index: number = Number(month.slice(5, 7)) - 1;
  return MONTH_LABEL[index] ?? month;
};

interface Props {
  points: GrowthPoint[];
}

/**
 * Las barras y su pie, separados de la consulta.
 *
 * Igual que `DashboardContent`: el fixture de Boneyard pinta este mismo
 * componente para que el CLI capture la geometría real. Ver docs/skeletons.md.
 *
 * Dibujado con divs y no con una librería de gráficos: son doce barras y meter
 * recharts costaría más kilobytes que todo el panel junto.
 *
 * Los meses sin actividad llegan en cero desde el backend y **se dibujan
 * igual**. Si se filtraran, el gráfico sugeriría una continuidad que no existió.
 */
const GrowthChart = ({ points }: Props) => {
  const peak: number = Math.max(1, ...points.map((p) => p.collected));
  const totalCollected: number = points.reduce((a, p) => a + p.collected, 0);

  return (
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
  );
};

export default GrowthChart;
