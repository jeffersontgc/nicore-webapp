"use client";

import React from "react";
import { fetchReportSummary, type ReportFilters } from "@nicore/data";
import {
  Banknote,
  HandCoins,
  Info,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";

import BarChart, { type BarPoint } from "@/components/ui/bar-chart";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import ReportState from "@/components/reports/report-state";
import useReport from "@/hooks/useReport";
import {
  currencySymbol,
  formatPercent,
  formatQuantity,
  longDay,
  shortDay,
} from "@/lib/report-labels";

interface Props {
  filters: ReportFilters;
  isActive: boolean;
}

/** Con más de dos semanas no caben todas las etiquetas del eje. */
const labelEvery = (days: number): number => (days > 16 ? 3 : days > 10 ? 2 : 1);

/**
 * Portada de los reportes.
 *
 * **Vendido y cobrado van separados, siempre.** No tienen por qué coincidir: un
 * día puede cerrar con C$5.000 vendidos y C$3.000 en caja porque C$2.000 se
 * fiaron, y al día siguiente entrar C$800 de abonos que no son venta de ese
 * día. Con un solo número el dueño lo lee mal. Ver `pos-be/docs/sales-history.md`.
 */
const SummaryTab = ({ filters, isActive }: Props) => {
  const query = useReport(
    `summary:${JSON.stringify(filters)}`,
    () => fetchReportSummary(filters),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.period.currencyCode ?? "NIO");

  const points: BarPoint[] = React.useMemo(
    () =>
      (data?.daily ?? []).map((point) => ({
        key: point.day,
        label: shortDay(point.day),
        value: point.sold,
        caption: `${longDay(point.day)}: ${currency} ${point.sold.toLocaleString(
          "es-NI",
          { minimumFractionDigits: 2, maximumFractionDigits: 2 },
        )} en ${point.saleCount} ${point.saleCount === 1 ? "venta" : "ventas"}`,
      })),
    [data, currency],
  );

  return (
    <ReportState
      isLoading={query.isLoading}
      error={query.error}
      onRetry={query.reload}
      isReady={Boolean(data)}
      skeletonRows={4}
    >
      {data ? (
        <>
          <StatGrid columns={3}>
            <StatCard
              bare
              label="Vendido"
              icon={Receipt}
              value={<Money amount={data.sales.netSold} currency={currency} />}
              hint={
                data.sales.returned > 0
                  ? `Bruto ${currency} ${data.sales.sold.toLocaleString("es-NI")} · devuelto ${currency} ${data.sales.returned.toLocaleString("es-NI")}`
                  : `${data.sales.saleCount} ${data.sales.saleCount === 1 ? "venta" : "ventas"}`
              }
            />

            <StatCard
              bare
              label="Entró en caja"
              icon={Banknote}
              value={<Money amount={data.sales.collected} currency={currency} />}
              hint="Pagado en el mostrador + abonos − devoluciones"
            />

            <StatCard
              bare
              label="Quedó fiado"
              icon={HandCoins}
              value={<Money amount={data.sales.credited} currency={currency} />}
              tone={data.sales.credited > 0 ? "warning" : "neutral"}
              hint={
                data.sales.creditPayments > 0
                  ? `Abonaron ${currency} ${data.sales.creditPayments.toLocaleString("es-NI")}`
                  : "Nadie abonó en el período"
              }
            />

            <StatCard
              bare
              label="Utilidad bruta"
              icon={TrendingUp}
              value={<Money amount={data.profit.profit} currency={currency} />}
              tone={data.profit.profit >= 0 ? "success" : "danger"}
              hint={`Margen ${formatPercent(data.profit.margin)}`}
            />

            <StatCard
              bare
              label="Gastos"
              icon={Wallet}
              value={<Money amount={data.expenses} currency={currency} />}
              hint="Sin contar la mercadería comprada"
            />

            <StatCard
              bare
              label="Resultado"
              value={
                <Money amount={data.operatingResult} currency={currency} />
              }
              tone={data.operatingResult >= 0 ? "success" : "danger"}
              hint="Utilidad bruta − gastos. Aproximado"
            />
          </StatGrid>

          {/* El costo faltante infla la utilidad, y callarlo la vuelve mentira. */}
          {data.profit.linesWithoutCost > 0 ? (
            <p className="flex items-start gap-2.5 rounded-tarjeta border border-aviso/30 bg-aviso-suave px-4 py-3 text-sm text-aviso-texto">
              <Info size={17} aria-hidden="true" className="mt-px shrink-0" />
              <span>
                {data.profit.linesWithoutCost} de {data.profit.totalLines}{" "}
                líneas vendidas no tienen costo guardado, así que entran en cero:{" "}
                <strong>la utilidad de arriba está más alta de lo que es.</strong>{" "}
                Poné el costo de esos productos en el catálogo.
              </span>
            </p>
          ) : null}

          <Section
            title="Día a día"
            description="Vendido por día. Los días cerrados aparecen en cero, no desaparecen."
            aside={
              <p className="text-right">
                <span className="block text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                  Ticket promedio
                </span>
                <span className="text-[15px] font-semibold text-texto">
                  <Money
                    amount={data.sales.averageTicket}
                    currency={currency}
                  />
                </span>
              </p>
            }
          >
            <BarChart
              points={points}
              title="Vendido por día"
              labelEvery={labelEvery(points.length)}
            />
          </Section>

          <Section
            title="Cómo se compone"
            description="Los números de arriba, abiertos."
          >
            <dl className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              <Line
                term="Subtotal"
                value={<Money amount={data.sales.subtotal} currency={currency} />}
              />
              <Line
                term="Descuentos"
                value={
                  <Money amount={data.sales.discountTotal} currency={currency} />
                }
              />
              {/* El impuesto solo se pinta si la tienda lo traslada: una línea
                  "IVA: C$0.00" en una pulpería de cuota fija parece un fallo
                  del sistema. Ver pos-be/docs/taxes.md. */}
              {data.period.taxEnabled ? (
                <Line
                  term="Impuesto"
                  value={
                    <Money amount={data.sales.taxTotal} currency={currency} />
                  }
                />
              ) : null}
              <Line
                term="Pagado en el mostrador"
                value={
                  <Money amount={data.sales.paidOnSale} currency={currency} />
                }
              />
              <Line
                term="Abonos a fiado"
                value={
                  <Money
                    amount={data.sales.creditPayments}
                    currency={currency}
                  />
                }
              />
              <Line
                term="Devoluciones"
                value={
                  <Money amount={data.sales.returned} currency={currency} />
                }
              />
              <Line
                term="Ingreso sin impuesto"
                value={
                  <Money amount={data.profit.revenue} currency={currency} />
                }
              />
              <Line
                term="Costo de lo vendido"
                value={<Money amount={data.profit.cost} currency={currency} />}
              />
              <Line
                term="Unidades vendidas"
                value={
                  <span className="cifra">
                    {formatQuantity(data.sales.itemQuantity)}
                  </span>
                }
              />
              <Line
                term="Ventas anuladas"
                value={
                  <span className="cifra">{data.sales.cancelledCount}</span>
                }
                hint="Se muestran pero no suman"
              />
              <Line
                term="Devoluciones registradas"
                value={<span className="cifra">{data.sales.returnCount}</span>}
              />
            </dl>
          </Section>
        </>
      ) : null}
    </ReportState>
  );
};

interface LineProps {
  term: string;
  value: React.ReactNode;
  hint?: string;
}

const Line = ({ term, value, hint }: LineProps) => {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-borde/60 pb-2 last:border-0">
      <dt className="text-sm text-tenue">
        {term}
        {hint ? (
          <span className="ml-1.5 text-xs text-tenue/70">({hint})</span>
        ) : null}
      </dt>
      <dd className="text-sm font-semibold text-texto">{value}</dd>
    </div>
  );
};

export default SummaryTab;
