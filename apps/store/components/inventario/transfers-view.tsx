"use client";

import React from "react";
import {
  cancelTransfer,
  createTransfer,
  fetchTransferLines,
  fetchTransfers,
  receiveTransfer,
  shipTransfer,
  type DocumentLine,
  type TransferRow,
  type TransferStatus,
} from "@nicore/data";
import { ArrowLeftRight, Plus } from "lucide-react";

import DocumentLinesDialog from "@/components/inventario/document-lines-dialog";
import ReceiveDialog from "@/components/inventario/receive-dialog";
import TransferDialog from "@/components/inventario/transfer-dialog";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import {
  formatDateTime,
  formatQuantity,
  TRANSFER_STATUS,
} from "@/lib/inventory-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type Panel = null | "create" | "receive" | "lines";

/**
 * Los traslados entre sucursales.
 *
 * El estado no es decoración: **es la acción disponible**. Sin enviar se envía,
 * en camino se recibe, recibido no se toca. Por eso el botón de cada fila
 * cambia con el estado en vez de ofrecer siempre las tres cosas y fallar en dos.
 *
 * La columna de cantidades enseña las tres —pedido, enviado, recibido— porque la
 * diferencia entre ellas es la información: lo que se pidió y no se envió es un
 * faltante en el origen, y lo que se envió y no llegó se perdió en el camino.
 */
