import type { PmdReturn } from "@nicore/data";
import { Info } from "lucide-react";

import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import { formatDate } from "@/lib/fechas";
import { PMD_EXEMPT_REASON_LABEL, TAXPAYER_SIZE_LABEL } from "@/lib/fiscal-labels";

interface Props {
  pmd: PmdReturn;
}

/** Fracción → "1 %". */
const formatRatePercent = (rate: number): string =>
  `${(rate * 100).toLocaleString("es-NI", { maximumFractionDigits: 2 })} %`;

/** Pago mínimo definitivo: ingresos brutos del mes por la tasa de la categoría. */
const PmdSection = ({ pmd }: Props) => {
  return (
    <Section
      title="Pago mínimo definitivo (PMD)"
      description={TAXPAYER_SIZE_LABEL[pmd.taxpayerSize]}
    >
      <StatGrid columns={3}>
        <StatCard
          bare
          label="Ingresos brutos"
          value={<Money amount={pmd.grossIncome} />}
          hint="Ventas netas sin IVA, todas las clasificaciones"
        />
        <StatCard
          bare
          label="Tasa aplicada"
          value={formatRatePercent(pmd.appliedRate)}
          hint={`Categoría: ${formatRatePercent(pmd.categoryRate)}`}
        />
        <StatCard
          bare
          label="PMD del mes"
          value={<Money amount={pmd.amount} />}
          hint="Antes de retenciones que te hicieron"
          tone={pmd.isExempt ? "success" : "neutral"}
        />
      </StatGrid>

      {pmd.isExempt ? (
        <p className="mt-3 flex gap-2 text-sm text-texto" role="note">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-info-texto" />
          <span>
            Exenta
            {pmd.exemptUntil ? ` hasta el ${formatDate(pmd.exemptUntil)}` : ""}
            {pmd.exemptReason
              ? ` (${PMD_EXEMPT_REASON_LABEL[pmd.exemptReason]}; pendiente de confirmar con tu contadora)`
              : ""}
            .
          </span>
        </p>
      ) : null}

      {pmd.operationsStartedOn === null ? (
        <p className="mt-3 flex gap-2 text-sm text-aviso-texto" role="note">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Cargá la fecha de inicio de operaciones en Configuración para evaluar
            la exención del PMD.
          </span>
        </p>
      ) : null}
    </Section>
  );
};

export default PmdSection;
