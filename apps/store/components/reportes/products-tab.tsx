"use client";

import React from "react";
import {
  fetchProductPerformance,
  type CategoryRow,
  type ProductRow,
  type ReportFilters,
} from "@nicore/data";
import { PackageSearch } from "lucide-react";

import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import Table, { type Column } from "@/components/ui/table";
import ReportState from "@/components/reportes/report-state";
import useReport from "@/hooks/useReport";
import {
  currencySymbol,
  formatPercent,
  formatQuantity,
} from "@/lib/report-labels";

interface Props {
  filters: ReportFilters;
  isActive: boolean;
}

const TOP = 10;

type Ranking = "revenue" | "quantity" | "profit";

const RANKINGS: Array<{ key: Ranking; label: string; description: string }> = [
  {
    key: "revenue",
    label: "Los que más facturan",
    description: "Ordenados por lo que ingresaron, sin impuesto.",
  },
  {
    key: "quantity",
    label: "Los que más salen",
    description: "Ordenados por unidades. No son los mismos que facturan más.",
  },
  {
    key: "profit",
    label: "Los que más dejan",
    description:
      "Ordenados por utilidad. Un producto puede facturar mucho y dejar poco.",
  },
];

/**
 * Qué se vendió.
 *
 * Los tres rankings están separados porque **son conjuntos distintos**: un
 * quintal de arroz factura mucho y deja poco; un paquete de chicles al revés.
 * Enseñar solo uno hace tomar la decisión de compra con la mitad del dato.
 */
const ProductsTab = ({ filters, isActive }: Props) => {
  const [ranking, setRanking] = React.useState<Ranking>("revenue");

  const query = useReport(
    `products:${JSON.stringify(filters)}`,
    () => fetchProductPerformance({ ...filters, limit: TOP }),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.period.currencyCode ?? "NIO");

  const rows: ProductRow[] = data
    ? ranking === "revenue"
      ? data.topByRevenue
      : ranking === "quantity"
        ? data.topByQuantity
        : data.topByProfit
    : [];

  const productColumns: Column<ProductRow>[] = [
    {
      key: "name",
      header: "Producto",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">
            {row.productName}
            {row.variantName ? (
              <span className="text-tenue"> · {row.variantName}</span>
            ) : null}
          </p>
          <p className="cifra truncate text-xs text-tenue">
            {row.sku}
            {row.categoryName ? ` · ${row.categoryName}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "quantity",
      header: "Unidades",
      align: "right",
      render: (row) => (
        <span className="cifra text-tenue">{formatQuantity(row.quantity)}</span>
      ),
    },
    {
      key: "revenue",
      header: "Ingreso",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.revenue} currency={currency} />
        </span>
      ),
    },
    {
      key: "profit",
      header: "Utilidad",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className={row.profit >= 0 ? "text-exito" : "text-error"}>
          <Money amount={row.profit} currency={currency} />
        </span>
      ),
    },
    {
      key: "margin",
      header: "Margen",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra text-tenue">{formatPercent(row.margin)}</span>
      ),
    },
    {
      key: "saleCount",
      header: "Tickets",
      align: "right",
      hideBelow: "lg",
      render: (row) => <span className="cifra text-tenue">{row.saleCount}</span>,
    },
  ];

  const categoryColumns: Column<CategoryRow>[] = [
    {
      key: "name",
      header: "Categoría",
      render: (row) => (
        <span className="font-medium text-texto">{row.categoryName}</span>
      ),
    },
    {
      key: "quantity",
      header: "Unidades",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className="cifra text-tenue">{formatQuantity(row.quantity)}</span>
      ),
    },
    {
      key: "profit",
      header: "Utilidad",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className={row.profit >= 0 ? "text-exito" : "text-error"}>
          <Money amount={row.profit} currency={currency} />
        </span>
      ),
    },
    {
      key: "revenue",
      header: "Ingreso",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.revenue} currency={currency} />
        </span>
      ),
    },
  ];

  return (
    <ReportState
      isLoading={query.isLoading}
      error={query.error}
      onRetry={query.reload}
      isReady={Boolean(data)}
      skeletonRows={3}
    >
      {data ? (
        <>
          <Section
            title="Ranking"
            description={
              RANKINGS.find((option) => option.key === ranking)?.description
            }
            aside={
              <div
                role="group"
                aria-label="Criterio del ranking"
                className="flex flex-wrap gap-1.5"
              >
                {RANKINGS.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={ranking === option.key}
                    onClick={() => setRanking(option.key)}
                    className={`h-9 rounded-campo border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                      ranking === option.key
                        ? "border-violeta bg-violeta-suave text-violeta-texto"
                        : "border-borde text-tenue hover:border-violeta/40 hover:text-texto"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            }
            flush
          >
            {rows.length ? (
              <Table
                columns={productColumns}
                rows={rows}
                rowKey={(row) => row.variantUuid}
                caption={`Productos, ${RANKINGS.find((o) => o.key === ranking)?.label.toLowerCase()}`}
                minWidth="38rem"
              />
            ) : (
              <EmptyState
                icon={PackageSearch}
                title="No se vendió nada en el período"
                description="Probá con un rango más amplio."
              />
            )}
          </Section>

          <Section title="Por categoría" flush>
            {data.byCategory.length ? (
              <Table
                columns={categoryColumns}
                rows={data.byCategory}
                rowKey={(row) => row.categoryUuid ?? "sin-categoria"}
                caption="Ventas por categoría"
                minWidth="28rem"
              />
            ) : (
              <EmptyState title="Sin ventas que agrupar" />
            )}
          </Section>

          {/* La pregunta que nadie hace y la que libera capital. */}
          {data.unsoldVariants > 0 ? (
            <p className="rounded-tarjeta border border-borde bg-superficie px-4 py-3 text-sm text-tenue">
              <strong className="font-semibold text-texto">
                {data.unsoldVariants}
              </strong>{" "}
              {data.unsoldVariants === 1
                ? "producto activo no se vendió"
                : "productos activos no se vendieron"}{" "}
              ni una vez en el período. Es plata parada en el estante — mirá la
              pestaña de existencias para ver cuánta.
            </p>
          ) : null}
        </>
      ) : null}
    </ReportState>
  );
};

export default ProductsTab;
