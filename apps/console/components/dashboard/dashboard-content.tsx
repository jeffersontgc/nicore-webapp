import { Building2, HandCoins, TrendingUp, TriangleAlert } from "lucide-react";

import Money from "@/components/ui/money";
import StatCard from "@/components/ui/stat-card";
import CollectionsBlock from "@/components/dashboard/collections-block";
import PortfolioBlock from "@/components/dashboard/portfolio-block";
import type { ConsoleOverview } from "@/types/dashboard";

interface Props {
  overview: ConsoleOverview;
  /**
   * Solo lo apaga el fixture de Boneyard. El prefetch de una ruta protegida
   * devuelve el 307 del proxy y el router lo sigue, así que la página de
   * captura acababa en `/login`. Ver docs/skeletons.md.
   */
  prefetch?: boolean;
}

/**
 * El cuerpo del panel, separado de la consulta que lo alimenta.
 *
 * Existe para que el fixture de Boneyard pinte **este mismo componente** con
 * datos de mentira: así la geometría que captura el CLI es la de verdad por
 * construcción. Un fixture con su propio maquetado se desincroniza en cuanto
 * alguien mueve una tarjeta, y el skeleton empieza a mentir sin que nadie lo
 * note. Ver docs/skeletons.md.
 */
const DashboardContent = ({ overview, prefetch }: Props) => {
  const { portfolio, collections, overdue, monthlyRecurring } = overview;

  const activeClients: number =
    portfolio.trial + portfolio.active + portfolio.overdue;

  return (
    // El espaciado va aquí y no se hereda del contenedor de página: al quedar
    // envuelto por el `<Skeleton>`, estos grids dejaron de ser hijos directos
    // del `space-y-6` de la página y las tarjetas se pegaban con el bloque de
    // abajo. Lo lleva el componente para que valga también en el fixture.
    <div className="space-y-6">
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
          prefetch={prefetch}
        />

        <StatCard
          label="Recurrente mensual"
          value={<Money amount={monthlyRecurring} compact />}
          hint="Lo pactado con las tiendas vigentes"
          icon={TrendingUp}
          href="/planes"
          prefetch={prefetch}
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
          prefetch={prefetch}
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
          prefetch={prefetch}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CollectionsBlock collections={collections} />
        <PortfolioBlock portfolio={portfolio} />
      </div>
    </div>
  );
};

export default DashboardContent;
