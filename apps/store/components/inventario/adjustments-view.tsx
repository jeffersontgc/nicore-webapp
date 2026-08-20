"use client";

import React from "react";
import {
  createAdjustment,
  fetchAdjustmentLines,
  fetchAdjustments,
  type AdjustmentRow,
  type DocumentLine,
} from "@nicore/data";
import { ClipboardCheck, Plus } from "lucide-react";

import AdjustmentDialog from "@/components/inventario/adjustment-dialog";
import DocumentLinesDialog from "@/components/inventario/document-lines-dialog";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import { formatDateTime, signedQuantity } from "@/lib/inventory-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

/**
 * Los ajustes por conteo.
 *
 * La columna que importa es **cuánto costó la diferencia**, no cuántas unidades
 * bailaron: siete clavos y siete sacos de cemento son el mismo número y no el
 * mismo problema. Por eso el valor va con su signo y en color, y las unidades
 * quedan en tenue al lado.
 */
const AdjustmentsView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  const [rows, setRows] = React.useState<AdjustmentRow[]>([]);
  const [total, setTotal] = React.useState<number>(0);
  const [branchUuid, setBranchUuid] = React.useState<string>("");

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState<boolean>(false);
  const [dialogError, setDialogError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const [inspected, setInspected] = React.useState<AdjustmentRow | null>(null);
  const [lines, setLines] = React.useState<DocumentLine[] | null>(null);

  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    fetchAdjustments({
      storeUuid: store.uuid,
      branchUuid: branchUuid || undefined,
      take: 50,
    })
      .then((page) => {
        if (!active) return;
        setRows(page.data);
        setTotal(page.total);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorText(error));
      })
      .finally(() => {
        if (active) setIsResolved(true);
      });

    return (): void => {
      active = false;
    };
  }, [store, branchUuid, reloadToken]);

  const save = async (values: {
    branchUuid: string;
    reason: string;
    notes: string;
    lines: Array<{ variantUuid: string; countedQuantity: number }>;
  }): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    setDialogError(null);
    try {
      const created = await createAdjustment({
        storeUuid: store.uuid,
        branchUuid: values.branchUuid,
        reason: values.reason,
        ...(values.notes && { notes: values.notes }),
        lines: values.lines,
      });
      setIsCreating(false);
      setToast(created.message);
      window.setTimeout(() => setToast(null), 5000);
      reload();
    } catch (error: unknown) {
      setDialogError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const inspect = async (row: AdjustmentRow): Promise<void> => {
    if (!store) return;
    setInspected(row);
    setLines(null);
    setLines(await fetchAdjustmentLines(store.uuid, row.uuid).catch(() => []));
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-10 w-64 animate-pulse rounded-campo bg-superficie-2" />
        <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando los ajustes…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const columns: Column<AdjustmentRow>[] = [
    {
      key: "numero",
      header: "Ajuste",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra font-medium text-texto">{row.adjustmentNumber}</p>
          <p className="truncate text-xs text-tenue">
            {formatDateTime(row.createdAt)}
            {row.userName ? ` · ${row.userName}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "motivo",
      header: "Motivo",
      render: (row) => (
        <span className="truncate text-texto">{row.reason ?? "—"}</span>
      ),
    },
    {
      key: "sucursal",
      header: "Sucursal",
      hideBelow: "lg",
      render: (row) => <span className="text-tenue">{row.branchName}</span>,
    },
    {
      key: "lineas",
      header: "Contado",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {row.lineCount}
          {row.changedCount > 0 ? (
            <span className="block text-[11px] text-aviso">
              {row.changedCount} con diferencia
            </span>
          ) : (
            <span className="block text-[11px] text-exito">todo cuadró</span>
          )}
        </span>
      ),
    },
    {
      key: "diferencia",
      header: "Diferencia",
      align: "right",
      render: (row) =>
        row.changedCount === 0 ? (
          <StatusChip tone="exito" label="Cuadró" />
        ) : (
          <div className="flex flex-col items-end">
            <b
              className={`cifra font-semibold whitespace-nowrap ${
                row.valueDifference < 0 ? "text-error" : "text-exito"
              }`}
            >
              {row.valueDifference < 0 ? "− " : "+ "}
              <Money amount={Math.abs(row.valueDifference)} />
            </b>
            <span className="cifra text-[11px] text-tenue">
              {signedQuantity(row.netDifference)} unidades
            </span>
          </div>
        ),
    },
    {
      key: "ver",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="md" variant="ghost" onClick={() => void inspect(row)}>
          Ver
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Ajustes de inventario
          </h1>
          <p className="text-sm text-tenue">
            Cuando lo que hay en el estante no es lo que dice el sistema, se
            cuenta y se corrige. Cada corrección queda con su motivo y su firma.
          </p>
        </div>

        {isOwner ? (
          <Button
            size="md"
            onClick={() => {
              setDialogError(null);
              setIsCreating(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Contar el estante
          </Button>
        ) : null}
      </header>

      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-tarjeta border border-exito/30 bg-exito/10 px-4 py-3 text-sm font-medium text-exito"
        >
          {toast}
        </p>
      ) : null}

      {loadError ? <ErrorNote message={loadError} /> : null}

      <Section
        title="Ajustes registrados"
        description={
          total > 0
            ? `${total} ${total === 1 ? "ajuste" : "ajustes"}`
            : undefined
        }
        aside={
          branches.length > 1 ? (
            <select
              value={branchUuid}
              onChange={(e) => setBranchUuid(e.target.value)}
              aria-label="Sucursal"
              className="h-10 rounded-campo border border-borde bg-superficie-2 px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            >
              <option value="">Todas las sucursales</option>
              {branches.map((branch) => (
                <option key={branch.uuid} value={branch.uuid}>
                  {branch.name}
                </option>
              ))}
            </select>
          ) : null
        }
        flush
      >
        {rows.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="Todavía no se ha ajustado nada"
            description={
              isOwner
                ? "Cuando el estante no cuadre con el sistema, contalo acá y la diferencia queda registrada."
                : "Los ajustes de inventario los registra el dueño."
            }
          />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            rowKey={(row) => row.uuid}
            caption="Ajustes de inventario con su motivo y el valor de la diferencia"
            minWidth="52rem"
          />
        )}
      </Section>

      {isCreating ? (
        <AdjustmentDialog
          storeUuid={store.uuid}
          branches={branches}
          onClose={() => setIsCreating(false)}
          onSave={(values) => void save(values)}
          isBusy={isBusy}
          error={dialogError}
        />
      ) : null}

      {inspected ? (
        <DocumentLinesDialog
          title={inspected.adjustmentNumber}
          subtitle={`${inspected.reason ?? "Ajuste"} · ${inspected.branchName} · ${formatDateTime(inspected.createdAt)}`}
          kind="count"
          lines={lines}
          onClose={() => {
            setInspected(null);
            setLines(null);
          }}
        />
      ) : null}
    </div>
  );
};

export default AdjustmentsView;
