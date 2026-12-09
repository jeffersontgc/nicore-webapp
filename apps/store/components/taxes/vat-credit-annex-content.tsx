"use client";

import React from "react";
import {
  fetchVatCreditAnnex,
  fetchVatCreditAnnexFile,
  type VatCreditAnnex,
  type VatCreditAnnexRow,
} from "@nicore/data";
import { Download, FileSpreadsheet } from "lucide-react";

import ReportState from "@/components/reports/report-state";
import TaxNotice from "@/components/taxes/tax-notice";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import { matchesPeriod } from "@/components/taxes/taxes.helpers";
import useReport from "@/hooks/useReport";
import { downloadBase64File } from "@/lib/download-file";
import { formatDate } from "@/lib/fechas";

interface Props {
  storeUuid: string;
  year: number;
  month: number;
  isActive: boolean;
}

const isFlagged = (row: VatCreditAnnexRow): boolean =>
  !row.isRucValid || !row.hasDocumentNumber;

const ANNEX_COLUMNS: Column<VatCreditAnnexRow>[] = [
  {
    key: "supplierTaxId",
    header: "RUC",
    render: (row) => <span className="cifra">{row.supplierTaxId ?? "—"}</span>,
  },
  {
    key: "supplierName",
    header: "Proveedor",
    render: (row) => row.supplierName ?? "—",
  },
  {
    key: "documentNumber",
    header: "Documento",
    render: (row) => <span className="cifra">{row.documentNumber ?? "—"}</span>,
  },
  {
    key: "description",
    header: "Descripción",
    hideBelow: "lg",
    render: (row) => row.description,
  },
  {
    key: "issueDate",
    header: "Emisión",
    isNoWrap: true,
    render: (row) => formatDate(row.issueDate),
  },
  {
    key: "taxableBase",
    header: "Ingreso sin IVA",
    align: "right",
    render: (row) => <Money amount={row.taxableBase} />,
  },
  {
    key: "vatAmount",
    header: "IVA trasladado",
    align: "right",
    render: (row) => <Money amount={row.vatAmount} />,
  },
  {
    key: "flags",
    header: "Revisión",
    render: (row) => (
      <span className="flex flex-wrap gap-1">
        {!row.isRucValid ? <StatusChip tone="error" label="RUC inválido" /> : null}
        {!row.hasDocumentNumber ? (
          <StatusChip tone="aviso" label="Sin número" />
        ) : null}
      </span>
    ),
  },
];

/** Filas del anexo del mes y descarga del .xlsx. Solo se monta con availability AVAILABLE. */
const VatCreditAnnexContent = ({ storeUuid, year, month, isActive }: Props) => {
  const query = useReport<VatCreditAnnex>(
    `vat-credit-annex:${storeUuid}:${year}-${month}`,
    () => fetchVatCreditAnnex({ storeUuid, year, month }),
    isActive,
  );
  const [isDownloading, setIsDownloading] = React.useState<boolean>(false);
  const [downloadError, setDownloadError] = React.useState<string | null>(null);

  // Tras un fallo al cargar el mes nuevo, `useReport` conserva el anterior.
  const annex: VatCreditAnnex | null = matchesPeriod(query.data, { year, month });
  const flaggedCount: number = React.useMemo(
    () => (annex?.rows ?? []).filter(isFlagged).length,
    [annex],
  );

  const handleDownload = async (): Promise<void> => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      downloadBase64File(
        await fetchVatCreditAnnexFile({ storeUuid, year, month }),
      );
    } catch (failure: unknown) {
      setDownloadError(
        failure instanceof Error ? failure.message : "No se pudo generar el archivo.",
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <ReportState
      isLoading={query.isLoading}
      error={query.error}
      onRetry={query.reload}
      isReady={annex !== null}
    >
      {annex === null ? null : (
        <Section
          title="Anexo Crédito Fiscal IVA"
          description="Compras y gastos con IVA acreditable del mes, con las columnas de la plantilla DGI."
          aside={
            <Button
              size="md"
              variant="secondary"
              loading={isDownloading}
              loadingText="Generando…"
              disabled={annex.rows.length === 0}
              onClick={handleDownload}
            >
              <Download size={16} aria-hidden="true" />
              Descargar .xlsx
            </Button>
          }
          flush
        >
          <div className="space-y-3 p-4 pb-0 empty:hidden">
            {downloadError ? <ErrorNote message={downloadError} /> : null}
            {flaggedCount > 0 ? (
              <TaxNotice title={`${flaggedCount} filas señaladas`}>
                Se incluyen en el archivo, pero la DGI puede rechazar un RUC
                inválido: corregilos antes de subirlo.
              </TaxNotice>
            ) : null}
          </div>

          {annex.rows.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="Sin crédito fiscal en este mes"
              description="No hay compras ni gastos con IVA acreditable."
            />
          ) : (
            <>
              <div className="mt-3">
                <Table
                  columns={ANNEX_COLUMNS}
                  rows={annex.rows}
                  rowKey={(row) => row.sourceUuid}
                  caption="Filas del anexo de crédito fiscal"
                  minWidth="56rem"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-borde px-4 py-3 text-sm">
                <span>
                  Ingreso sin IVA: <Money amount={annex.totalTaxableBase} />
                </span>
                <span className="font-semibold">
                  IVA trasladado: <Money amount={annex.totalVat} />
                </span>
              </div>
            </>
          )}
        </Section>
      )}
    </ReportState>
  );
};

export default VatCreditAnnexContent;
