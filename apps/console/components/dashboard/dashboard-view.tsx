"use client";

import { useQuery } from "@apollo/client/react";
import { Skeleton } from "boneyard-js/react";

import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import DashboardContent from "@/components/dashboard/dashboard-content";
import GrowthBlock from "@/components/dashboard/growth-block";
import TrialsBlock from "@/components/dashboard/trials-block";
import { DashboardFixture } from "@/components/dashboard/fixtures";
import { CONSOLE_OVERVIEW } from "@/utils/querys";
import type { ConsoleOverviewData } from "@/types/dashboard";

const DashboardView = () => {
  const { data, loading, error, refetch } = useQuery<ConsoleOverviewData>(
    CONSOLE_OVERVIEW,
    // El panel es "cuánto me deben hoy": servirlo de caché arriesga que se
    // registre un cobro y el número no cambie.
    { fetchPolicy: "cache-and-network" },
  );

  // El error se resuelve antes que el skeleton: si la consulta falló, mostrar
  // un esqueleto animado sugiere que todavía está cargando y el usuario espera
  // un dato que no va a llegar.
  if (error && !data) {
    return (
      <ErrorNote
        message={`No se pudo cargar el panel. ${error.message}`}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <>
      <Skeleton
        name="console-overview"
        loading={loading && !data}
        fixture={<DashboardFixture />}
        // El contenedor es más angosto que la ventana por la barra lateral, así
        // que el breakpoint se elige por viewport —que es como el CLI indexa las
        // capturas—. Con 'container' se escogería el tramo equivocado.
        select="viewport"
        // Mientras no se hayan generado las bones, cae al spinner de siempre en
        // vez de dejar el panel en blanco.
        fallback={<Loader label="Cargando el panel…" />}
        transition
      >
        {/* Mientras carga van los mismos datos de mentira que midió el CLI, no
            `null`: el Skeleton no fija altura propia —la toma del contenido, que
            oculta con `visibility: hidden`— así que con un hijo vacío el
            contenedor colapsa a 0 y el overlay de bones no se ve. El fixture le
            da la altura exacta en cada breakpoint, y queda invisible. */}
        {data ? (
          <DashboardContent overview={data.consoleOverview} />
        ) : (
          <DashboardFixture />
        )}
      </Skeleton>

      {/* Cada uno consulta por su cuenta y muestra su propio skeleton: la serie
          tarda más que la portada, y hacerlas esperar juntas retrasaría los
          cuatro números que son lo primero que se mira. */}
      <TrialsBlock summary={data?.consoleOverview.trials} />
      <GrowthBlock />
    </>
  );
};

export default DashboardView;
