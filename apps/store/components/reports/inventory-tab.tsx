"use client";

import { fetchInventoryReport, type StockRow } from "@nicore/data";
import { Boxes, PackageCheck } from "lucide-react";

import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import ReportState from "@/components/reports/report-state";
import useReport from "@/hooks/useReport";
import { currencySymbol, formatQuantity } from "@/lib/report-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  storeUuid: string;
  branchUuid?: string;
  isActive: boolean;
}

const STALE_DAYS = 60;
const LIMIT = 20;

/**
 * Existencias: la foto de hoy.
 *
 * **No lleva el filtro de fechas de la cabecera**, y hay que decirlo en
 * pantalla: el modelo no guarda histórico de saldos, así que "el inventario a
 * fin de junio" no existe. Un reporte que aceptara el rango sin usarlo haría
 * creer que sí.
 */
const InventoryTab = ({ storeUuid, branchUuid, isActive }: Props) => {
  const query = useReport(
    `inventory:${storeUuid}:${branchUuid ?? ""}`,
    () =>
      fetchInventoryReport({
        storeUuid,
        branchUuid,
        staleDays: STALE_DAYS,
        limit: LIMIT,
      }),
    isActive,
  );

  const data = query.data;
  const currency: string = currencySymbol(data?.currencyCode ?? "NIO");

  /**
   * Las dos tablas comparten producto, existencia y valor, y cambian la última
   * columna: en la de reposición importa cuánto falta para el mínimo; en la de
   * rotación, cuántos días lleva parado.
   */
  const columns = (kind: "low" | "stale"): Column<StockRow>[] => [
    {
      key: "name",
      header: "Producto",
      render: (row) => (
        <div className="min-w-0">
          <TruncatedText className="font-medium text-texto">
            {row.productName}
            {row.variantName ? (
              <span className="text-tenue"> · {row.variantName}</span>
            ) : null}
          </TruncatedText>
          <p className="cifra truncate text-xs text-tenue">
            {row.sku} · {row.branchName}
          </p>
        </div>
      ),
    },
    {
      key: "quantity",
      header: "Existencia",
      align: "right",
      render: (row) => (
        <span className="cifra font-semibold">
          {formatQuantity(row.quantity)}
        </span>
      ),
    },
    {
      key: "value",
      header: "Valor a costo",
      align: "right",
      hideBelow: "sm",
      render: (row) => (
        <span className="text-tenue">
          <Money amount={row.quantity * row.averageCost} currency={currency} />
        </span>
      ),
    },
    kind === "low"
      ? {
          key: "state",
          header: "Mínimo",
          align: "right",
          render: (row) => (
            <span className="inline-flex items-center gap-2">
              <span className="cifra text-tenue">
                {formatQuantity(Math.max(row.minimumStock, row.reorderPoint))}
              </span>
              {row.quantity <= 0 ? (
                <StatusChip tone="error" label="Agotado" />
              ) : (
                <StatusChip tone="aviso" label="Bajo" />
              )}
            </span>
          ),
        }
      : {
          key: "days",
          header: "Sin salir",
          align: "right",
          render: (row) => (
            <span className="cifra text-tenue">
              {row.daysWithoutMovement === null
                ? "nunca salió"
                : `${row.daysWithoutMovement} días`}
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
          <p className="text-xs text-tenue">
            Las existencias son de <strong>hoy</strong>, no del período elegido
            arriba: el sistema no guarda cuánto había en una fecha pasada.
          </p>

          <StatGrid columns={4}>
            <StatCard
              bare
              label="Valor a costo"
              icon={Boxes}
              value={
                <Money amount={data.stockValueAtCost} currency={currency} />
              }
              hint={`${formatQuantity(data.totalUnits)} unidades en ${data.variantCount} productos`}
            />
            <StatCard
              bare
              label="Valor a precio"
              value={
                <Money amount={data.stockValueAtRetail} currency={currency} />
              }
              hint="Si se vendiera todo al precio base"
            />
            <StatCard
              bare
              label="Bajo mínimo"
              value={<span className="cifra">{data.lowStockCount}</span>}
              tone={data.lowStockCount > 0 ? "warning" : "success"}
              hint={
                data.outOfStockCount > 0
                  ? `${data.outOfStockCount} agotados`
                  : "Ninguno agotado"
              }
            />
            <StatCard
              bare
              label="Sin rotación"
              value={<span className="cifra">{data.staleCount}</span>}
              tone={data.staleCount > 0 ? "warning" : "neutral"}
              hint={`Sin salir en ${data.staleDays} días`}
            />
          </StatGrid>

          <Section
            title="Hay que reponer"
            description="Primero lo que está más por debajo de su mínimo."
            flush
          >
            {data.lowStock.length ? (
              <Table
                columns={columns("low")}
                rows={data.lowStock}
                rowKey={(row) => `${row.variantUuid}-${row.branchName}`}
                caption="Productos bajo el mínimo"
                minWidth="34rem"
              />
            ) : (
              <EmptyState
                icon={PackageCheck}
                title="Nada bajo el mínimo"
                description="Todo lo que tiene mínimo configurado está por encima."
              />
            )}
          </Section>

          <Section
            title="No rota"
            description={`Con existencia y sin una sola salida en ${data.staleDays} días. Primero lo que más plata tiene parada.`}
            flush
          >
            {data.stale.length ? (
              <Table
                columns={columns("stale")}
                rows={data.stale}
                rowKey={(row) => `${row.variantUuid}-${row.branchName}`}
                caption="Productos sin rotación"
                minWidth="34rem"
              />
            ) : (
              <EmptyState
                icon={PackageCheck}
                title="Todo se está moviendo"
                description={`No hay productos parados más de ${data.staleDays} días.`}
              />
            )}
          </Section>
        </>
      ) : null}
    </ReportState>
  );
};

export default InventoryTab;
