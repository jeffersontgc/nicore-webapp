"use client";

import { useQuery } from "@apollo/client/react";

import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import GrowthBlock from "@/components/dashboard/growth-block";
import { SUBSCRIPTION_LABEL } from "@/lib/store-labels";
import { CONSOLE_PORTFOLIO } from "@/utils/querys";
import type { ConsolePortfolioData } from "@/types/dashboard";

interface CorteProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

const Corte = ({ title, description, children }: CorteProps) => {
  return (
    <Card>
      <header className="border-b border-borde px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight text-texto">
          {title}
        </h2>
        <p className="text-xs text-tenue">{description}</p>
      </header>
      <div className="px-5 py-4">{children}</div>
    </Card>
  );
};

interface FilaProps {
  label: string;
  count: number;
  total: number;
  value?: number;
}

/**
 * Una fila de un corte, con su barra de proporción.
 *
 * La barra es sobre el total de la cartera, no sobre el máximo de la lista:
 * escalar al máximo hace que el primero siempre llene la barra y sugiere que
 * es todo, aunque sea el 20 %.
 */
const Fila = ({ label, count, total, value }: FilaProps) => {
  const pct: number = total > 0 ? (count / total) * 100 : 0;

  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-texto">{label}</span>
        <span className="flex shrink-0 items-center gap-3">
          {value !== undefined ? (
            <span className="text-xs text-tenue">
              <Money amount={value} compact />
            </span>
          ) : null}
          <span className="cifra w-8 text-right font-semibold text-texto">
            {count}
          </span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-superficie-2">
        <div
          className="h-full rounded-full bg-violeta"
          style={{ width: `${Math.max(pct, 1)}%` }}
        />
      </div>
    </li>
  );
};

/**
 * Reportes de plataforma.
 *
 * Los tres cortes salen de `consolePortfolio` y **son la misma población**: sus
 * sumas tienen que dar el total. Es la regla que ya rige el panel
 * (`pos-be/docs/dashboards.md`), y por eso el total se toma de la respuesta y
 * no se recalcula sumando filas.
 */
const ReportsView = () => {
  const { data, loading, error, refetch } = useQuery<ConsolePortfolioData>(
    CONSOLE_PORTFOLIO,
    { fetchPolicy: "cache-and-network" },
  );

  if (error && !data) {
    return (
      <ErrorNote
        message={`No se pudieron cargar los reportes. ${error.message}`}
        onRetry={() => void refetch()}
      />
    );
  }

  if (loading && !data) return <Loader label="Cargando los reportes…" />;
  if (!data) return null;

  const p = data.consolePortfolio;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Corte
          title="Cartera por estado"
          description={`${p.total} tiendas en total`}
        >
          <ul className="divide-y divide-borde">
            {p.byStatus.map((s) => (
              <Fila
                key={s.status}
                label={SUBSCRIPTION_LABEL[s.status].label}
                count={s.storeCount}
                total={p.total}
                value={s.monthlyValue}
              />
            ))}
          </ul>
        </Corte>

        <Corte
          title="Cartera por plan"
          description="Lo pactado con las tiendas vigentes"
        >
          <ul className="divide-y divide-borde">
            {p.byPlan.map((b) => (
              <Fila
                key={b.planCode}
                label={b.planName}
                count={b.storeCount}
                total={p.total}
                value={b.monthlyValue}
              />
            ))}
          </ul>
        </Corte>
      </div>

      <Corte
        title="Cartera por giro"
        description="En qué rubros está el negocio"
      >
        <ul className="divide-y divide-borde">
          {p.byBusinessType.map((b) => (
            <Fila
              key={b.code}
              label={b.name}
              count={b.storeCount}
              total={p.total}
            />
          ))}
        </ul>
      </Corte>

      {/* Se reutiliza el bloque del panel: es la misma serie y duplicarlo daría
          dos gráficos que un día dejan de coincidir. */}
      <GrowthBlock />
    </>
  );
};

export default ReportsView;
