"use client";

import type { MonthlyTaxReturn } from "@nicore/data";
import { Landmark } from "lucide-react";

import ReportState from "@/components/reports/report-state";
import AvailabilityNotice, {
  SettingsLink,
} from "@/components/taxes/availability-notice";
import PmdSection from "@/components/taxes/pmd-section";
import TaxNotice from "@/components/taxes/tax-notice";
import VatReturnSection from "@/components/taxes/vat-return-section";
import EmptyState from "@/components/ui/empty-state";
import type { ReportQuery } from "@/hooks/useReport";

interface Props {
  query: ReportQuery<MonthlyTaxReturn>;
  /** La liquidación del período elegido; nula si aún no llegó o falló. */
  report: MonthlyTaxReturn | null;
  onOpenAnnex: () => void;
}

interface NoticesProps {
  report: MonthlyTaxReturn;
  onOpenAnnex: () => void;
}

const ReturnNotices = ({ report, onOpenAnnex }: NoticesProps) => {
  const issues: number = report.vat?.creditRowsWithIssues ?? 0;

  return (
    <>
      {!report.isProfileComplete ? (
        <TaxNotice title="El perfil fiscal está incompleto">
          Completá régimen, tipo de persona y RUC. <SettingsLink />
        </TaxNotice>
      ) : null}
      {!report.isTaxEnabled ? (
        <TaxNotice title="La tienda no cobra IVA">
          Las ventas sin IVA se cuentan como exentas. Puede haber crédito fiscal
          de compras igualmente.
        </TaxNotice>
      ) : null}
      {issues > 0 ? (
        <TaxNotice title={`${issues} filas del crédito fiscal necesitan revisión`}>
          Tienen RUC inválido o no tienen número de documento.{" "}
          <button
            type="button"
            onClick={onOpenAnnex}
            className="font-semibold text-violeta-texto underline underline-offset-2"
          >
            Ver anexo
          </button>
        </TaxNotice>
      ) : null}
    </>
  );
};

const hasNoMovement = (report: MonthlyTaxReturn): boolean =>
  report.vat !== null &&
  report.vat.saleCount === 0 &&
  report.vat.saleReturnCount === 0 &&
  report.vat.creditVat === 0;

const ReturnContent = ({ report, onOpenAnnex }: NoticesProps) => {
  if (report.availability !== "AVAILABLE") {
    return <AvailabilityNotice availability={report.availability} />;
  }
  if (!report.vat || !report.pmd) return null;

  return (
    <>
      <ReturnNotices report={report} onOpenAnnex={onOpenAnnex} />
      {hasNoMovement(report) ? (
        <div className="rounded-tarjeta border border-borde bg-superficie">
          <EmptyState
            icon={Landmark}
            title="Sin movimiento en este mes"
            description="No hay ventas, devoluciones ni crédito fiscal registrados."
          />
        </div>
      ) : null}
      <VatReturnSection vat={report.vat} />
      <PmdSection pmd={report.pmd} />
    </>
  );
};

/** Pestaña "Liquidación": IVA y PMD del mes. */
const TaxReturnTab = ({ query, report, onOpenAnnex }: Props) => (
  <ReportState
    isLoading={query.isLoading}
    error={query.error}
    onRetry={query.reload}
    isReady={report !== null}
  >
    {report === null ? null : (
      <ReturnContent report={report} onOpenAnnex={onOpenAnnex} />
    )}
  </ReportState>
);

export default TaxReturnTab;
