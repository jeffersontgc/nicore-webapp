"use client";

import React from "react";
import { fetchSalesTrend, type MonthPoint } from "@nicore/data";

import BarChart, { type BarPoint } from "@/components/ui/bar-chart";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import Table, { type Column } from "@/components/ui/table";
import ReportState from "@/components/reports/report-state";
import useReport from "@/hooks/useReport";
import { currencySymbol, shortMonth } from "@/lib/report-labels";

interface Props {
  storeUuid: string;
  branchUuid?: string;
  isActive: boolean;
}

const MONTHS = 12;

/**
 * Evolución mensual.
 *
 * **No usa el período de arriba**: siempre son los últimos doce meses, porque
 * la pregunta que responde es "¿voy mejor o peor que antes?", y eso necesita
 * más de un mes por definición.
 *
 * Los meses cerrados llegan en cero y se dibujan igual: si desaparecieran, el
 * gráfico trazaría una recta entre los dos meses vecinos y sugeriría una
 * continuidad que no existió.
 */
const TrendTab = ({ storeUuid, branchUuid, isActive }: Props) => {
  const query = useReport(
    `trend:${storeUuid}:${branchUuid ?? ""}`,
    () => fetchSalesTrend({ storeUuid, branchUuid, months: MONTHS }),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.currencyCode ?? "NIO");

  const money = React.useCallback(
    (amount: number): string =>
      `${currency} ${amount.toLocaleString("es-NI", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    [currency],
  );

  const soldPoints: BarPoint[] = React.useMemo(
    () =>
      (data?.points ?? []).map((point, index, all) => ({
        key: point.month,
        label: shortMonth(point.month),
        value: point.sold,
        caption: `${point.month}: ${money(point.sold)} vendido en ${point.saleCount} ${point.saleCount === 1 ? "venta" : "ventas"}`,
        isHighlighted: index === all.length - 1,
      })),
    [data, money],
  );

  const columns: Column<MonthPoint>[] = [
    {
      key: "month",
      header: "Mes",
      render: (row) => (
        <span className="cifra font-medium text-texto">{row.month}</span>
      ),
    },
    {
      key: "sales",
      header: "Ventas",
      align: "right",
      hideBelow: "sm",
      render: (row) => <span className="cifra text-tenue">{row.saleCount}</span>,
    },
    {
      key: "sold",
      header: "Vendido",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.sold} currency={currency} />
        </span>
      ),
    },
    {
      key: "collected",
      header: "Entró",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className="text-tenue">
          <Money amount={row.collected} currency={currency} />
        </span>
      ),
    },
    {
      key: "credited",
      header: "Fiado",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className={row.credited > 0 ? "text-aviso-texto" : "text-tenue"}>
          <Money amount={row.credited} currency={currency} />
        </span>
      ),
    },
    {
      key: "expenses",
      header: "Gastos",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <span className="text-tenue">
          <Money amount={row.expenses} currency={currency} />
        </span>
      ),
    },
    {
      key: "profit",
      header: "Utilidad",
      align: "right",
      render: (row) => (
        <span className={row.profit >= 0 ? "text-exito-texto" : "text-error-texto"}>
          <Money amount={row.profit} currency={currency} />
        </span>
      ),
    },
  ];

  const totalSold: number = (data?.points ?? []).reduce(
    (accumulator, point) => accumulator + point.sold,
    0,
  );

  return (
    <ReportState
      isLoading={query.isLoading}
      error={query.error}
      onRetry={query.reload}
      isReady={Boolean(data)}
      skeletonRows={2}
    >
      {data ? (
        <>
          <p className="text-xs text-tenue">
            Los últimos {MONTHS} meses, sin importar el período elegido arriba.
          </p>

          <Section
            title="Vendido por mes"
            description="Un mes cerrado aparece en cero, no desaparece."
            aside={
              <p className="text-right">
                <span className="block text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                  Total
                </span>
                <span className="text-[15px] font-semibold text-texto">
                  <Money amount={totalSold} currency={currency} compact />
                </span>
              </p>
            }
          >
            <BarChart
              points={soldPoints}
              title={`Vendido en los últimos ${MONTHS} meses`}
              height="9rem"
            />
          </Section>

          <Section title="Mes a mes" flush>
            <Table
              columns={columns}
              rows={data.points}
              rowKey={(row) => row.month}
              caption={`Resumen mensual de los últimos ${MONTHS} meses`}
              minWidth="40rem"
            />
          </Section>
        </>
      ) : null}
    </ReportState>
  );
};

export default TrendTab;
