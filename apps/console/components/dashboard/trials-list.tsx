import Link from "next/link";

import type { TrialEndingRow, TrialSummary } from "@/types/dashboard";

/** Ventana en días. Una semana es lo que se alcanza a atender. */
export const TRIALS_WINDOW_DAYS = 7;

/**
 * Encabezado de la sección. Exportado porque lo usan el bloque real y la página
 * de captura de `/bones`: si divergen, el skeleton sale con una cabecera de otra
 * altura y queda corrido.
 */
export const trialsSection = (summary?: TrialSummary) => ({
  title: "Pruebas por vencer",
  description:
    summary && summary.expired > 0
      ? `${summary.active} en prueba · ${summary.expired} ya vencidas sin convertir`
      : summary
        ? `${summary.active} en prueba`
        : undefined,
  href: "/tiendas",
  hrefLabel: "Ver tiendas",
});

const dayLabel = (days: number): string => {
  if (days < 0) return `Venció hace ${Math.abs(days)} d`;
  if (days === 0) return "Vence hoy";
  if (days === 1) return "Vence mañana";
  return `Faltan ${days} d`;
};

/** Rojo si ya venció o vence hoy; ámbar si queda poco. */
const dayTone = (days: number): string => {
  if (days <= 0) return "bg-error/10 text-error";
  if (days <= 2) return "bg-aviso/15 text-aviso";
  return "bg-superficie-2 text-tenue";
};

interface Props {
  rows: TrialEndingRow[];
  /** Ver la nota de `prefetch` en `StatCard`: solo lo apagan los fixtures. */
  prefetch?: boolean;
}

/**
 * La lista, separada de la consulta que la alimenta, para que el fixture de
 * Boneyard capture su geometría real. Ver docs/skeletons.md.
 */
const TrialsList = ({ rows, prefetch }: Props) => {
  return (
    <ul className="divide-y divide-borde">
      {rows.map((row: TrialEndingRow) => (
        <li key={row.storeUuid}>
          <Link
            href={`/tiendas/${row.storeUuid}`}
            prefetch={prefetch}
            className="flex items-center justify-between gap-4 py-2.5 transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-texto">
                {row.storeName}
              </span>
              <span className="block text-xs text-tenue">{row.planName}</span>
            </span>

            <span
              className={`cifra shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${dayTone(
                row.daysLeft,
              )}`}
            >
              {dayLabel(row.daysLeft)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default TrialsList;
