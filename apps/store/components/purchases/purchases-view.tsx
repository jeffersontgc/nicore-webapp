"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  cancelPurchaseInvoice,
  cancelPurchaseOrder,
  closePurchaseOrder,
  confirmPurchaseOrder,
  createPurchaseInvoice,
  createPurchaseOrder,
  createPurchaseReturn,
  fetchInvoiceLines,
  fetchInvoicePayments,
  fetchOrderLines,
  fetchPayables,
  fetchPurchaseInvoices,
  fetchPurchaseOrders,
  fetchPurchaseReceipts,
  fetchPurchaseReturnLines,
  fetchPurchaseReturns,
  fetchReceiptLines,
  payPurchaseInvoice,
  receivePurchase,
  sendPurchaseOrder,
  type PayableRow,
  type PurchaseInvoiceRow,
  type PurchaseLine,
  type PurchaseOrderRow,
  type PurchasePaymentRow,
  type PurchaseReceiptRow,
  type PurchaseReturnRow,
} from "@nicore/data";
import {
  ClipboardList,
  CornerUpLeft,
  FileText,
  PackageCheck,
  Plus,
  Search,
} from "lucide-react";

import IrWithholdingCell from "@/components/ir-withholdings/ir-withholding-cell";
import InvoiceDialog from "@/components/purchases/invoice-dialog";
import OrderDialog from "@/components/purchases/order-dialog";
import PayDialog from "@/components/purchases/pay-dialog";
import PurchaseLinesDialog from "@/components/purchases/purchase-lines-dialog";
import ReceiveDialog from "@/components/purchases/receive-dialog";
import ReturnDialog from "@/components/purchases/return-dialog";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import {
  VAT_CREDIT_STATUS_LABEL,
  VAT_CREDIT_STATUS_TONE,
} from "@/lib/fiscal-labels";
import {
  dueState,
  formatDate,
  formatDateTime,
  formatQuantity,
  INVOICE_STATUS,
  ORDER_STATUS,
} from "@/lib/purchase-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type Tab = "payables" | "invoices" | "orders" | "receipts" | "returns";
type Panel =
  null | "order" | "receive" | "invoice" | "pay" | "return" | "lines";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "payables", label: "Por pagar" },
  { id: "invoices", label: "Facturas" },
  { id: "orders", label: "Pedidos" },
  { id: "receipts", label: "Entradas" },
  { id: "returns", label: "Devoluciones" },
];

/**
 * Compras.
 *
 * **Abre en "por pagar"** y no en la lista de pedidos, porque esa es la pregunta
 * con la que alguien entra a esta pantalla el lunes por la mañana: a quién hay
 * que pagarle y cuánto está vencido. Los pedidos y las entradas son el trabajo
 * del día, y están una pestaña al lado.
 *
 * Las cinco pestañas son las cinco patas del ciclo, en el orden en que ocurren
 * hacia atrás: se debe → se facturó → se pidió → llegó → se devolvió.
 */
