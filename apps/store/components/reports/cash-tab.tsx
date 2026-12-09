"use client";

import {
  fetchCashReport,
  type CashierRow,
  type CashSessionRow,
  type ReportFilters,
} from "@nicore/data";
import { Scale, Wallet } from "lucide-react";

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
  currencySymbol,
  formatDateTime,
  SESSION_STATUS,
} from "@/lib/report-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  filters: ReportFilters;
  isActive: boolean;
}

/**
 * Arqueos del período.
 *
 * **Se suman las diferencias; no el fondo inicial ni el efectivo contado.** Los
 * billetes con que abre María son los que dejó Juan: sumarlos inventa dinero
 * que nunca existió, y es el error clásico del reporte diario. Por eso aquí no
 * hay ningún "total de efectivo": solo diferencias.
 * Ver `pos-be/docs/cash-register.md` § 4.
 */
const CashTab = ({ filters, isActive }: Props) => {
  const query = useReport(
    `cash:${JSON.stringify(filters)}`,
    () => fetchCashReport(filters),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.period.currencyCode ?? "NIO");

  const sessionColumns: Column<CashSessionRow>[] = [
    {
      key: "opened",
      header: "Abrió",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra truncate text-sm text-texto">
            {formatDateTime(row.openedAt)}
          </p>
          <TruncatedText className="text-xs text-tenue">
            {row.openedByName} · {row.registerName}
          </TruncatedText>
        </div>
      ),
    },
    {
      key: "branch",
      header: "Sucursal",
      hideBelow: "lg",
      render: (row) => <span className="text-tenue">{row.branchName}</span>,
    },
    {
      key: "closed",
      header: "Cerró",
      hideBelow: "md",
      render: (row) =>
        row.closedAt ? (
          <div className="min-w-0">
            <p className="cifra truncate text-sm text-tenue">
              {formatDateTime(row.closedAt)}
            </p>
            {row.closedByName && row.closedByName !== row.openedByName ? (
              <TruncatedText className="text-xs text-tenue">{row.closedByName}</TruncatedText>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-tenue">—</span>
        ),
    },
    {
      key: "expected",
      header: "Esperado",
      align: "right",
      hideBelow: "sm",
      render: (row) =>
        row.expectedAmount === null ? (
          <span className="text-tenue">—</span>
        ) : (
          <span className="text-tenue">
            <Money amount={row.expectedAmount} currency={currency} />
          </span>
        ),
    },
    {
      key: "counted",
      header: "Contado",
      align: "right",
      hideBelow: "sm",
      render: (row) =>
        row.countedAmount === null ? (
          <span className="text-tenue">—</span>
        ) : (
          <span className="text-tenue">
            <Money amount={row.countedAmount} currency={currency} />
          </span>
        ),
    },
    {
      key: "difference",
      header: "Diferencia",
      align: "right",
      render: (row) =>
        row.status === "OPEN" ? (
          <StatusChip
            tone={SESSION_STATUS.OPEN.tone}
            label={SESSION_STATUS.OPEN.label}
          />
        ) : row.differenceAmount === null ? (
          <span className="text-tenue">—</span>
        ) : (
          <span
            className={`font-semibold ${
              row.differenceAmount === 0
                ? "text-exito-texto"
                : row.differenceAmount < 0
                  ? "text-error-texto"
                  : "text-aviso-texto"
            }`}
          >
            <Money amount={row.differenceAmount} currency={currency} />
          </span>
        ),
    },
  ];

  const cashierColumns: Column<CashierRow>[] = [
    {
      key: "name",
      header: "Cajero",
      render: (row) => (
        <span className="font-medium text-texto">{row.name}</span>
      ),
    },
    {
      key: "sessions",
      header: "Turnos",
      align: "right",
      render: (row) => (
        <span className="cifra text-tenue">{row.sessionCount}</span>
      ),
    },
    {
      key: "shortage",
      header: "Faltantes",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className={row.shortage < 0 ? "text-error-texto" : "text-tenue"}>
          <Money amount={row.shortage} currency={currency} />
        </span>
      ),
    },
    {
      key: "overage",
      header: "Sobrantes",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className={row.overage > 0 ? "text-aviso-texto" : "text-tenue"}>
          <Money amount={row.overage} currency={currency} />
        </span>
      ),
    },
    {
      key: "difference",
      header: "Neto",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.difference} currency={currency} />
        </span>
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
        data.sessionCount === 0 ? (
          <Section title="Arqueos" description="Nada en este período.">
            <EmptyState
              icon={Wallet}
              title="No se abrió ninguna caja"
              description="Los turnos cuentan como del día en que abrieron. Probá con otro rango."
            />
          </Section>
        ) : (
          <>
            <StatGrid columns={4}>
              <StatCard
                bare
                label="Turnos"
                icon={Wallet}
                value={<span className="cifra">{data.sessionCount}</span>}
                hint={
                  data.openCount > 0
                    ? `${data.openCount} sin cerrar`
                    : "Todos cerrados"
                }
                tone={data.openCount > 0 ? "warning" : "neutral"}
              />
              <StatCard
                bare
                label="Diferencia neta"
                icon={Scale}
                value={
                  <Money amount={data.totalDifference} currency={currency} />
                }
                tone={
                  data.totalDifference === 0
                    ? "success"
                    : data.totalDifference < 0
                      ? "danger"
                      : "warning"
                }
                hint={`${data.sessionsWithDifference} turnos no cuadraron`}
              />
              <StatCard
                bare
                label="Faltantes"
                value={
                  <Money amount={data.totalShortage} currency={currency} />
                }
                tone={data.totalShortage < 0 ? "danger" : "neutral"}
              />
              <StatCard
                bare
                label="Sobrantes"
                value={<Money amount={data.totalOverage} currency={currency} />}
                tone={data.totalOverage > 0 ? "warning" : "neutral"}
                hint="Un sobrante también es algo sin registrar"
              />
            </StatGrid>

            {data.byCashier.length > 1 || data.sessionPerUser ? (
              <Section
                title="Por cajero"
                description={
                  data.sessionPerUser
                    ? "Cada quien cierra su propio turno, así que el faltante tiene dueño."
                    : "La caja es compartida: quien cerró no es necesariamente quien vendió."
                }
                flush
              >
                <Table
                  columns={cashierColumns}
                  rows={data.byCashier}
                  rowKey={(row) => row.userUuid}
                  caption="Diferencias de caja por persona"
                  minWidth="30rem"
                />
              </Section>
            ) : null}

            <Section
              title="Turnos"
              description="Del más reciente al más antiguo. El fondo inicial y el efectivo contado no se suman entre turnos: son los mismos billetes."
              flush
            >
              <Table
                columns={sessionColumns}
                rows={data.sessions}
                rowKey={(row) => row.sessionUuid}
                caption="Turnos de caja del período"
                minWidth="42rem"
              />
            </Section>
          </>
        )
      ) : null}
    </ReportState>
  );
};

export default CashTab;