const TransfersView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  const [rows, setRows] = React.useState<TransferRow[]>([]);
  const [total, setTotal] = React.useState<number>(0);
  const [status, setStatus] = React.useState<TransferStatus | "">("");

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const [active, setActive] = React.useState<TransferRow | null>(null);
  const [lines, setLines] = React.useState<DocumentLine[] | null>(null);

  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  const notify = (message: string | null): void => {
    setToast(message);
    window.setTimeout(() => setToast(null), 5000);
  };

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    fetchTransfers({
      storeUuid: store.uuid,
      status: status || undefined,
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
  }, [store, status, reloadToken]);

  const run = async (
    action: () => Promise<{ message: string | null }>,
  ): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const result = await action();
      setPanel(null);
      setActive(null);
      setLines(null);
      notify(result.message);
      reload();
    } catch (error: unknown) {
      setPanelError(errorText(error));
      // Las acciones de fila no tienen diálogo donde enseñar el error, así que
      // sube al aviso de la página en vez de perderse.
      if (panel === null) setLoadError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const openReceive = async (row: TransferRow): Promise<void> => {
    if (!store) return;
    setActive(row);
    setLines(null);
    setPanelError(null);
    setPanel("receive");
    setLines(await fetchTransferLines(store.uuid, row.uuid).catch(() => []));
  };

  const openLines = async (row: TransferRow): Promise<void> => {
    if (!store) return;
    setActive(row);
    setLines(null);
    setPanel("lines");
    setLines(await fetchTransferLines(store.uuid, row.uuid).catch(() => []));
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-10 w-64 animate-pulse rounded-campo bg-superficie-2" />
        <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando los traslados…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  if (branches.length < 2) {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Traslados
          </h1>
          <p className="text-sm text-tenue">Mover mercadería entre sucursales.</p>
        </header>

        <EmptyState
          icon={ArrowLeftRight}
          title="Hace falta una segunda sucursal"
          description="Un traslado mueve mercadería de una sucursal a otra. Con una sola no hay a dónde moverla."
        />
      </div>
    );
  }

  const columns: Column<TransferRow>[] = [
    {
      key: "numero",
      header: "Traslado",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra font-medium text-texto">{row.transferNumber}</p>
          <p className="truncate text-xs text-tenue">
            {formatDateTime(row.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "ruta",
      header: "Ruta",
      render: (row) => (
        <span className="truncate text-texto">
          {row.sourceBranchName}
          <span className="text-tenue"> → </span>
          {row.destinationBranchName}
        </span>
      ),
    },
    {
      key: "cantidades",
      header: "Cantidades",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <div className="flex flex-col items-end text-xs">
          <span className="cifra text-tenue">
            pedido {formatQuantity(row.requestedTotal)}
          </span>
          {row.shippedTotal > 0 ? (
            <span className="cifra text-tenue">
              enviado {formatQuantity(row.shippedTotal)}
            </span>
          ) : null}
          {row.status === "RECEIVED" ? (
            <span
              className={`cifra font-semibold ${
                row.receivedTotal < row.shippedTotal
                  ? "text-error"
                  : "text-exito"
              }`}
            >
              llegó {formatQuantity(row.receivedTotal)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      render: (row) => (
        <StatusChip
          tone={TRANSFER_STATUS[row.status].tone}
          label={TRANSFER_STATUS[row.status].label}
        />
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          <Button size="md" variant="ghost" onClick={() => void openLines(row)}>
            Ver
          </Button>

          {row.status === "DRAFT" && isOwner ? (
            <>
              <Button
                size="md"
                onClick={() =>
                  void run(() => shipTransfer(store.uuid, row.uuid))
                }
                disabled={isBusy}
              >
                Enviar
              </Button>
              <Button
                size="md"
                variant="ghost"
                disabled={isBusy}
                onClick={() => {
                  const reason = prompt(
                    `¿Por qué se cancela ${row.transferNumber}?`,
                  );
                  if (!reason || reason.trim().length < 4) return;
                  void run(() =>
                    cancelTransfer(store.uuid, row.uuid, reason.trim()),
                  );
                }}
              >
                Cancelar
              </Button>
            </>
          ) : null}

          {row.status === "IN_TRANSIT" ? (
            <Button
              size="md"
              onClick={() => void openReceive(row)}
              disabled={isBusy}
            >
              Recibir
            </Button>
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Traslados
          </h1>
          <p className="text-sm text-tenue">
            Mover mercadería entre sucursales. Sale de una hoy y llega a la otra
            cuando alguien la recibe.
          </p>
        </div>

        {isOwner ? (
          <Button
            size="md"
            onClick={() => {
              setPanelError(null);
              setPanel("create");
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Nuevo traslado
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
        title="Traslados"
        description={
          total > 0
            ? `${total} ${total === 1 ? "traslado" : "traslados"}`
            : undefined
        }
        aside={
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as TransferStatus | "")}
            aria-label="Estado"
            className="h-10 rounded-campo border border-borde bg-superficie-2 px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Todos los estados</option>
            <option value="DRAFT">Sin enviar</option>
            <option value="IN_TRANSIT">En camino</option>
            <option value="RECEIVED">Recibidos</option>
            <option value="CANCELLED">Cancelados</option>
          </select>
        }
        flush
      >
        {rows.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="Todavía no hay traslados"
            description={
              isOwner
                ? "Armá uno para mover mercadería de una sucursal a otra."
                : "Los traslados los arma el dueño."
            }
          />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            rowKey={(row) => row.uuid}
            caption="Traslados entre sucursales con su estado y sus cantidades"
            minWidth="52rem"
          />
        )}
      </Section>

      {panel === "create" ? (
        <TransferDialog
          storeUuid={store.uuid}
          branches={branches}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              createTransfer({
                storeUuid: store.uuid,
                sourceBranchUuid: values.sourceBranchUuid,
                destinationBranchUuid: values.destinationBranchUuid,
                ...(values.notes && { notes: values.notes }),
                lines: values.lines,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "receive" && active ? (
        <ReceiveDialog
          transfer={active}
          lines={lines}
          onClose={() => {
            setPanel(null);
            setActive(null);
            setLines(null);
          }}
          onConfirm={(values) =>
            void run(() =>
              receiveTransfer({
                storeUuid: store.uuid,
                uuid: active.uuid,
                lines: values.lines,
                ...(values.notes && { notes: values.notes }),
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "lines" && active ? (
        <DocumentLinesDialog
          title={active.transferNumber}
          subtitle={`${active.sourceBranchName} → ${active.destinationBranchName} · ${TRANSFER_STATUS[active.status].label}`}
          kind="transfer"
          lines={lines}
          onClose={() => {
            setPanel(null);
            setActive(null);
            setLines(null);
          }}
        />
      ) : null}
    </div>
  );
};

export default TransfersView;
