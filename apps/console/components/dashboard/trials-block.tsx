"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";

import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Section from "@/components/ui/section";
import { CONSOLE_TRIALS_ENDING } from "@/utils/querys";
import type {
  ConsoleTrialsEndingData,
  TrialEndingRow,
  TrialSummary,
} from "@/types/dashboard";

interface Props {
  summary: TrialSummary;
}

/** Ventana en días. Una semana es lo que se alcanza a atender. */
const WINDOW_DAYS = 7;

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

/**
 * Trials por vencer: la lista accionable del panel.
 *
 * Es la única sección que existe para *hacer algo* —llamar antes de que se
 * venza— así que va ordenada por urgencia y con el nombre de la tienda visible,
 * no escondido detrás de un contador.
 */
const TrialsBlock = ({ summary }: Props) => {
  const { data, loading, error, refetch } = useQuery<ConsoleTrialsEndingData>(
    CONSOLE_TRIALS_ENDING,
    { variables: { days: WINDOW_DAYS }, fetchPolicy: "cache-and-network" },
  );

  const rows: TrialEndingRow[] = data?.consoleTrialsEnding ?? [];

  return (
    <Section
      title="Pruebas por vencer"
      description={
        summary.expired > 0
          ? `${summary.active} en prueba · ${summary.expired} ya vencidas sin convertir`
          : `${summary.active} en prueba`
      }
      href="/tiendas"
      hrefLabel="Ver tiendas"
    >
      {loading && !data ? <Loader label="Buscando pruebas…" /> : null}

      {error && !data ? (
        <ErrorNote
          message={`No se pudieron cargar las pruebas. ${error.message}`}
          onRetry={() => void refetch()}
        />
      ) : null}

      {data && rows.length === 0 ? (
        <EmptyNote>
          Ninguna prueba vence en los próximos {WINDOW_DAYS} días.
        </EmptyNote>
      ) : null}

      {rows.length > 0 ? (
        <ul className="divide-y divide-borde">
          {rows.map((row: TrialEndingRow) => (
            <li key={row.storeUuid}>
              <Link
                href={`/tiendas/${row.storeUuid}`}
                className="flex items-center justify-between gap-4 py-2.5 transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-texto">
                    {row.storeName}
                  </span>
                  <span className="block text-xs text-tenue">
                    {row.planName}
                  </span>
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
      ) : null}
    </Section>
  );
};

export default TrialsBlock;
