"use client";

import React from "react";
import { fetchMonthlyTaxReturn, type MonthlyTaxReturn } from "@nicore/data";
import { Landmark } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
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
import { getLocalToday } from "@/lib/fechas";
import { useStoreFiscalProfile } from "@/lib/useStoreFiscalProfile";

type TabKey = "return" | "annex";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "return", label: "Liquidación" },
  { key: "annex", label: "Anexo crédito fiscal" },
];

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-tarjeta border border-borde bg-superficie">{children}</div>
);

/**
 * Impuestos del mes: liquidación de IVA, PMD y anexo de crédito fiscal.
 *
 * Solo dueño. El mes por defecto es el anterior (el que se declara), calculado
 * con la fecha local.
 */
const TaxesView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const isOwner: boolean = context?.isOwner ?? false;

  const [today] = React.useState<string>(getLocalToday);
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
    setActive((current) => (current === "return" ? "annex" : "return"));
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
            {tab.key === "return" ? (
              <TaxReturnTab
                query={returnQuery}
                report={returnReport}
                onOpenAnnex={() => setActive("annex")}
              />
            ) : (
              <VatCreditAnnexTab
                storeUuid={store.uuid}
                year={period.year}
                month={period.month}
                isActive={active === "annex"}
                returnQuery={returnQuery}
                returnReport={returnReport}
              />
            )}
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
          IVA y pago mínimo definitivo de {formatPeriodLabel(period)}.
          {store ? ` ${store.name}.` : ""}
        </p>
      </header>
      {renderBody()}
    </div>
  );
};

export default TaxesView;
