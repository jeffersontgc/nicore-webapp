"use client";

import {
  fetchIrWithholdingsMadeReport,
  type IrWithholdingCodeTotal,
  type IrWithholdingReportRow,
  type IrWithholdingsMadeReport,
} from "@nicore/data";
import { ReceiptText } from "lucide-react";

import IrWithholdingPrintButton from "@/components/ir-withholdings/ir-withholding-print-button";
import ReportState from "@/components/reports/report-state";
import { SettingsLink } from "@/components/taxes/availability-notice";
import TaxNotice from "@/components/taxes/tax-notice";
import { matchesPeriod } from "@/components/taxes/taxes.helpers";
import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useReport from "@/hooks/useReport";
import { formatDate } from "@/lib/fechas";
import { formatRate } from "@/components/sale-document/sale-document-print.helpers";
import TruncatedText from "@/components/ui/truncated-text";

interface IrWithholdingsTabProps {
  storeUuid: string;
  year: number;
  month: number;
  isActive: boolean;
}

const SOURCE_LABEL: Record<IrWithholdingReportRow["sourceType"], string> = {
  PURCHASE: "Compra",
  EXPENSE: "Gasto",
};

const CODE_TOTAL_COLUMNS: Column<IrWithholdingCodeTotal>[] = [
  { key: "code", header: "Código", render: (row) => <span className="cifra">{row.code}</span> },
  { key: "concept", header: "Concepto", render: (row) => row.concept },
  {
    key: "rate",
    header: "Alícuota",
    align: "right",
    render: (row) => <span className="cifra">{formatRate(row.rate)}</span>,
  },
  {
    key: "count",
    header: "Retenciones",
    align: "right",
    render: (row) => <span className="cifra">{row.count}</span>,
  },
  {
    key: "base",
    header: "Base",
    align: "right",
    render: (row) => <Money amount={row.baseAmount} />,
  },
  {
    key: "amount",
    header: "Retenido",
    align: "right",
    render: (row) => <Money amount={row.amount} />,
  },
];

const buildRowColumns = (storeUuid: string): Column<IrWithholdingReportRow>[] => [
  {
    key: "number",
    header: "Constancia",
    render: (row) => (
      <span className="flex flex-wrap items-center gap-2">
        <span className="cifra font-medium text-texto">{row.number}</span>
        {row.movement === "VOIDED" ? (
          <StatusChip tone="neutro" label="Anulada" />
        ) : null}
      </span>
    ),
  },
  {
    key: "date",
    header: "Fecha",
    render: (row) => formatDate(row.date),
  },
  {
    key: "party",
    header: "Sujeto retenido",
    render: (row) => (
      <div className="min-w-0">
        <TruncatedText>{row.partyName}</TruncatedText>
        <p className="cifra text-xs text-tenue">{row.partyTaxId}</p>
      </div>
    ),
  },
  {
    key: "document",
    header: "Documento",
    hideBelow: "lg",
    render: (row) => (
      <span className="cifra text-tenue">
        {SOURCE_LABEL[row.sourceType]} {row.documentNumber}
      </span>
    ),
  },
  {
    key: "code",
    header: "Código",
    align: "right",
    render: (row) => (
      <span className="cifra">
        {row.code} · {formatRate(row.rate)}
      </span>
    ),
  },
  {
    key: "base",
    header: "Base",
    align: "right",
    hideBelow: "md",
    render: (row) => <Money amount={row.baseAmount} />,
  },
  {
    key: "amount",
    header: "Retenido",
    align: "right",
    render: (row) => <Money amount={row.amount} />,
  },
  {
    key: "actions",
    header: "",
    align: "right",
    render: (row) => (
      <IrWithholdingPrintButton
        storeUuid={storeUuid}
        withholdingUuid={row.uuid}
        number={row.number}
      />
    ),
  },
];

/** Pestaña «Retenciones»: lo que la tienda retuvo en el mes y debe pagar el día 5. */
const IrWithholdingsTab = ({
  storeUuid,
  year,
  month,
  isActive,
}: IrWithholdingsTabProps) => {
  const query = useReport<IrWithholdingsMadeReport>(
    `ir-withholdings-made:${storeUuid}:${year}-${month}`,
    () => fetchIrWithholdingsMadeReport({ storeUuid, year, month }),
    isActive,
  );
  // Tras un fallo al cargar el mes nuevo, `useReport` conserva el anterior.
  const report: IrWithholdingsMadeReport | null = matchesPeriod(query.data, {
    year,
    month,
  });

  return (
    <ReportState
      isLoading={query.isLoading}
      error={query.error}
      onRetry={query.reload}
      isReady={report !== null}
    >
      {report === null ? null : (
        <div className="space-y-4">
          {!report.isEnabled ? (
            <TaxNotice title="La tienda no está habilitada para retener">
              Para retener IR hace falta ser agente retenedor del régimen
              general, con RUC válido. <SettingsLink />
            </TaxNotice>
          ) : null}

          {report.rows.length === 0 ? (
            <Section title="Retenciones efectuadas">
              <EmptyState
                icon={ReceiptText}
                title="Sin retenciones en este mes"
                description="Las retenciones se registran al pagar una compra o un gasto."
              />
            </Section>
          ) : (
            <>
              <Section
                title="Retenciones efectuadas"
                description={`Se pagan a la DGI a más tardar el ${formatDate(report.dueDate)}.`}
                aside={
                  <span className="cifra text-sm font-semibold text-texto">
                    Total a pagar: <Money amount={report.totalAmount} />
                  </span>
                }
                flush
              >
                <Table
                  columns={CODE_TOTAL_COLUMNS}
                  rows={report.byCode}
                  rowKey={(row) => row.code}
                  caption="Retenciones del mes por código"
                  minWidth="40rem"
                />
                <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-borde px-4 py-3 text-sm">
                  <span>
                    Base: <Money amount={report.totalBase} />
                  </span>
                  <span className="font-semibold">
                    Retenido: <Money amount={report.totalAmount} />
                  </span>
                </div>
              </Section>

              <Section
                title="Detalle"
                description="Una anulación resta en el mes en que se anuló."
                flush
              >
                <Table
                  columns={buildRowColumns(storeUuid)}
                  rows={report.rows}
                  rowKey={(row) => `${row.uuid}:${row.movement}`}
                  caption="Constancias del mes"
                  minWidth="52rem"
                />
              </Section>
            </>
          )}
        </div>
      )}
    </ReportState>
  );
};

export default IrWithholdingsTab;
