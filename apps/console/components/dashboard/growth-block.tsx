"use client";

import { useQuery } from "@apollo/client/react";
import { Skeleton } from "boneyard-js/react";

import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Section from "@/components/ui/section";
import GrowthChart, {
  GROWTH_MONTHS,
  GROWTH_SECTION,
} from "@/components/dashboard/growth-chart";
import { GrowthFixture } from "@/components/dashboard/fixtures";
import { CONSOLE_GROWTH } from "@/utils/querys";
import type { ConsoleGrowthData, GrowthPoint } from "@/types/dashboard";

/**
 * Evolución de los últimos doce meses.
 *
 * Tiene su propia consulta y por eso su propio skeleton: la serie tarda más que
 * la portada, y hacerlas esperar juntas retrasa los cuatro números que son lo
 * primero que se mira.
 */
const GrowthBlock = () => {
  const { data, loading, error, refetch } = useQuery<ConsoleGrowthData>(
    CONSOLE_GROWTH,
    { variables: { months: GROWTH_MONTHS }, fetchPolicy: "cache-and-network" },
  );

  const points: GrowthPoint[] = data?.consoleGrowth.points ?? [];

  return (
    <Section {...GROWTH_SECTION}>
      {error && !data ? (
        <ErrorNote
          message={`No se pudo cargar la evolución. ${error.message}`}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton
          name="console-growth"
          loading={loading && !data}
          fixture={<GrowthFixture />}
          select="viewport"
          fallback={<Loader label="Cargando la serie…" />}
          transition
        >
          {/* El fixture mientras no hay datos: da la altura que el overlay de
              bones necesita. Ver la nota en `dashboard-view.tsx`. */}
          {points.length > 0 ? <GrowthChart points={points} /> : <GrowthFixture />}
        </Skeleton>
      )}
    </Section>
  );
};

export default GrowthBlock;
