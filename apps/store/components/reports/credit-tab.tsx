"use client";

import {
  fetchCreditReport,
  type DebtorRow,
  type ReportFilters,
} from "@nicore/data";
import { HandCoins, PiggyBank } from "lucide-react";

import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import ReportState from "@/components/reports/report-state";
import useReport from "@/hooks/useReport";
import {
  agingOrder,
  AGING_LABEL,
  currencySymbol,
  formatDate,
} from "@/lib/report-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  filters: ReportFilters;
  isActive: boolean;
}

const TOP = 15;

/**
 * Cuentas por cobrar.
 *
 * **El saldo es de toda la tienda, no de la sucursal.** La cuenta de crédito es
 * de la tienda: verla por sucursal permitiría multiplicar el límite fiando en
 * cada local, que es justo el caso que el modelo evita. Lo que sí se acota por
 * sucursal es lo fiado y lo abonado del período, que son movimientos.
 * Ver `pos-be/docs/store-credit.md`.
 */
const CreditTab = ({ filters, isActive }: Props) => {
  const query = useReport(
    `credit:${JSON.stringify(filters)}`,
    () => fetchCreditReport({ ...filters, limit: TOP }),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.period.currencyCode ?? "NIO");

  const aging = [...(data?.aging ?? [])].sort(
    (a, b) => agingOrder(a.bucket) - agingOrder(b.bucket),
  );

  const columns: Column<DebtorRow>[] = [
    {
      key: "name",
      header: "Cliente",
      render: (row) => (
        <div className="min-w-0">
          <TruncatedText className="font-medium text-texto">{row.name}</TruncatedText>
          <p className="cifra truncate text-xs text-tenue">
            {row.phone ?? row.identityDocument ?? "Sin contacto"}
          </p>
        </div>
      ),
    },
    {
      key: "due",
      header: "Desde",
      align: "right",
      hideBelow: "sm",
      render: (row) =>
        row.oldestDueDate ? (
          <span className="cifra text-tenue">
            {formatDate(row.oldestDueDate)}
          </span>
        ) : (
          <span className="text-xs text-tenue">Sin fecha</span>
        ),
    },
    {
      key: "available",
      header: "Disponible",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className="text-tenue">
          <Money amount={row.available} currency={currency} />
        </span>
      ),
    },
    {
      key: "balance",
      header: "Debe",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.balance} currency={currency} />
        </span>
      ),
    },
    {
      key: "state",
      header: "Atraso",
      align: "right",
      render: (row) =>
        row.daysOverdue > 0 ? (
          <StatusChip
            tone={row.daysOverdue > 60 ? "error" : "aviso"}
            label={`${row.daysOverdue} días`}
          />
        ) : (
          <StatusChip tone="exito" label="Al día" />
        ),
    },
  ];

  return (
    <ReportState
      isLoading={query.isLoading}
      error={query.error}
      onRetry={query.reload}
      isReady={Boolean(data)}
      skeletonRows={3}
    >
      {data ? (
        <>
          <StatGrid columns={4}>
            <StatCard
              bare
              label="Te deben"
              icon={HandCoins}
              value={<Money amount={data.balance} currency={currency} />}
              hint={`${data.debtorCount} ${data.debtorCount === 1 ? "cliente" : "clientes"} con saldo`}
            />
            <StatCard
              bare
              label="Vencido"
              value={<Money amount={data.overdueBalance} currency={currency} />}
              tone={data.overdueBalance > 0 ? "danger" : "success"}
              hint={
                data.overdueCount > 0
                  ? `${data.overdueCount} pasaron su fecha`
                  : "Nadie pasó su fecha"
              }
            />
            <StatCard
              bare
              label="Fiado en el período"
              value={<Money amount={data.credited} currency={currency} />}
              tone={data.credited > 0 ? "warning" : "neutral"}
            />
            <StatCard
              bare
              label="Abonado en el período"
              icon={PiggyBank}
              value={
                <Money amount={data.creditPayments} currency={currency} />
              }
              tone={data.creditPayments > 0 ? "success" : "neutral"}
            />
          </StatGrid>

          <Section
            title="Por antigüedad"
            description="Desde cuándo esperás el pago. Se mide con la fecha más vieja de cada cuenta que todavía debe."
          >
            {aging.length ? (
              <ul className="space-y-2.5">
                {aging.map((bucket) => {
                  const label = AGING_LABEL[bucket.bucket];
                  const share: number = data.balance
                    ? (bucket.amount / data.balance) * 100
                    : 0;

                  return (
                    <li key={bucket.bucket} className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <StatusChip
                          tone={label?.tone ?? "neutro"}
                          label={label?.label ?? bucket.bucket}
                        />
                        <span className="text-sm font-semibold text-texto">
                          <Money amount={bucket.amount} currency={currency} />
                          <span className="ml-2 text-xs font-normal text-tenue">
                            {bucket.customerCount}{" "}
                            {bucket.customerCount === 1
                              ? "cliente"
                              : "clientes"}
                          </span>
                        </span>
                      </div>
                      {/* La barra repite el dato que ya está al lado: sirve
                          para comparar tramos de un vistazo, no para leerlo. */}
                      <div
                        aria-hidden="true"
                        className="h-1.5 overflow-hidden rounded-full bg-superficie-2"
                      >
                        <div
                          className="h-full rounded-full bg-violeta"
                          style={{ width: `${Math.max(share, 1)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={PiggyBank}
                title="Nadie te debe nada"
                description="No hay cuentas de fiado con saldo."
              />
            )}
          </Section>

          <Section
            title="Quién debe más"
            description="El saldo es de toda la tienda, no de una sucursal."
            flush
          >
            {data.topDebtors.length ? (
              <Table
                columns={columns}
                rows={data.topDebtors}
                rowKey={(row) => row.customerUuid}
                caption="Clientes con saldo de fiado"
                minWidth="34rem"
              />
            ) : (
              <EmptyState title="Sin deudores" />
            )}
          </Section>

          <p className="text-xs text-tenue">
            El atraso se calcula con la fecha esperada más vieja de cada cuenta
            mientras siga debiendo: el sistema guarda el saldo de la cuenta, no
            qué cargo concreto quedó sin pagar. No se cobran intereses ni mora.
          </p>
        </>
      ) : null}
    </ReportState>
  );
};

export default CreditTab;
