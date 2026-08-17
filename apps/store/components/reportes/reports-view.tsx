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
} from "lucide-react";

import CashTab from "@/components/reportes/cash-tab";
import CreditTab from "@/components/reportes/credit-tab";
import ExpensesTab from "@/components/reportes/expenses-tab";
import InventoryTab from "@/components/reportes/inventory-tab";
import ProductsTab from "@/components/reportes/products-tab";
import ReportFiltersBar, {
  type ReportRange,
} from "@/components/reportes/report-filters";
import SalesTab from "@/components/reportes/sales-tab";
import SummaryTab from "@/components/reportes/summary-tab";
import TrendTab from "@/components/reportes/trend-tab";
import EmptyState from "@/components/ui/empty-state";
import { useShell } from "@/components/layout/shell-provider";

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
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

/**
 * Las ocho secciones, en el orden en que se preguntan.
 *
 * Primero cuánto se vendió, después cómo y qué; luego lo que está parado
 * —existencias y fiado—, después el control —caja y gastos—, y al final la
 * comparación con los meses anteriores.
 */
const TABS: Tab[] = [
  { key: "resumen", label: "Resumen", icon: BarChart3 },
  { key: "ventas", label: "Ventas", icon: ShoppingBag },
  { key: "productos", label: "Productos", icon: Tags },
  { key: "existencias", label: "Existencias", icon: Boxes },
  { key: "fiado", label: "Fiado", icon: HandCoins },
  { key: "caja", label: "Caja", icon: Wallet },
  { key: "gastos", label: "Gastos", icon: Receipt },
  { key: "evolucion", label: "Evolución", icon: LineChart },
];

/** `Date` → `YYYY-MM-DD` en hora local, que es lo que entiende el backend. */
const toISODate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/**
 * El mes en curso.
 *
 * Se pone explícito en vez de dejar el rango vacío: el backend usaría el mes en
 * curso igual, pero el campo de fechas diría "Cualquier fecha" y el dueño
 * creería estar viendo todo el histórico.
 */
const currentMonth = (): ReportRange => {
  const now = new Date();
  return {
    from: toISODate(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toISODate(now),
    branchUuid: "",
  };
};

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
  const { context, isLoading: isShellLoading } = useShell();

  const [range, setRange] = React.useState<ReportRange>(currentMonth);
  const [active, setActive] = React.useState<TabKey>("resumen");
  const [visited, setVisited] = React.useState<TabKey[]>(["resumen"]);

  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const open = React.useCallback((key: TabKey): void => {
    setActive(key);
    setVisited((current) =>
      current.includes(key) ? current : [...current, key],
    );
  }, []);

  /**
   * Recorrido con flechas, como pide el patrón de pestañas.
   *
   * Sin esto el tabulador entra a los ocho botones uno a uno antes de llegar al
   * contenido, que es exactamente lo que el patrón evita.
   */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const index = TABS.findIndex((tab) => tab.key === active);
    let next = index;

    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;

    event.preventDefault();
    open(TABS[next].key);
    tabRefs.current[TABS[next].key]?.focus();
  };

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
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Reportes
        </h1>
        <p className="text-[15px] text-tenue">
          Cuánto vendiste, cuánto entró y cuánto te queda.
          {store ? ` ${store.name}.` : ""}
        </p>
      </header>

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

          {/* La barra tiene su propio scroll horizontal: ocho pestañas no caben
              en un teléfono y partirlas en dos filas mueve el contenido de
              sitio cada vez que se cambia de una. */}
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div
              role="tablist"
              aria-label="Secciones del reporte"
              onKeyDown={handleKeyDown}
              className="flex w-max min-w-full gap-1 border-b border-borde"
            >
              {TABS.map((tab) => {
                const isActive: boolean = tab.key === active;
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.key}
                    ref={(node) => {
                      tabRefs.current[tab.key] = node;
                    }}
                    type="button"
                    role="tab"
                    id={`tab-${tab.key}`}
                    aria-selected={isActive}
                    aria-controls={`panel-${tab.key}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => open(tab.key)}
                    className={`-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta ${
                      isActive
                        ? "border-violeta text-violeta-texto"
                        : "border-transparent text-tenue hover:text-texto"
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {TABS.map((tab) => (
            <div
              key={tab.key}
              role="tabpanel"
              id={`panel-${tab.key}`}
              aria-labelledby={`tab-${tab.key}`}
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