const PurchasesView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  // La ficha del proveedor enlaza aquí con `?proveedor=<uuid>`. El filtro vive
  // en la URL y no en el estado para que ese enlace funcione: un filtro que solo
  // existe en memoria convierte "ver sus compras" en "ver todas las compras".
  const router = useRouter();
  const searchParams = useSearchParams();
  const supplierUuid = searchParams.get("proveedor") ?? "";

  const [tab, setTab] = React.useState<Tab>("payables");
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const selectedBranch = branchUuid || branches[0]?.uuid || "";

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [onlyPending, setOnlyPending] = React.useState<boolean>(false);

  const [payables, setPayables] = React.useState<PayableRow[]>([]);
  const [invoices, setInvoices] = React.useState<PurchaseInvoiceRow[]>([]);
  const [invoiceTotals, setInvoiceTotals] = React.useState<{
    pending: number;
    overdue: number;
  }>({ pending: 0, overdue: 0 });
  const [orders, setOrders] = React.useState<PurchaseOrderRow[]>([]);
  const [receipts, setReceipts] = React.useState<PurchaseReceiptRow[]>([]);
  const [returns, setReturns] = React.useState<PurchaseReturnRow[]>([]);

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  // El documento sobre el que actúa el diálogo abierto.
  const [activeOrder, setActiveOrder] = React.useState<PurchaseOrderRow | null>(
    null,
  );
  const [activeReceipt, setActiveReceipt] =
    React.useState<PurchaseReceiptRow | null>(null);
  const [activeInvoice, setActiveInvoice] =
    React.useState<PurchaseInvoiceRow | null>(null);
  const [lines, setLines] = React.useState<PurchaseLine[] | null>(null);
  const [payments, setPayments] = React.useState<PurchasePaymentRow[] | null>(
    null,
  );
  const [linesMeta, setLinesMeta] = React.useState<{
    title: string;
    subtitle: string;
    kind: "order" | "receipt" | "invoice" | "return";
  } | null>(null);

  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  const notify = (message: string | null): void => {
    setToast(message);
    window.setTimeout(() => setToast(null), 5000);
  };

  const filterKey = `${tab}|${debouncedSearch}|${selectedBranch}|${onlyPending}|${supplierUuid}`;
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    const common = {
      storeUuid: store.uuid,
      branchUuid: selectedBranch || undefined,
      supplierUuid: supplierUuid || undefined,
      search: debouncedSearch || undefined,
      take: 50,
    };

    const load = async (): Promise<void> => {
      // Las cinco pestañas comparten filtros pero cada una pide lo suyo: cargar
      // las cinco a la vez serían cinco consultas para pintar una.
      if (tab === "payables") {
        setPayables(await fetchPayables(store.uuid));
      } else if (tab === "invoices") {
        const page = await fetchPurchaseInvoices({
          ...common,
          unpaidOnly: onlyPending || undefined,
        });
        setInvoices(page.data);
        setInvoiceTotals({
          pending: page.pendingTotal,
          overdue: page.overdueTotal,
        });
      } else if (tab === "orders") {
        const page = await fetchPurchaseOrders({
          ...common,
          pendingOnly: onlyPending || undefined,
        });
        setOrders(page.data);
      } else if (tab === "receipts") {
        const page = await fetchPurchaseReceipts({
          ...common,
          uninvoicedOnly: onlyPending || undefined,
        });
        setReceipts(page.data);
      } else {
        const page = await fetchPurchaseReturns({
          storeUuid: store.uuid,
          supplierUuid: supplierUuid || undefined,
          search: debouncedSearch || undefined,
          take: 50,
        });
        setReturns(page.data);
      }
    };

    load()
      .then(() => {
        if (active) setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorText(error));
      })
      .finally(() => {
        if (!active) return;
        setLoadedKey(filterKey);
        setIsResolved(true);
      });

    return (): void => {
      active = false;
    };
  }, [
    store,
    tab,
    selectedBranch,
    debouncedSearch,
    onlyPending,
    supplierUuid,
    filterKey,
    reloadToken,
  ]);

  /**
   * Ejecuta una acción y, si crea un documento, **lleva a su pestaña**.
   *
   * Sin eso, quien arma un pedido desde "por pagar" recibe un aviso de éxito y
   * se queda mirando una tabla donde el pedido no está. El sitio donde quedó lo
   * que acabás de hacer es parte de haberlo hecho.
   */
  const run = async (
    action: () => Promise<{ message: string | null }>,
    landOn?: Tab,
  ): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const result = await action();
      setPanel(null);
      setActiveOrder(null);
      setActiveReceipt(null);
      setActiveInvoice(null);
      notify(result.message);
      if (landOn && landOn !== tab) {
        setTab(landOn);
        setOnlyPending(false);
      }
      reload();
    } catch (error: unknown) {
      const message = errorText(error);
      setPanelError(message);
      // Las acciones de fila no tienen diálogo donde enseñar el error.
      if (panel === null) setLoadError(message);
    } finally {
      setIsBusy(false);
    }
  };

  const openLines = async (
    kind: "order" | "receipt" | "invoice" | "return",
    uuid: string,
    title: string,
    subtitle: string,
    invoice?: PurchaseInvoiceRow,
  ): Promise<void> => {
    if (!store) return;
    setLinesMeta({ title, subtitle, kind });
    setLines(null);
    setPayments(null);
    setActiveInvoice(invoice ?? null);
    setPanel("lines");

    const fetcher =
      kind === "order"
        ? fetchOrderLines
        : kind === "receipt"
          ? fetchReceiptLines
          : kind === "invoice"
            ? fetchInvoiceLines
            : fetchPurchaseReturnLines;

    setLines(await fetcher(store.uuid, uuid).catch(() => []));
    if (kind === "invoice") {
      setPayments(await fetchInvoicePayments(store.uuid, uuid).catch(() => []));
    }
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando compras…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  // El nombre sale de lo que ya se cargó: el enlace trae el uuid y nada más,
  // porque un nombre en la URL se queda viejo en cuanto alguien lo corrige.
  const supplierLabel =
    payables[0]?.supplierName ??
    invoices[0]?.supplierName ??
    orders[0]?.supplierName ??
    receipts[0]?.supplierName ??
    returns[0]?.supplierName ??
    "ese proveedor";

  const totalPending = payables.reduce((sum, row) => sum + row.pending, 0);
  const totalOverdue = payables.reduce((sum, row) => sum + row.overdue, 0);

  // ─── Columnas ───────────────────────────────────────────────────────────

  const payableColumns: Column<PayableRow>[] = [
    {
      key: "proveedor",
      header: "Proveedor",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{row.supplierName}</p>
          <p className="truncate text-xs text-tenue">
            {row.invoiceCount} {row.invoiceCount === 1 ? "factura" : "facturas"}{" "}
            sin pagar
          </p>
        </div>
      ),
    },
    {
      key: "vence",
      header: "Próximo vencimiento",
      hideBelow: "md",
      render: (row) =>
        row.nextDueDate ? (
          <span className="cifra whitespace-nowrap text-tenue">
            {formatDate(row.nextDueDate)}
          </span>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "vencido",
      header: "Vencido",
      align: "right",
      render: (row) =>
        row.overdue > 0 ? (
          <div className="flex flex-col items-end">
            <b className="cifra font-semibold whitespace-nowrap text-error">
              <Money amount={row.overdue} />
            </b>
            {row.worstDaysOverdue ? (
              <span className="text-[11px] text-error">
                hasta {row.worstDaysOverdue}{" "}
                {row.worstDaysOverdue === 1 ? "día" : "días"}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-exito">al día</span>
        ),
    },
    {
      key: "total",
      header: "Se le debe",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.pending} />
        </b>
      ),
    },
    {
      key: "ver",
      header: "",
      align: "right",
      render: (row) => (
        <Button
          size="md"
          variant="ghost"
          onClick={() => {
            setTab("invoices");
            setSearch("");
            setOnlyPending(true);
            notify(`Facturas sin pagar de ${row.supplierName}.`);
          }}
        >
          Ver facturas
        </Button>
      ),
    },
  ];

  const invoiceColumns: Column<PurchaseInvoiceRow>[] = [
    {
      key: "numero",
      header: "Factura",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra font-medium text-texto">{row.purchaseNumber}</p>
          <p className="truncate text-xs text-tenue">
            {row.supplierName}
            {row.supplierInvoiceNumber ? ` · ${row.supplierInvoiceNumber}` : ""}
          </p>
          {row.taxTotal > 0 ? (
            <div className="mt-1">
              <StatusChip
                tone={VAT_CREDIT_STATUS_TONE[row.vatCreditStatus]}
                label={VAT_CREDIT_STATUS_LABEL[row.vatCreditStatus]}
              />
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: "fecha",
      header: "Fecha",
      hideBelow: "lg",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatDate(row.purchaseDate)}
          {formatDate(row.supplierInvoiceDate) !== formatDate(row.purchaseDate) ? (
            <span className="block text-xs">
              Papel: {formatDate(row.supplierInvoiceDate)}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "vence",
      header: "Vence",
      render: (row) => {
        const state = dueState(row.daysOverdue, row.pending);
        return (
          <div className="flex flex-col gap-1">
            <span className="cifra whitespace-nowrap text-tenue">
              {row.dueDate ? formatDate(row.dueDate) : "—"}
            </span>
            {state ? (
              <StatusChip tone={state.tone} label={state.label} />
            ) : null}
          </div>
        );
      },
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          <Money amount={row.total} />
        </span>
      ),
    },
    {
      key: "retencion",
      header: "Retención IR",
      hideBelow: "lg",
      render: (row) => (
        <IrWithholdingCell
          storeUuid={store.uuid}
          withholding={row.irWithholding}
          isOwner={isOwner}
          onVoided={(message) => {
            notify(message);
            reload();
          }}
        />
      ),
    },
    {
      key: "pendiente",
      header: "Pendiente",
      align: "right",
      render: (row) =>
        row.pending > 0 ? (
          <b className="cifra font-semibold whitespace-nowrap text-texto">
            <Money amount={row.pending} />
          </b>
        ) : (
          <StatusChip
            tone={INVOICE_STATUS[row.status].tone}
            label={INVOICE_STATUS[row.status].label}
          />
        ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          <Button
            size="md"
            variant="ghost"
            onClick={() =>
              void openLines(
                "invoice",
                row.uuid,
                row.purchaseNumber,
                `${row.supplierName} · ${INVOICE_STATUS[row.status].label}`,
                row,
              )
            }
          >
            Ver
          </Button>
          {isOwner && row.pending > 0 && row.status !== "CANCELLED" ? (
            <Button
              size="md"
              onClick={() => {
                setActiveInvoice(row);
                setPanelError(null);
                setPanel("pay");
              }}
            >
              Pagar
            </Button>
          ) : null}
          {isOwner && row.paidTotal === 0 && row.status !== "CANCELLED" ? (
            <Button
              size="md"
              variant="ghost"
              disabled={isBusy}
              onClick={() => {
                const reason = prompt(
                  `¿Por qué se anula ${row.purchaseNumber}?`,
                );
                if (!reason || reason.trim().length < 4) return;
                void run(() =>
                  cancelPurchaseInvoice(store.uuid, row.uuid, reason.trim()),
                );
              }}
            >
              Anular
            </Button>
          ) : null}
        </span>
      ),
    },
  ];

  const orderColumns: Column<PurchaseOrderRow>[] = [
    {
      key: "numero",
      header: "Pedido",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra font-medium text-texto">{row.orderNumber}</p>
          <p className="truncate text-xs text-tenue">
            {row.supplierName}
            {row.supplierReference ? ` · ${row.supplierReference}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "esperado",
      header: "Debería llegar",
      render: (row) =>
        row.expectedDate ? (
          <span className="cifra whitespace-nowrap text-tenue">
            {formatDate(row.expectedDate)}
          </span>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "avance",
      header: "Llegó",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatQuantity(row.receivedTotal)} de{" "}
          {formatQuantity(row.orderedTotal)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Estimado",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          <Money amount={row.total} />
        </span>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      render: (row) => (
        <StatusChip
          tone={ORDER_STATUS[row.status].tone}
          label={ORDER_STATUS[row.status].label}
        />
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          <Button
            size="md"
            variant="ghost"
            onClick={() =>
              void openLines(
                "order",
                row.uuid,
                row.orderNumber,
                `${row.supplierName} · ${ORDER_STATUS[row.status].label}`,
              )
            }
          >
            Ver
          </Button>

          {row.status === "DRAFT" ? (
            <Button
              size="md"
              variant="secondary"
              disabled={isBusy}
              onClick={() =>
                void run(() => sendPurchaseOrder(store.uuid, row.uuid))
              }
            >
              Enviar
            </Button>
          ) : null}

          {["SENT", "DRAFT"].includes(row.status) ? (
            <Button
              size="md"
              variant="ghost"
              disabled={isBusy}
              onClick={() =>
                void run(() => confirmPurchaseOrder(store.uuid, row.uuid))
              }
            >
              Confirmar
            </Button>
          ) : null}

          {["SENT", "CONFIRMED", "PARTIALLY_RECEIVED"].includes(row.status) ? (
            <Button
              size="md"
              onClick={() => {
                setActiveOrder(row);
                setPanelError(null);
                setPanel("receive");
              }}
            >
              Recibir
            </Button>
          ) : null}

          {row.status === "PARTIALLY_RECEIVED" ? (
            <Button
              size="md"
              variant="ghost"
              disabled={isBusy}
              onClick={() =>
                void run(() => closePurchaseOrder(store.uuid, row.uuid))
              }
            >
              Cerrar
            </Button>
          ) : null}

          {["DRAFT", "SENT", "CONFIRMED"].includes(row.status) ? (
            <Button
              size="md"
              variant="ghost"
              disabled={isBusy}
              onClick={() => {
                const reason = prompt(
                  `¿Por qué se cancela ${row.orderNumber}?`,
                );
                if (!reason || reason.trim().length < 4) return;
                void run(() =>
                  cancelPurchaseOrder(store.uuid, row.uuid, reason.trim()),
                );
              }}
            >
              Cancelar
            </Button>
          ) : null}
        </span>
      ),
    },
  ];

  const receiptColumns: Column<PurchaseReceiptRow>[] = [
    {
      key: "numero",
      header: "Entrada",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra font-medium text-texto">{row.receiptNumber}</p>
          <p className="truncate text-xs text-tenue">
            {row.supplierName}
            {row.deliveryReference ? ` · ${row.deliveryReference}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "cuando",
      header: "Cuándo",
      hideBelow: "md",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap text-tenue">
            {formatDateTime(row.receivedAt ?? row.createdAt)}
          </p>
          {row.userName ? (
            <p className="truncate text-xs text-tenue">{row.userName}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "pedido",
      header: "Del pedido",
      hideBelow: "lg",
      render: (row) =>
        row.orderNumber ? (
          <span className="cifra text-tenue">{row.orderNumber}</span>
        ) : (
          <span className="text-xs text-tenue">sin pedido</span>
        ),
    },
    {
      key: "cantidad",
      header: "Entró",
      align: "right",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatQuantity(row.receivedQuantity)}
        </span>
      ),
    },
    {
      key: "costo",
      header: "Costó",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.costTotal} />
        </b>
      ),
    },
    {
      key: "factura",
      header: "Factura",
      render: (row) =>
        row.isInvoiced ? (
          <StatusChip tone="exito" label="Facturada" />
        ) : (
          // Lo que llegó y no tiene factura es lo que hay que reclamar, y lo
          // que evita pagar dos veces la misma entrega.
          <StatusChip tone="aviso" label="Sin factura" />
        ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          <Button
            size="md"
            variant="ghost"
            onClick={() =>
              void openLines(
                "receipt",
                row.uuid,
                row.receiptNumber,
                `${row.supplierName} · ${formatDateTime(row.receivedAt ?? row.createdAt)}`,
              )
            }
          >
            Ver
          </Button>
          {isOwner && !row.isInvoiced ? (
            <Button
              size="md"
              onClick={() => {
                setActiveReceipt(row);
                setPanelError(null);
                setPanel("invoice");
              }}
            >
              Facturar
            </Button>
          ) : null}
        </span>
      ),
    },
  ];

  const returnColumns: Column<PurchaseReturnRow>[] = [
    {
      key: "numero",
      header: "Devolución",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra font-medium text-texto">{row.returnNumber}</p>
          <p className="truncate text-xs text-tenue">
            {row.supplierName}
            {row.purchaseNumber ? ` · ${row.purchaseNumber}` : ""}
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
      key: "cuando",
      header: "Cuándo",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Bajó la deuda",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-exito">
          − <Money amount={row.total} />
          {row.taxTotal > 0 ? (
            <span className="block text-xs font-normal text-tenue">
              con IVA <Money amount={row.taxTotal} />
            </span>
          ) : null}
        </b>
      ),
    },
    {
      key: "ver",
      header: "",
      align: "right",
      render: (row) => (
        <Button
          size="md"
          variant="ghost"
          onClick={() =>
            void openLines(
              "return",
              row.uuid,
              row.returnNumber,
              `${row.supplierName} · ${row.reason ?? ""}`,
            )
          }
        >
          Ver
        </Button>
      ),
    },
  ];

  // ─── Pintado ────────────────────────────────────────────────────────────

  const empties: Record<
    Tab,
    { icon: typeof FileText; title: string; description: string }
  > = {
    payables: {
      icon: FileText,
      title: "No se le debe nada a nadie",
      description:
        "Cuando haya facturas sin pagar, aparecen acá por proveedor.",
    },
    invoices: {
      icon: FileText,
      title: "Todavía no hay facturas",
      description:
        "La factura registra lo que se debe. Se crea desde una entrada de mercadería o por su cuenta.",
    },
    orders: {
      icon: ClipboardList,
      title: "Todavía no hay pedidos",
      description:
        "Armá uno para llevar registro de lo que se le pidió a cada proveedor.",
    },
    receipts: {
      icon: PackageCheck,
      title: "Todavía no ha entrado mercadería",
      description: "Cada entrada mueve el inventario y actualiza el costo.",
    },
    returns: {
      icon: CornerUpLeft,
      title: "Todavía no se ha devuelto nada",
      description:
        "Lo que se le devuelve al proveedor sale del inventario y baja la deuda.",
    },
  };

  const rows: Record<Tab, number> = {
    payables: payables.length,
    invoices: invoices.length,
    orders: orders.length,
    receipts: receipts.length,
    returns: returns.length,
  };

  const filterLabel: Partial<Record<Tab, string>> = {
    invoices: "Solo sin pagar",
    orders: "Solo pendientes",
    receipts: "Solo sin factura",
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Compras
          </h1>
          <p className="text-sm text-tenue">
            Lo que se le pide a cada proveedor, lo que llegó, lo que se debe y
            lo que se devolvió.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="md"
            variant="secondary"
            onClick={() => {
              setActiveOrder(null);
              setPanelError(null);
              setPanel("order");
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Pedido
          </Button>
          <Button
            size="md"
            onClick={() => {
              setActiveOrder(null);
              setPanelError(null);
              setPanel("receive");
            }}
          >
            <PackageCheck size={16} aria-hidden="true" />
            Recibir
          </Button>
          {isOwner ? (
            <>
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  setActiveReceipt(null);
                  setPanelError(null);
                  setPanel("invoice");
                }}
              >
                Factura
              </Button>
              <Button
                size="md"
                variant="ghost"
                onClick={() => {
                  setPanelError(null);
                  setPanel("return");
                }}
              >
                Devolver
              </Button>
            </>
          ) : null}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Se le debe a proveedores"
          value={<Money amount={totalPending} compact />}
          hint={`${payables.length} ${payables.length === 1 ? "proveedor" : "proveedores"}`}
        />
        <StatCard
          label="Vencido"
          value={<Money amount={totalOverdue} compact />}
          tone={totalOverdue > 0 ? "danger" : "neutral"}
          hint={totalOverdue > 0 ? "Pagalo primero" : "Todo al día"}
        />
        <StatCard
          label="Facturas sin pagar"
          value={payables.reduce((sum, row) => sum + row.invoiceCount, 0)}
          hint="En la pestaña de facturas"
        />
      </div>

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

      {supplierUuid ? (
        <div className="flex flex-wrap items-center gap-3 rounded-tarjeta border border-violeta/30 bg-violeta-suave px-4 py-3">
          <span className="text-sm text-violeta-texto">
            Viendo solo lo de <b className="font-semibold">{supplierLabel}</b>.
          </span>
          <Button
            size="md"
            variant="ghost"
            onClick={() => router.replace("/purchases")}
          >
            Ver todos los proveedores
          </Button>
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Secciones de compras"
        className="flex flex-wrap gap-1.5 border-b border-borde"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              setTab(item.id);
              setOnlyPending(false);
            }}
            className={`-mb-px h-11 rounded-t-campo border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              tab === item.id
                ? "border-violeta text-violeta-texto"
                : "border-transparent text-tenue hover:text-texto"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Section
        title={TABS.find((t) => t.id === tab)?.label ?? ""}
        description={
          tab === "payables"
            ? "Agrupado por proveedor: al proveedor se le paga de una, no papel por papel."
            : tab === "invoices"
              ? "Lo vencido va primero. La factura es la que crea la deuda."
              : tab === "orders"
                ? "Lo que se le pidió a cada proveedor y cuánto ha llegado."
                : tab === "receipts"
                  ? "Cada entrada mueve el inventario y actualiza el costo promedio."
                  : "Lo que se le devolvió al proveedor y cuánto bajó la deuda."
        }
        flush
      >
        {tab !== "payables" ? (
          <div className="grid gap-2.5 border-b border-borde p-3 sm:grid-cols-[minmax(0,1fr)_190px_auto]">
            <div className="relative min-w-0">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoComplete="off"
                placeholder="Buscar por número…"
                aria-label="Buscar en compras"
                className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              />
            </div>

            {branches.length > 1 && tab !== "returns" ? (
              <select
                value={selectedBranch}
                onChange={(e) => setBranchUuid(e.target.value)}
                aria-label="Sucursal"
                className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                {branches.map((branch) => (
                  <option key={branch.uuid} value={branch.uuid}>
                    {branch.name}
                  </option>
                ))}
              </select>
            ) : (
              <div />
            )}

            {filterLabel[tab] ? (
              <button
                type="button"
                aria-pressed={onlyPending}
                onClick={() => setOnlyPending((value) => !value)}
                className={`h-12 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  onlyPending
                    ? "border-aviso bg-aviso/12 text-aviso"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta hover:text-violeta-texto"
                }`}
              >
                {filterLabel[tab]}
              </button>
            ) : (
              <div />
            )}
          </div>
        ) : null}

        {tab === "invoices" && invoices.length > 0 ? (
          <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
            <span className="text-tenue">
              Pendiente con estos filtros{" "}
              <b className="cifra font-semibold text-texto">
                <Money amount={invoiceTotals.pending} />
              </b>
            </span>
            {invoiceTotals.overdue > 0 ? (
              <span className="text-tenue">
                Vencido{" "}
                <b className="cifra font-semibold text-error">
                  <Money amount={invoiceTotals.overdue} />
                </b>
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows[tab] === 0 && !isLoading ? (
            <EmptyState
              icon={empties[tab].icon}
              title={empties[tab].title}
              description={empties[tab].description}
            />
          ) : tab === "payables" ? (
            <Table
              columns={payableColumns}
              rows={payables}
              rowKey={(row) => row.supplierUuid}
              caption="Lo que se le debe a cada proveedor"
              minWidth="46rem"
            />
          ) : tab === "invoices" ? (
            <Table
              columns={invoiceColumns}
              rows={invoices}
              rowKey={(row) => row.uuid}
              caption="Facturas de proveedor con su vencimiento y lo pendiente"
              minWidth="58rem"
            />
          ) : tab === "orders" ? (
            <Table
              columns={orderColumns}
              rows={orders}
              rowKey={(row) => row.uuid}
              caption="Pedidos a proveedores con su avance y su estado"
              minWidth="60rem"
            />
          ) : tab === "receipts" ? (
            <Table
              columns={receiptColumns}
              rows={receipts}
              rowKey={(row) => row.uuid}
              caption="Entradas de mercadería con su costo y si ya se facturaron"
              minWidth="58rem"
            />
          ) : (
            <Table
              columns={returnColumns}
              rows={returns}
              rowKey={(row) => row.uuid}
              caption="Devoluciones a proveedores con su motivo y su importe"
              minWidth="46rem"
            />
          )}
        </div>
      </Section>

      {/* ─── Diálogos ─────────────────────────────────────────────────── */}

      {panel === "order" ? (
        <OrderDialog
          storeUuid={store.uuid}
          branchUuid={selectedBranch}
          branches={branches}
          onBranch={setBranchUuid}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(
              () =>
                createPurchaseOrder({
                  storeUuid: store.uuid,
                  branchUuid: selectedBranch,
                  supplierUuid: values.supplierUuid,
                  ...(values.expectedDate && {
                    expectedDate: values.expectedDate,
                  }),
                  ...(values.supplierReference && {
                    supplierReference: values.supplierReference,
                  }),
                  ...(values.notes && { notes: values.notes }),
                  lines: values.lines,
                }),
              "orders",
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "receive" ? (
        <ReceiveDialog
          storeUuid={store.uuid}
          branchUuid={selectedBranch}
          branches={branches}
          onBranch={setBranchUuid}
          order={activeOrder}
          onClose={() => {
            setPanel(null);
            setActiveOrder(null);
          }}
          onSave={(values) =>
            void run(
              () =>
                receivePurchase({
                  storeUuid: store.uuid,
                  branchUuid: selectedBranch,
                  supplierUuid: values.supplierUuid,
                  ...(values.orderUuid && { orderUuid: values.orderUuid }),
                  ...(values.deliveryReference && {
                    deliveryReference: values.deliveryReference,
                  }),
                  ...(values.notes && { notes: values.notes }),
                  updateCatalogCost: values.updateCatalogCost,
                  lines: values.lines,
                }),
              "receipts",
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "invoice" ? (
        <InvoiceDialog
          storeUuid={store.uuid}
          branchUuid={selectedBranch}
          branches={branches}
          onBranch={setBranchUuid}
          receipt={activeReceipt}
          onClose={() => {
            setPanel(null);
            setActiveReceipt(null);
          }}
          onSave={(values) =>
            void run(
              () =>
                createPurchaseInvoice({
                  storeUuid: store.uuid,
                  branchUuid: selectedBranch,
                  supplierUuid: values.supplierUuid,
                  ...(values.receiptUuid && {
                    receiptUuid: values.receiptUuid,
                  }),
                  ...(values.supplierInvoiceNumber && {
                    supplierInvoiceNumber: values.supplierInvoiceNumber,
                  }),
                  ...(values.supplierInvoiceDate && {
                    supplierInvoiceDate: values.supplierInvoiceDate,
                  }),
                  ...(values.taxAdjustment !== 0 && {
                    taxAdjustment: values.taxAdjustment,
                  }),
                  ...(values.dueDate && { dueDate: values.dueDate }),
                  ...(values.paidNow > 0 && {
                    paidNow: values.paidNow,
                    paymentMethodUuid: values.paymentMethodUuid,
                  }),
                  ...(values.notes && { notes: values.notes }),
                  ...(values.irWithholding && {
                    irWithholding: values.irWithholding,
                  }),
                  lines: values.lines,
                }),
              "invoices",
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "pay" && activeInvoice ? (
        <PayDialog
          storeUuid={store.uuid}
          invoice={activeInvoice}
          onClose={() => {
            setPanel(null);
            setActiveInvoice(null);
          }}
          onConfirm={(values) =>
            void run(() =>
              payPurchaseInvoice({
                storeUuid: store.uuid,
                uuid: activeInvoice.uuid,
                amount: values.amount,
                ...(values.paymentMethodUuid && {
                  paymentMethodUuid: values.paymentMethodUuid,
                }),
                ...(values.reference && { reference: values.reference }),
                ...(values.irWithholding && {
                  irWithholding: values.irWithholding,
                }),
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "return" ? (
        <ReturnDialog
          storeUuid={store.uuid}
          branchUuid={selectedBranch}
          branches={branches}
          onBranch={setBranchUuid}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(
              () =>
                createPurchaseReturn({
                  storeUuid: store.uuid,
                  branchUuid: selectedBranch,
                  supplierUuid: values.supplierUuid,
                  reason: values.reason,
                  lines: values.lines,
                }),
              "returns",
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "lines" && linesMeta ? (
        <PurchaseLinesDialog
          title={linesMeta.title}
          subtitle={linesMeta.subtitle}
          kind={linesMeta.kind}
          lines={lines}
          payments={linesMeta.kind === "invoice" ? payments : undefined}
          onClose={() => {
            setPanel(null);
            setLines(null);
            setPayments(null);
            setLinesMeta(null);
            setActiveInvoice(null);
          }}
        />
      ) : null}
    </div>
  );
};

export default PurchasesView;
