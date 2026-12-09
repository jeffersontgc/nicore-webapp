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
import PageHeader from "@/components/ui/page-header";
import Tabs, { getPanelId, getTabId } from "@/components/ui/tabs";
import useReport from "@/hooks/useReport";
import { useStoreToday } from "@/hooks/use-store-today";
import { useStoreFiscalProfile } from "@/lib/useStoreFiscalProfile";

type TabKey = "return" | "annex" | "withholdings";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "return", label: "Liquidación" },
  { key: "annex", label: "Anexo crédito fiscal" },
  { key: "withholdings", label: "Retenciones" },
];

const TABS_ID_PREFIX = "tax";

const TAB_ITEMS = TABS.map((tab) => ({ id: tab.key, label: tab.label }));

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

        <Tabs
          ariaLabel="Secciones de impuestos"
          idPrefix={TABS_ID_PREFIX}
          items={TAB_ITEMS}
          value={active}
          onChange={(id) => setActive(id as TabKey)}
        />

        {TABS.map((tab) => (
          <div
            key={tab.key}
            role="tabpanel"
            id={getPanelId(TABS_ID_PREFIX, tab.key)}
            aria-labelledby={getTabId(TABS_ID_PREFIX, tab.key)}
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
      <PageHeader
        title="Impuestos"
        description={`IVA, pago mínimo definitivo y retenciones de ${formatPeriodLabel(period)}.${store ? ` ${store.name}.` : ""}`}
      />
      {renderBody()}
    </div>
  );
};

export default TaxesView;
