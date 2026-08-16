"use client";

import { useQuery } from "@apollo/client/react";
import { Building2, HandCoins, TrendingUp, TriangleAlert } from "lucide-react";

import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import StatCard from "@/components/ui/stat-card";
import CollectionsBlock from "@/components/dashboard/collections-block";
import GrowthBlock from "@/components/dashboard/growth-block";
import PortfolioBlock from "@/components/dashboard/portfolio-block";
import TrialsBlock from "@/components/dashboard/trials-block";
import { CONSOLE_OVERVIEW } from "@/utils/querys";
import type { ConsoleOverviewData } from "@/types/dashboard";

const DashboardView = () => {
  const { data, loading, error, refetch } = useQuery<ConsoleOverviewData>(
    CONSOLE_OVERVIEW,
    // El panel es "cuánto me deben hoy": servirlo de caché arriesga que se
    // registre un cobro y el número no cambie.
    { fetchPolicy: "cache-and-network" },
  );

  if (loading && !data) return <Loader label="Cargando el panel…" />;

  if (error && !data) {
    return (
      <ErrorNote
        message={`No se pudo cargar el panel. ${error.message}`}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!data) return null;

  const { portfolio, collections, overdue, trials, monthlyRecurring } =
    data.consoleOverview;

  const activeClients: number = portfolio.trial + portfolio.active + portfolio.overdue;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Tiendas activas"
          value={activeClients}
          hint={
            portfolio.newThisMonth > 0
              ? `+${portfolio.newThisMonth} este mes`
              : "Sin altas este mes"
          }
          tone={portfolio.newThisMonth > 0 ? "success" : "neutral"}
          icon={Building2}
          href="/tiendas"
        />

        <StatCard
          label="Recurrente mensual"
          value={<Money amount={monthlyRecurring} compact />}
          hint="Lo pactado con las tiendas vigentes"
          icon={TrendingUp}
          href="/planes"
        />

        <StatCard
          label="Cobrado este mes"
          value={<Money amount={collections.collected} compact />}
          hint={`${collections.paymentCount} ${
            collections.paymentCount === 1 ? "pago" : "pagos"
          } registrados`}
          tone={collections.collected > 0 ? "success" : "neutral"}
          icon={HandCoins}
          href="/recaudacion"
        />

        <StatCard
          label="En mora"
          value={<Money amount={overdue.amount} compact />}
          hint={
            overdue.storeCount > 0
              ? `${overdue.storeCount} ${
                  overdue.storeCount === 1 ? "tienda" : "tiendas"
                } · hasta ${overdue.oldestDays} días`
              : "Nadie debe"
          }
          tone={overdue.storeCount > 0 ? "danger" : "success"}
          icon={TriangleAlert}
          href="/mora"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CollectionsBlock collections={collections} />
        <PortfolioBlock portfolio={portfolio} />
      </div>

      <TrialsBlock summary={trials} />
      <GrowthBlock />
    </>
  );
};

export default DashboardView;
