"use client";

import {
  fetchExpensesReport,
  type ExpenseCategoryRow,
  type ReportFilters,
  type SupplierRow,
} from "@nicore/data";
import { Receipt, ShoppingCart } from "lucide-react";

import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import Table, { type Column } from "@/components/ui/table";
import ReportState from "@/components/reportes/report-state";
import useReport from "@/hooks/useReport";
import { currencySymbol } from "@/lib/report-labels";

interface Props {
  filters: ReportFilters;
  isActive: boolean;
}

const TOP = 15;

/**
 * Salidas del período.
 *
 * **Gastos y compras van contados aparte, y no se suman.** El gasto se consume
 * —luz, alquiler, transporte— y la compra es mercadería que sigue siendo tuya,
 * en el estante. Juntarlos en un solo número haría creer que el negocio perdió
 * plata el mes que se abasteció.
 */
const ExpensesTab = ({ filters, isActive }: Props) => {
  const query = useReport(
    `expenses:${JSON.stringify(filters)}`,
    () => fetchExpensesReport({ ...filters, limit: TOP }),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.period.currencyCode ?? "NIO");

  const categoryColumns: Column<ExpenseCategoryRow>[] = [
    {
      key: "name",
      header: "Categoría",
      render: (row) => (
        <span className="font-medium text-texto">{row.categoryName}</span>
      ),
    },
    {
      key: "count",
      header: "Gastos",
      align: "right",
      render: (row) => <span className="cifra text-tenue">{row.count}</span>,
    },
    {
      key: "amount",
      header: "Monto",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.amount} currency={currency} />
        </span>
      ),
    },
  ];

  const supplierColumns: Column<SupplierRow>[] = [
    {
      key: "name",
      header: "Proveedor",
      render: (row) => (
        <span className="font-medium text-texto">{row.name}</span>
      ),
    },
    {
      key: "count",
      header: "Compras",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className="cifra text-tenue">{row.purchaseCount}</span>
      ),
    },
    {
      key: "outstanding",
      header: "Le debés",
      align: "right",
      render: (row) => (
        <span className={row.outstanding > 0 ? "text-aviso" : "text-tenue"}>
          <Money amount={row.outstanding} currency={currency} />
        </span>
      ),
    },
    {
      key: "purchased",
      header: "Comprado",
      align: "right",
      render: (row) => (
        <span className="font-semibold">
          <Money amount={row.purchased} currency={currency} />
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
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Gastos"
              icon={Receipt}
              value={<Money amount={data.expenseTotal} currency={currency} />}
              hint={`${data.expenseCount} registrados`}
            />
            <StatCard
              label="Gastos por pagar"
              value={
                <Money amount={data.expenseOutstanding} currency={currency} />
              }
              tone={data.expenseOutstanding > 0 ? "warning" : "success"}
            />
            <StatCard
              label="Compras"
              icon={ShoppingCart}
              value={<Money amount={data.purchaseTotal} currency={currency} />}
              hint={`${data.purchaseCount} facturas de proveedor`}
            />
            <StatCard
              label="Debés a proveedores"
              value={
                <Money amount={data.purchaseOutstanding} currency={currency} />
              }
              tone={data.purchaseOutstanding > 0 ? "warning" : "success"}
            />
          </div>

          <p className="text-xs text-tenue">
            Las compras no son un gasto: es mercadería que sigue siendo tuya, en
            el estante. Solo los gastos entran en el resultado del período.
          </p>

          <Section
            title="Gastos por categoría"
            description="En qué se va la plata que no es mercadería."
            flush
          >
            {data.byCategory.length ? (
              <Table
                columns={categoryColumns}
                rows={data.byCategory}
                rowKey={(row) => row.categoryUuid ?? "sin-categoria"}
                caption="Gastos por categoría"
                minWidth="24rem"
              />
            ) : (
              <EmptyState
                icon={Receipt}
                title="Sin gastos en el período"
                description="Los borradores y los anulados no cuentan."
              />
            )}
          </Section>

          <Section
            title="Compras por proveedor"
            description="Y cuánto queda debiéndole a cada uno."
            flush
          >
            {data.bySupplier.length ? (
              <Table
                columns={supplierColumns}
                rows={data.bySupplier}
                rowKey={(row) => row.supplierUuid}
                caption="Compras por proveedor"
                minWidth="28rem"
              />
            ) : (
              <EmptyState
                icon={ShoppingCart}
                title="Sin compras en el período"
              />
            )}
          </Section>
        </>
      ) : null}
    </ReportState>
  );
};

export default ExpensesTab;
