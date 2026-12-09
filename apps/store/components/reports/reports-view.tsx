"use client";

import React from "react";
import type { ReportFilters } from "@nicore/data";
import {
  BarChart3,
  Boxes,
  HandCoins,
  LineChart,
  Receipt,
  ShoppingBag,
  Tags,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import CashTab from "@/components/reports/cash-tab";
import CreditTab from "@/components/reports/credit-tab";
import ExpensesTab from "@/components/reports/expenses-tab";
import InventoryTab from "@/components/reports/inventory-tab";
import ProductsTab from "@/components/reports/products-tab";
import ReportFiltersBar, {
  type ReportRange,
} from "@/components/reports/report-filters";
import SalesTab from "@/components/reports/sales-tab";
import SummaryTab from "@/components/reports/summary-tab";
import TrendTab from "@/components/reports/trend-tab";
import EmptyState from "@/components/ui/empty-state";
import PageHeader from "@/components/ui/page-header";
import Tabs, { getPanelId, getTabId } from "@/components/ui/tabs";
import { useShell } from "@/components/layout/shell-provider";
import { useStoreToday } from "@/hooks/use-store-today";

type TabKey =
  | "resumen"
  | "ventas"
  | "productos"
  | "existencias"
  | "fiado"
  | "caja"
  | "gastos"
  | "evolucion";

interface Tab {
  key: TabKey;
  label: string;
  icon: LucideIcon;
}

/**
 * Las ocho secciones, en el orden en que se preguntan.
 *
 * Primero cuánto se vendió, después cómo y qué; luego lo que está parado
 * —existencias y fiado—, después el control —caja y gastos—, y al final la
 * comparación con los meses anteriores.
 */
const TABS: Tab[] = [
  { key: "resumen", icon: BarChart3, label: "Resumen" },
  { key: "ventas", icon: ShoppingBag, label: "Ventas" },
  { key: "productos", icon: Tags, label: "Productos" },
  { key: "existencias", icon: Boxes, label: "Existencias" },
  { key: "fiado", icon: HandCoins, label: "Fiado" },
  { key: "caja", icon: Wallet, label: "Caja" },
  { key: "gastos", icon: Receipt, label: "Gastos" },
  { key: "evolucion", icon: LineChart, label: "Evolución" },
];

const TABS_ID_PREFIX = "report";

const TAB_ITEMS = TABS.map((tab) => ({
  id: tab.key,
  label: tab.label,
  icon: tab.icon,
}));

/**
 * El mes en curso, desde el primer día hasta `today` (zona de la tienda).
 *
 * Se pone explícito en vez de dejar el rango vacío: el backend usaría el mes en
 * curso igual, pero el campo de fechas diría "Cualquier fecha" y el dueño
 * creería estar viendo todo el histórico.
 */
const buildCurrentMonth = (today: string, monthStart: string): ReportRange => ({
  from: monthStart,
  to: today,
  branchUuid: "",
});

/**
 * Reportes de la tienda.
 *
 * **Cada pestaña pide su consulta cuando se abre**, no al entrar. Son ocho
 * agregaciones distintas y lanzarlas todas de golpe haría que los cuatro
 * números que se miran primero esperaran por el arqueo de todos los turnos y
 * por la lista de deudores. Es la misma partición que tiene el backend
 * (`pos-be/docs/dashboards.md`).
 *
 * Una pestaña visitada **se queda montada y oculta**: volver a ella enseña lo
 * que ya se había traído en vez de recargarlo.
 */
const ReportsView = () => {
  const { today, monthStart } = useStoreToday();
  const { context, isLoading: isShellLoading } = useShell();

  const [range, setRange] = React.useState<ReportRange>(() =>
    buildCurrentMonth(today(), monthStart()),
  );
  const [active, setActive] = React.useState<TabKey>("resumen");
  const [visited, setVisited] = React.useState<TabKey[]>(["resumen"]);

  const open = React.useCallback((key: TabKey): void => {
    setActive(key);
    setVisited((current) =>
      current.includes(key) ? current : [...current, key],
    );
  }, []);

  const store = context?.stores[0];

  const filters: ReportFilters | null = store
    ? {
        storeUuid: store.uuid,
        branchUuid: range.branchUuid || undefined,
        from: range.from || undefined,
        to: range.to || undefined,
      }
    : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reportes"
        description={`Cuánto vendiste, cuánto entró y cuánto te queda.${store ? ` ${store.name}.` : ""}`}
      />

      {isShellLoading ? (
        <div className="space-y-3" role="status" aria-live="polite">
          <div className="h-28 animate-pulse rounded-tarjeta bg-superficie-2" />
          <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
          <span className="sr-only">Cargando la tienda…</span>
        </div>
      ) : !store || !filters ? (
        <div className="rounded-tarjeta border border-borde bg-superficie">
          <EmptyState
            icon={BarChart3}
            title="Todavía no hay una tienda que medir"
            description="Los reportes salen de las ventas de tu tienda. Cuando tengas una asignada, aparecen acá."
          />
        </div>
      ) : (
        <>
          <ReportFiltersBar
            value={range}
            onChange={setRange}
            branches={context?.branches ?? []}
          />

          <Tabs
            ariaLabel="Secciones del reporte"
            idPrefix={TABS_ID_PREFIX}
            items={TAB_ITEMS}
            value={active}
            onChange={(id) => open(id as TabKey)}
          />

          {TABS.map((tab) => (
            <div
              key={tab.key}
              role="tabpanel"
              id={getPanelId(TABS_ID_PREFIX, tab.key)}
              aria-labelledby={getTabId(TABS_ID_PREFIX, tab.key)}
              tabIndex={0}
              hidden={tab.key !== active}
              className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violeta"
            >
              {visited.includes(tab.key) ? (
                <Panel
                  tab={tab.key}
                  filters={filters}
                  isActive={tab.key === active}
                />
              ) : null}
            </div>
          ))}
        </>
      )}
    </div>
  );
};

interface PanelProps {
  tab: TabKey;
  filters: ReportFilters;
  isActive: boolean;
}

/**
 * Qué sección se pinta.
 *
 * `isActive` llega a cada pestaña porque es lo que dispara su consulta: una
 * pestaña montada pero oculta no vuelve a pedir nada al cambiar de filtro hasta
 * que se la mira. Con ocho secciones, cambiar el mes lanzaría ocho consultas de
 * las que se ve una.
 */
const Panel = ({ tab, filters, isActive }: PanelProps) => {
  switch (tab) {
    case "resumen":
      return <SummaryTab filters={filters} isActive={isActive} />;
    case "ventas":
      return <SalesTab filters={filters} isActive={isActive} />;
    case "productos":
      return <ProductsTab filters={filters} isActive={isActive} />;
    case "existencias":
      return (
        <InventoryTab
          storeUuid={filters.storeUuid}
          branchUuid={filters.branchUuid}
          isActive={isActive}
        />
      );
    case "fiado":
      return <CreditTab filters={filters} isActive={isActive} />;
    case "caja":
      return <CashTab filters={filters} isActive={isActive} />;
    case "gastos":
      return <ExpensesTab filters={filters} isActive={isActive} />;
    case "evolucion":
      return (
        <TrendTab
          storeUuid={filters.storeUuid}
          branchUuid={filters.branchUuid}
          isActive={isActive}
        />
      );
  }
};

export default ReportsView;
