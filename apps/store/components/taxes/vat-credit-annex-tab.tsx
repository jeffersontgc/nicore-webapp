"use client";

import type { MonthlyTaxReturn } from "@nicore/data";

import ReportState from "@/components/reports/report-state";
import AvailabilityNotice from "@/components/taxes/availability-notice";
import VatCreditAnnexContent from "@/components/taxes/vat-credit-annex-content";
import type { ReportQuery } from "@/hooks/useReport";

interface Props {
  storeUuid: string;
  year: number;
  month: number;
  isActive: boolean;
  returnQuery: ReportQuery<MonthlyTaxReturn>;
  /** La liquidación del período elegido; nula si aún no llegó o falló. */
  returnReport: MonthlyTaxReturn | null;
}

/**
 * Pestaña "Anexo crédito fiscal".
 *
 * Depende de la liquidación: sin régimen general no hay anexo ni descarga, y
 * mientras la liquidación no llega no se sabe si lo hay.
 */
const VatCreditAnnexTab = ({
  storeUuid,
  year,
  month,
  isActive,
  returnQuery,
  returnReport,
}: Props) => {
  if (returnReport === null) {
    return (
      <ReportState
        isLoading={returnQuery.isLoading}
        error={returnQuery.error}
        onRetry={returnQuery.reload}
        isReady={false}
      >
        {null}
      </ReportState>
    );
  }

  if (returnReport.availability !== "AVAILABLE") {
    return <AvailabilityNotice availability={returnReport.availability} />;
  }

  return (
    <VatCreditAnnexContent
      storeUuid={storeUuid}
      year={year}
      month={month}
      isActive={isActive}
    />
  );
};

export default VatCreditAnnexTab;
