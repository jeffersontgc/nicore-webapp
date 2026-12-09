"use client";

import React from "react";
import { fetchMonthlyTaxReturn, type MonthlyTaxReturn } from "@nicore/data";
import { Landmark } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import IrWithholdingsTab from "@/components/taxes/ir-withholdings-tab";
import TaxPeriodPicker from "@/components/taxes/tax-period-picker";
import TaxReturnTab from "@/components/taxes/tax-return-tab";
import VatCreditAnnexTab from "@/components/taxes/vat-credit-annex-tab";
import {
  formatPeriodLabel,
  getPreviousMonth,
  matchesPeriod,
  type TaxPeriod,
} from "@/components/taxes/taxes.helpers";
import EmptyState from "@/components/ui/empty-state";
import useReport from "@/hooks/useReport";
import { useStoreToday } from "@/hooks/use-store-today";
import { useStoreFiscalProfile } from "@/lib/useStoreFiscalProfile";

type TabKey = "return" | "annex" | "withholdings";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "return", label: "Liquidación" },
  { key: "annex", label: "Anexo crédito fiscal" },
  { key: "withholdings", label: "Retenciones" },
];

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-tarjeta border border-borde bg-superficie">{children}</div>
);

/**
 * Impuestos del mes: liquidación de IVA, PMD y anexo de crédito fiscal.
 *
 * Solo dueño. El mes por defecto es el anterior (el que se declara), calculado
 * con la fecha de la zona de la tienda.
 */
const TaxesView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const isOwner: boolean = context?.isOwner ?? false;

  const { today: getToday } = useStoreToday();
  const today: string = getToday();
  const [period, setPeriod] = React.useState<TaxPeriod>(() =>
    getPreviousMonth(today),
  );
  const [active, setActive] = React.useState<TabKey>("return");

  const storeUuid: string = store?.uuid ?? "";
  const { profile } = useStoreFiscalProfile(isOwner ? storeUuid : "");

  // La liquidación vive aquí: de su `availability` depende también el anexo.
  const returnQuery = useReport<MonthlyTaxReturn>(
    `monthly-tax-return:${storeUuid}:${period.year}-${period.month}`,
    () =>
      fetchMonthlyTaxReturn({
        storeUuid,
        year: period.year,
        month: period.month,
      }),
    isOwner && storeUuid !== "",
  );
  const returnReport: MonthlyTaxReturn | null = matchesPeriod(
    returnQuery.data,
    period,
  );

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const step: number = event.key === "ArrowRight" ? 1 : -1;
    setActive((current) => {
      const index: number = TABS.findIndex((tab) => tab.key === current);
      return TABS[(index + step + TABS.length) % TABS.length].key;
    });
  };

  const renderPanel = (key: TabKey, storeUuid: string): React.ReactNode => {
    if (key === "return") {
      return (
        <TaxReturnTab
          query={returnQuery}
          report={returnReport}
          onOpenAnnex={() => setActive("annex")}
        />
      );
    }
    if (key === "withholdings") {
      return (
        <IrWithholdingsTab
          storeUuid={storeUuid}
          year={period.year}
          month={period.month}
          isActive={active === "withholdings"}
        />
      );
    }
    return (
      <VatCreditAnnexTab
        storeUuid={storeUuid}
        year={period.year}
        month={period.month}
        isActive={active === "annex"}
        returnQuery={returnQuery}
        returnReport={returnReport}
      />
    );
  };

  const renderBody = (): React.ReactNode => {
    if (isShellLoading) {
      return (
        <div className="space-y-3" role="status" aria-live="polite">
          <div className="h-28 animate-pulse rounded-tarjeta bg-superficie-2" />
          <span className="sr-only">Cargando la tienda…</span>
        </div>
      );
    }
    if (!isOwner) {
      return (
        <Frame>
          <EmptyState
            icon={Landmark}
            title="Solo el dueño"
            description="Los impuestos de la tienda los ve únicamente su dueño."
          />
        </Frame>
      );
    }
    if (!store) {
      return (
        <Frame>
          <EmptyState
            icon={Landmark}
            title="Todavía no hay una tienda"
            description="La liquidación sale de las ventas y compras de tu tienda."
          />
        </Frame>
      );
    }

    return (
      <>
        <TaxPeriodPicker
          value={period}
          onChange={setPeriod}
          today={today}
          operationsStartedOn={profile?.operationsStartedOn ?? null}
        />

        <div
          role="tablist"
          aria-label="Secciones de impuestos"
          onKeyDown={handleTabKeyDown}
          className="flex gap-1 border-b border-borde"
        >
          {TABS.map((tab) => {
            const isActive: boolean = tab.key === active;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`tax-tab-${tab.key}`}
                aria-selected={isActive}
                aria-controls={`tax-panel-${tab.key}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActive(tab.key)}
                className={`-mb-px h-11 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta ${
                  isActive
                    ? "border-violeta text-violeta-texto"
                    : "border-transparent text-tenue hover:text-texto"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {TABS.map((tab) => (
          <div
            key={tab.key}
            role="tabpanel"
            id={`tax-panel-${tab.key}`}
            aria-labelledby={`tax-tab-${tab.key}`}
            hidden={tab.key !== active}
          >
            {renderPanel(tab.key, store.uuid)}
          </div>
        ))}
      </>
    );
  };

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">Impuestos</h1>
        <p className="text-[15px] text-tenue">
          IVA, pago mínimo definitivo y retenciones de {formatPeriodLabel(period)}.
          {store ? ` ${store.name}.` : ""}
        </p>
      </header>
      {renderBody()}
    </div>
  );
};

export default TaxesView;
