"use client";

import React from "react";
import {
  fetchSalesBreakdown,
  type BranchSalesRow,
  type PaymentMethodRow,
  type ReportFilters,
  type SellerSalesRow,
} from "@nicore/data";
import { Users } from "lucide-react";

import BarChart, { type BarPoint } from "@/components/ui/bar-chart";
import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import Table, { type Column } from "@/components/ui/table";
import ReportState from "@/components/reports/report-state";
import useReport from "@/hooks/useReport";
import {
  currencySymbol,
  formatHour,
  PAYMENT_TYPE_LABEL,
  WEEKDAY_LABEL,
} from "@/lib/report-labels";

interface Props {
  filters: ReportFilters;
  isActive: boolean;
}

/**
 * La misma venta, cortada de cinco formas.
 *
 * Los cinco cortes son **la misma población**, así que cada uno tiene que sumar
 * el total del período. Un desglose que contradice la portada destruye la
 * confianza en el reporte entero.
 */
const SalesTab = ({ filters, isActive }: Props) => {
  const query = useReport(
    `breakdown:${JSON.stringify(filters)}`,
    () => fetchSalesBreakdown(filters),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.period.currencyCode ?? "NIO");

  const money = React.useCallback(
    (amount: number): string =>
      `${currency} ${amount.toLocaleString("es-NI", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    [currency],
  );

  const hourPoints: BarPoint[] = React.useMemo(
    () =>
      (data?.byHour ?? []).map((row) => ({
        key: String(row.hour),
        label: row.hour % 3 === 0 ? formatHour(row.hour) : "",
        value: row.sold,
        caption: `${formatHour(row.hour)}: ${money(row.sold)} en ${row.saleCount} ${row.saleCount === 1 ? "venta" : "ventas"}`,
      })),
    [data, money],
  );

  const weekdayPoints: BarPoint[] = React.useMemo(
    () =>
      (data?.byWeekday ?? []).map((row) => ({
        key: String(row.weekday),
        label: WEEKDAY_LABEL[row.weekday],
        value: row.sold,
        caption: `${WEEKDAY_LABEL[row.weekday]}: ${money(row.sold)} en ${row.saleCount} ${row.saleCount === 1 ? "venta" : "ventas"}`,
      })),
    [data, money],
  );

  const paymentColumns: Column<PaymentMethodRow>[] = [
    {
      key: "name",
      header: "Forma de pago",
      render: (row) => {
        // El nombre lo pone la tienda y el tipo es del sistema; casi siempre
        // coinciden ("Efectivo" / CASH). Repetirlos deja un "Efectivo Efectivo"
        // que no aporta nada, así que el tipo solo sale cuando difiere.
        const type: string = PAYMENT_TYPE_LABEL[row.type] ?? row.type;
        return (
          <span className="font-medium text-texto">
            {row.name}
            {type.toLowerCase() === row.name.toLowerCase() ? null : (
              <span className="ml-2 text-xs font-normal text-tenue">{type}</span>
            )}
          </span>
        );
      },
    },
    {
      key: "count",
      header: "Pagos",
      align: "right",
      render: (row) => <span className="cifra text-tenue">{row.count}</span>,
    },
    {
      key: "amount",
      header: "Monto",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.amount} currency={currency} />
        </span>
      ),
    },
  ];

  const sellerColumns: Column<SellerSalesRow>[] = [
    {
      key: "name",
      header: "Persona",
      render: (row) => (
        <span className="font-medium text-texto">{row.name}</span>
      ),
    },
    {
      key: "count",
      header: "Ventas",
      align: "right",
      render: (row) => <span className="cifra text-tenue">{row.saleCount}</span>,
    },
    {
      key: "ticket",
      header: "Ticket promedio",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className="text-tenue">
          <Money amount={row.averageTicket} currency={currency} />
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
      key: "sold",
      header: "Vendido",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.sold} currency={currency} />
        </span>
      ),
    },
  ];

  const branchColumns: Column<BranchSalesRow>[] = [
    {
      key: "name",
      header: "Sucursal",
      render: (row) => (
        <span className="font-medium text-texto">{row.branchName}</span>
      ),
    },
    {
      key: "count",
      header: "Ventas",
      align: "right",
      render: (row) => <span className="cifra text-tenue">{row.saleCount}</span>,
    },
    {
      key: "credited",
      header: "Fiado",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className={row.credited > 0 ? "text-aviso-texto" : "text-tenue"}>
          <Money amount={row.credited} currency={currency} />
        </span>
      ),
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
  ];

  const hasSales: boolean = Boolean(data && data.bySeller.length > 0);

  return (
    <ReportState
      isLoading={query.isLoading}
      error={query.error}
      onRetry={query.reload}
      isReady={Boolean(data)}
      skeletonRows={3}
    >
      {data ? (
        !hasSales ? (
          <Section title="Ventas" description="Nada en este período.">
            <EmptyState
              icon={Users}
              title="No hubo ventas en el período"
              description="Probá con un rango más amplio o quitá el filtro de sucursal."
            />
          </Section>
        ) : (
          <>
            <Section
              title="Formas de pago"
              description="Cómo pagó la gente. El fiado no aparece aquí: no es un pago, es una promesa."
              flush
            >
              {data.byPaymentMethod.length ? (
                <Table
                  columns={paymentColumns}
                  rows={data.byPaymentMethod}
                  rowKey={(row) => row.name}
                  caption="Ventas por forma de pago"
                  minWidth="24rem"
                />
              ) : (
                <EmptyState title="Ninguna venta se pagó en el mostrador" />
              )}
            </Section>

            <Section
              title="Por persona"
              description="Quién registró cada venta en el terminal, no a quién se le acredita la comisión."
              flush
            >
              <Table
                columns={sellerColumns}
                rows={data.bySeller}
                rowKey={(row) => row.userUuid}
                caption="Ventas por persona"
              />
            </Section>

            {/* Con una sola sucursal la tabla repetiría el total del período. */}
            {data.byBranch.length > 1 ? (
              <Section title="Por sucursal" flush>
                <Table
                  columns={branchColumns}
                  rows={data.byBranch}
                  rowKey={(row) => row.branchUuid}
                  caption="Ventas por sucursal"
                  minWidth="26rem"
                />
              </Section>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-2">
              <Section
                title="Horas punta"
                description="A qué hora entra la plata. Sirve para decidir turnos."
              >
                <BarChart points={hourPoints} title="Vendido por hora" />
              </Section>

              <Section
                title="Días de la semana"
                description="Qué día vende más, sumando todo el período."
              >
                <BarChart
                  points={weekdayPoints}
                  title="Vendido por día de la semana"
                />
              </Section>
            </div>
          </>
        )
      ) : null}
    </ReportState>
  );
};

export default SalesTab;
