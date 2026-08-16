"use client";

import { useQuery } from "@apollo/client/react";
import { Skeleton } from "boneyard-js/react";

import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Section from "@/components/ui/section";
import TrialsList, {
  TRIALS_WINDOW_DAYS,
  trialsSection,
} from "@/components/dashboard/trials-list";
import { TrialsFixture } from "@/components/dashboard/fixtures";
import { CONSOLE_TRIALS_ENDING } from "@/utils/querys";
import type {
  ConsoleTrialsEndingData,
  TrialEndingRow,
  TrialSummary,
} from "@/types/dashboard";

interface Props {
  /** Llega del overview, que puede no haber respondido todavía. */
  summary?: TrialSummary;
}

/**
 * Trials por vencer: la lista accionable del panel.
 *
 * Es la única sección que existe para *hacer algo* —llamar antes de que se
 * venza— así que va ordenada por urgencia y con el nombre de la tienda visible,
 * no escondido detrás de un contador.
 *
 * Consulta por su cuenta, así que tiene su propio skeleton: es una unidad de
 * carga distinta de la portada y de la evolución.
 */
const TrialsBlock = ({ summary }: Props) => {
  const { data, loading, error, refetch } = useQuery<ConsoleTrialsEndingData>(
    CONSOLE_TRIALS_ENDING,
    { variables: { days: TRIALS_WINDOW_DAYS }, fetchPolicy: "cache-and-network" },
  );

  const rows: TrialEndingRow[] = data?.consoleTrialsEnding ?? [];

  return (
    <Section {...trialsSection(summary)}>
      {error && !data ? (
        <ErrorNote
          message={`No se pudieron cargar las pruebas. ${error.message}`}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton
          name="console-trials"
          loading={loading && !data}
          fixture={<TrialsFixture />}
          select="viewport"
          fallback={<Loader label="Buscando pruebas…" />}
          transition
        >
          {/* El fixture mientras no hay datos: da la altura que el overlay de
              bones necesita. Ver la nota en `dashboard-view.tsx`. */}
          {!data ? (
            <TrialsFixture />
          ) : rows.length === 0 ? (
            <EmptyNote>
              Ninguna prueba vence en los próximos {TRIALS_WINDOW_DAYS} días.
            </EmptyNote>
          ) : (
            <TrialsList rows={rows} />
          )}
        </Skeleton>
      )}
    </Section>
  );
};

export default TrialsBlock;
