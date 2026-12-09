"use client";

import React from "react";
import {
  approveExpense,
  cancelExpense,
  createExpense,
  fetchExpenseCategories,
  fetchExpenseDetail,
  fetchExpenses,
  fetchExpenseSummary,
  fetchSuppliers,
  payExpense,
  saveExpenseCategory,
  supplierName,
  updateExpense,
  type ExpenseAction,
  type ExpenseCategoryItem,
  type ExpenseDetail,
  type ExpenseGrouping,
  type ExpenseOrder,
  type ExpenseRow,
  type ExpenseSummary,
  type SupplierOption,
} from "@nicore/data";
import { DateRangeField } from "@nicore/ui";
import {
  ChevronDown,
  Plus,
  Receipt,
  Search,
  SlidersHorizontal,
  Tags,
  Wallet,
} from "lucide-react";

import CategoryDialog from "@/components/expenses/category-dialog";
import ExpenseDetailDialog from "@/components/expenses/expense-detail-dialog";
import IrWithholdingCell from "@/components/ir-withholdings/ir-withholding-cell";
import ExpenseForm from "@/components/expenses/expense-form";
import PayExpenseDialog from "@/components/expenses/pay-expense-dialog";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  changeState,
  dueState,
  EXPENSE_STATUS,
  formatDate,
  formatMonth,
  shareTone,
  STATUS_GROUPS,
  toNumber,
} from "@/lib/expense-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 20;

type Panel = null | "create" | "edit" | "detail" | "pay" | "categories";

const TONE_CLASS: Record<string, string> = {
  exito: "bg-exito",
  neutro: "bg-tenue",
  aviso: "bg-aviso",
  error: "bg-error",
  info: "bg-violeta",
};

const GROUPINGS: Array<{ id: ExpenseGrouping; label: string }> = [
  { id: "CATEGORY", label: "Por categoría" },
  { id: "MONTH", label: "Por mes" },
  { id: "SUPPLIER", label: "Por proveedor" },
  { id: "BRANCH", label: "Por sucursal" },
  { id: "PAYMENT_METHOD", label: "Por forma de pago" },
];

/**
 * Gastos.
 *
 * **Abre con el mes en curso** y el resumen arriba, porque la pregunta con la
 * que se entra no es "listame los gastos" sino "en qué se me va la plata". El
 * reparto por categoría contesta eso de un vistazo, y cada tramo filtra la
 * lista de abajo: enseñar "40 % en fletes" sin poder pulsar para ver cuáles
 * deja el dato a medio camino.
 *
 * **El total va contra el periodo anterior.** Un total suelto no dice nada;
 * "42 000 en agosto" solo significa algo al lado de lo de julio. Y en un gasto
 * subir es malo, así que el color va al revés que en las ventas.
 *
 * **Los filtros avanzados se esconden y se cuentan.** La barra de siempre son
 * cuatro cosas; el resto son doce, y doce filtros a la vista convierten una
 * lista de trabajo en un formulario.
 */
const ExpensesView = () => {
  const { today, monthStart } = useStoreToday();
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  // ─── Filtros ──────────────────────────────────────────────────────────────

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [group, setGroup] = React.useState<string>("todo");
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [categoryUuid, setCategoryUuid] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  const [from, setFrom] = React.useState<string>(() => monthStart());
  const [to, setTo] = React.useState<string>(() => today());

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [supplierUuid, setSupplierUuid] = React.useState<string>("");
  const [order, setOrder] = React.useState<ExpenseOrder>("RECENT");
  const [dateField, setDateField] = React.useState<"EXPENSE" | "DUE" | "CREATED">(
    "EXPENSE",
  );
  const [minimumAmount, setMinimumAmount] = React.useState<string>("");
  const [maximumAmount, setMaximumAmount] = React.useState<string>("");
  const [unpaidOnly, setUnpaidOnly] = React.useState<boolean>(false);
  const [overdueOnly, setOverdueOnly] = React.useState<boolean>(false);
  const [pendingApprovalOnly, setPendingApprovalOnly] =
    React.useState<boolean>(false);
  const [undatedOnly, setUndatedOnly] = React.useState<boolean>(false);
  const [reimbursementsOnly, setReimbursementsOnly] =
    React.useState<boolean>(false);
  const [withoutReceiptOnly, setWithoutReceiptOnly] =
    React.useState<boolean>(false);

  const activeAdvanced =
    (supplierUuid ? 1 : 0) +
    (order !== "RECENT" ? 1 : 0) +
    (dateField !== "EXPENSE" ? 1 : 0) +
    (minimumAmount ? 1 : 0) +
    (maximumAmount ? 1 : 0) +
    (unpaidOnly ? 1 : 0) +
    (overdueOnly ? 1 : 0) +
    (pendingApprovalOnly ? 1 : 0) +
    (undatedOnly ? 1 : 0) +
    (reimbursementsOnly ? 1 : 0) +
    (withoutReceiptOnly ? 1 : 0);

  const clearAdvanced = (): void => {
    setSupplierUuid("");
    setOrder("RECENT");
    setDateField("EXPENSE");
    setMinimumAmount("");
    setMaximumAmount("");
    setUnpaidOnly(false);
    setOverdueOnly(false);
    setPendingApprovalOnly(false);
    setUndatedOnly(false);
    setReimbursementsOnly(false);
    setWithoutReceiptOnly(false);
    setPage(1);
  };

  // ─── Datos ────────────────────────────────────────────────────────────────

  const [rows, setRows] = React.useState<ExpenseRow[]>([]);
  const [totals, setTotals] = React.useState<{
    total: number;
    lastPage: number | null;
    amount: number;
    paid: number;
    outstanding: number;
    overdue: number;
    pending: number;
  }>({
    total: 0,
    lastPage: 1,
    amount: 0,
    paid: 0,
    outstanding: 0,
    overdue: 0,
    pending: 0,
  });
  const [summary, setSummary] = React.useState<ExpenseSummary | null>(null);
  const [grouping, setGrouping] = React.useState<ExpenseGrouping>("CATEGORY");
  const [categories, setCategories] = React.useState<ExpenseCategoryItem[]>([]);
  const [suppliers, setSuppliers] = React.useState<SupplierOption[]>([]);

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [active, setActive] = React.useState<ExpenseRow | null>(null);
  const [detail, setDetail] = React.useState<ExpenseDetail | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const statuses =
    STATUS_GROUPS.find((item) => item.id === group)?.statuses ?? [];

  const filterKey = [
    debouncedSearch,
    group,
    branchUuid,
    categoryUuid,
    from,
    to,
    supplierUuid,
    order,
    dateField,
    minimumAmount,
    maximumAmount,
    unpaidOnly,
    overdueOnly,
    pendingApprovalOnly,
    undatedOnly,
    reimbursementsOnly,
    withoutReceiptOnly,
    grouping,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;
  // `isLoading` también es cierto en la primera carga, cuando todavía no se puede
  // decir "no hay nada". Este distingue las dos cosas, y hace falta: con solo
  // `!isLoading`, al cambiar un filtro desde una lista vacía la vista soltaba el
  // aviso de vacío y pintaba una tabla sin filas —más baja— hasta que llegaban
  // los datos. La página encogía y volvía a crecer en dos fotogramas, y como el
  // navegador recorta el scroll cuando la página se acorta por debajo de donde
  // estabas, se veía un tirón hacia abajo y otro hacia arriba.
  const hasLoadedOnce = loadedKey !== null;

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let alive = true;

    void Promise.all([
      fetchExpenses({
        storeUuid: store.uuid,
        search: debouncedSearch || undefined,
        statuses: statuses.length > 0 ? statuses : undefined,
        categoryUuids: categoryUuid ? [categoryUuid] : undefined,
        branchUuid: branchUuid || undefined,
        supplierUuid: supplierUuid || undefined,
        dateField,
        from: from || undefined,
        to: to || undefined,
        minimumAmount: minimumAmount ? toNumber(minimumAmount) : undefined,
        maximumAmount: maximumAmount ? toNumber(maximumAmount) : undefined,
        unpaidOnly: unpaidOnly || undefined,
        overdueOnly: overdueOnly || undefined,
        pendingApprovalOnly: pendingApprovalOnly || undefined,
        undatedOnly: undatedOnly || undefined,
        reimbursementsOnly: reimbursementsOnly || undefined,
        withoutReceiptOnly: withoutReceiptOnly || undefined,
        order,
        page,
        take: TAKE,
      }),
      fetchExpenseSummary({
        storeUuid: store.uuid,
        branchUuid: branchUuid || undefined,
        from: from || undefined,
        to: to || undefined,
        groupBy: grouping,
      }),
    ])
      .then(([list, loadedSummary]) => {
        if (!alive) return;
        setRows(list.data);
        setTotals({
          total: list.total,
          lastPage: list.lastPage,
          amount: list.filteredTotal,
          paid: list.filteredPaid,
          outstanding: list.filteredOutstanding,
          overdue: list.filteredOverdue,
          pending: list.pendingApprovalCount,
        });
        setSummary(loadedSummary);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (!alive) return;
        setLoadedKey(filterKey);
        setIsResolved(true);
      });

    return (): void => {
      alive = false;
    };
    // `statuses` sale de `group`, que ya está en la clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, filterKey, reloadToken]);

  // Los catálogos van aparte: no dependen de la búsqueda ni del rango.
  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let alive = true;

    void Promise.all([
      fetchExpenseCategories({ storeUuid: store.uuid, includeInactive: true }),
      fetchSuppliers({ storeUuid: store.uuid, take: 100 }),
    ])
      .then(([loadedCategories, supplierPage]) => {
        if (!alive) return;
        setCategories(loadedCategories);
        setSuppliers(supplierPage.data);
      })
      .catch(() => undefined);

    return (): void => {
      alive = false;
    };
  }, [store, reloadToken]);

  const notify = (message: string | null): void => {
    setToast(message);
    window.setTimeout(() => setToast(null), 5000);
  };

  const reload = (): void => setReloadToken((token) => token + 1);

  const run = async (
    action: () => Promise<{ message: string | null }>,
  ): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const result = await action();
      setPanel(null);
      setActive(null);
      setDetail(null);
      notify(result.message);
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

  const openDetail = async (row: ExpenseRow): Promise<void> => {
    if (!store) return;
    setActive(row);
    setDetail(null);
    setPanelError(null);
    setPanel("detail");
    setDetail(
      await fetchExpenseDetail({
        storeUuid: store.uuid,
        uuid: row.uuid,
      }).catch(() => null),
    );
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando los gastos…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const storeUuid = store.uuid;
  const change = changeState(summary?.change ?? null);

  const act = (row: ExpenseRow, action: ExpenseAction): void => {
    setActive(row);
    setPanelError(null);
    if (action === "PAY") {
      setPanel("pay");
      return;
    }
    if (action === "EDIT") {
      void (async () => {
        setDetail(
          await fetchExpenseDetail({ storeUuid, uuid: row.uuid }).catch(
            () => null,
          ),
        );
        setPanel("edit");
      })();
      return;
    }
    if (action === "APPROVE") {
      void run(() => approveExpense({ storeUuid, uuid: row.uuid }));
      return;
    }
    const reason = prompt(`¿Por qué se cancela ${row.expenseNumber}?`);
    if (!reason || reason.trim().length < 4) return;
    void run(() =>
      cancelExpense({ storeUuid, uuid: row.uuid, reason: reason.trim() }),
    );
  };

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const columns: Column<ExpenseRow>[] = [
    {
      key: "gasto",
      header: "Gasto",
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => void openDetail(row)}
            className="cifra truncate text-left font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.expenseNumber}
          </button>
          <p className="truncate text-xs text-tenue">
            {row.categories ?? "sin categoría"}
            {row.lineCount > 1 ? ` · ${row.lineCount} líneas` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "fecha",
      header: "Cuándo",
      hideBelow: "md",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap text-texto">
            {formatDate(row.expenseDate)}
          </p>
          {row.branchName ? (
            <p className="truncate text-xs text-tenue">{row.branchName}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "quien",
      header: "A quién",
      hideBelow: "lg",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-texto">
            {row.supplierName ?? row.employeeName ?? "—"}
          </p>
          <p className="cifra truncate text-xs text-tenue">
            {row.vendorReference ?? (
              <span className="text-aviso">sin comprobante</span>
            )}
          </p>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Cómo va",
      render: (row) => {
        const due = dueState(row.daysOverdue, row.outstanding);
        return (
          <div className="flex min-w-0 flex-col items-start gap-1">
            <StatusChip
              tone={EXPENSE_STATUS[row.status].tone}
              label={EXPENSE_STATUS[row.status].label}
            />
            {due && due.tone === "error" ? (
              <StatusChip tone={due.tone} label={due.label} />
            ) : null}
          </div>
        );
      },
    },
    {
      key: "falta",
      header: "Falta pagar",
      align: "right",
      hideBelow: "md",
      render: (row) =>
        row.outstanding > 0 ? (
          <b className="cifra font-semibold whitespace-nowrap text-aviso">
            <Money amount={row.outstanding} />
          </b>
        ) : (
          <span className="text-xs text-tenue">nada</span>
        ),
    },
    {
      key: "retencion",
      header: "Retención IR",
      hideBelow: "lg",
      render: (row) => (
        <IrWithholdingCell
          storeUuid={storeUuid}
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
      key: "total",
      header: "Total",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.total} />
        </b>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          {isOwner && row.status === "DRAFT" ? (
            <Button
              size="md"
              variant="secondary"
              onClick={() => act(row, "APPROVE")}
              disabled={isBusy}
            >
              Aprobar
            </Button>
          ) : null}
          {isOwner && row.outstanding > 0 && row.status !== "DRAFT" ? (
            <Button size="md" onClick={() => act(row, "PAY")} disabled={isBusy}>
              <Wallet size={15} aria-hidden="true" />
              Pagar
            </Button>
          ) : null}
          <Button
            size="md"
            variant="ghost"
            onClick={() => void openDetail(row)}
          >
            Ver
          </Button>
        </span>
      ),
    },
  ];

  // ─── Pintado ──────────────────────────────────────────────────────────────

  const CHECKS: Array<{
    label: string;
    hint: string;
    value: boolean;
    set: (value: boolean) => void;
  }> = [
    {
      label: "Falta pagar",
      hint: "Con saldo pendiente",
      value: unpaidOnly,
      set: setUnpaidOnly,
    },
    {
      label: "Vencidos",
      hint: "Se pasó la fecha de pago",
      value: overdueOnly,
      set: setOverdueOnly,
    },
    {
      label: "Sin aprobar",
      hint: "Alguien lo apuntó y nadie lo aprobó",
      value: pendingApprovalOnly,
      set: setPendingApprovalOnly,
    },
    {
      label: "Sin fecha de pago",
      hint: "No aparecen en lo vencido, y por eso se olvidan",
      value: undatedOnly,
      set: setUndatedOnly,
    },
    {
      label: "Reembolsos",
      hint: "Plata que puso un empleado de su bolsillo",
      value: reimbursementsOnly,
      set: setReimbursementsOnly,
    },
    {
      label: "Sin comprobante",
      hint: "Es lo primero que un contador pide",
      value: withoutReceiptOnly,
      set: setWithoutReceiptOnly,
    },
  ];

  const groupTotal = (summary?.groups ?? []).reduce(
    (sum, item) => sum + item.total,
    0,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Gastos
          </h1>
          <p className="text-sm text-tenue">
            En qué se va la plata, qué falta pagar y qué falta aprobar.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isOwner ? (
            <Button
              size="md"
              variant="secondary"
              onClick={() => {
                setPanelError(null);
                setPanel("categories");
              }}
            >
              <Tags size={16} aria-hidden="true" />
              Categorías
            </Button>
          ) : null}
          <Button
            size="md"
            onClick={() => {
              setActive(null);
              setDetail(null);
              setPanelError(null);
              setPanel("create");
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Nuevo gasto
          </Button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Gastado en el rango"
          value={<Money amount={summary?.total ?? 0} compact />}
          tone={change?.tone === "error" ? "danger" : "neutral"}
          hint={change?.label ?? `${summary?.count ?? 0} gastos`}
        />
        <StatCard
          label="Falta pagar"
          value={<Money amount={summary?.outstanding ?? 0} compact />}
          tone={(summary?.overdue ?? 0) > 0 ? "danger" : "neutral"}
          hint={
            (summary?.overdue ?? 0) > 0
              ? `C$ ${(summary?.overdue ?? 0).toFixed(2)} vencidos`
              : "Nada vencido"
          }
        />
        <StatCard
          label="Sin aprobar"
          value={summary?.pendingApprovalCount ?? 0}
          tone={(summary?.pendingApprovalCount ?? 0) > 0 ? "warning" : "success"}
          hint={
            (summary?.pendingApprovalCount ?? 0) > 0
              ? `C$ ${(summary?.pendingApprovalTotal ?? 0).toFixed(2)} esperando`
              : "Todo revisado"
          }
        />
        <StatCard
          label="Salió de la gaveta"
          value={<Money amount={summary?.paidFromCashRegister ?? 0} compact />}
          hint="Es lo que ataja el arqueo"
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

      {/* ─── En qué se va la plata ────────────────────────────────────────── */}

      {summary && summary.groups.length > 0 ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde px-4 py-3">
            <h3 className="text-[15px] font-semibold tracking-tight text-texto">
              En qué se va la plata
            </h3>
            <div
              role="group"
              aria-label="Cómo se agrupa el gasto"
              className="flex flex-wrap gap-1"
            >
              {GROUPINGS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={grouping === item.id}
                  onClick={() => setGrouping(item.id)}
                  className={`h-9 rounded-campo border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    grouping === item.id
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 p-4">
            {/* Una sola barra repartida: lo que importa es la proporción, no
                cinco cifras sueltas. */}
            <div className="flex h-3 overflow-hidden rounded-full bg-superficie-2">
              {summary.groups
                .filter((item) => item.total > 0)
                .slice(0, 8)
                .map((item) => (
                  <div
                    key={item.label}
                    title={`${item.label}: ${item.share} %`}
                    style={{
                      width: `${groupTotal > 0 ? (item.total / groupTotal) * 100 : 0}%`,
                    }}
                    className={TONE_CLASS[shareTone(item.share)]}
                  />
                ))}
            </div>

            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {summary.groups.slice(0, 9).map((item) => {
                const isActive =
                  grouping === "CATEGORY" && categoryUuid === item.uuid;
                return (
                  <li key={item.label}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      // Solo por categoría filtra: es el único eje que la lista
                      // sabe recortar. Ofrecerlo en los otros daría un botón
                      // que no hace nada.
                      disabled={grouping !== "CATEGORY" || item.uuid === null}
                      onClick={() => {
                        setCategoryUuid(isActive ? "" : (item.uuid ?? ""));
                        setPage(1);
                      }}
                      className={`w-full rounded-campo border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-default ${
                        isActive
                          ? "border-violeta bg-violeta-suave"
                          : "border-borde bg-superficie-2 enabled:hover:border-violeta"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`size-2 shrink-0 rounded-full ${TONE_CLASS[shareTone(item.share)]}`}
                        />
                        <span className="truncate text-[11px] font-semibold text-tenue">
                          {grouping === "MONTH"
                            ? formatMonth(item.label)
                            : item.label}
                        </span>
                      </span>
                      <b className="cifra mt-1 block text-[15px] font-bold text-texto">
                        <Money amount={item.total} compact />
                      </b>
                      <span className="text-[11px] text-tenue">
                        {item.share} % · {item.count}{" "}
                        {item.count === 1 ? "gasto" : "gastos"}
                        {item.outstanding > 0
                          ? ` · falta C$ ${item.outstanding.toFixed(0)}`
                          : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {summary.previousTotal > 0 ? (
              <p className="text-xs text-tenue">
                El mismo rango anterior fueron{" "}
                <b className="cifra font-semibold text-texto">
                  <Money amount={summary.previousTotal} />
                </b>
                {summary.reimbursementsOwed > 0 ? (
                  <>
                    {" · "}se le deben{" "}
                    <b className="cifra font-semibold text-aviso">
                      <Money amount={summary.reimbursementsOwed} />
                    </b>{" "}
                    a empleados
                  </>
                ) : null}
                {summary.withoutReceiptCount > 0 ? (
                  <>
                    {" · "}
                    <b className="font-semibold text-aviso">
                      {summary.withoutReceiptCount}
                    </b>{" "}
                    sin comprobante
                  </>
                ) : null}
              </p>
            ) : null}
          </div>
        </Card>
      ) : null}

      <Section
        title="Los gastos"
        description="Lo más reciente primero. Cada fila enseña en qué se gastó y qué falta pagar."
        aside={
          categoryUuid ? (
            <Button
              size="md"
              variant="ghost"
              onClick={() => {
                setCategoryUuid("");
                setPage(1);
              }}
            >
              Ver todas las categorías
            </Button>
          ) : null
        }
        flush
      >
        {/* ─── La barra de siempre ──────────────────────────────────────── */}

        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_190px_auto]">
          <div className="relative min-w-0">
            <Search
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              autoComplete="off"
              placeholder="Buscar por número, recibo, nota, categoría o proveedor…"
              aria-label="Buscar gastos"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <DateRangeField
            label="Cuándo"
            hideLabel
            from={from}
            to={to}
            onChange={(range) => {
              setFrom(range.from);
              setTo(range.to);
              setPage(1);
            }}
          />

          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((value) => !value)}
            className={`flex h-12 items-center justify-center gap-2 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              activeAdvanced > 0
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta"
            }`}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Más filtros
            {activeAdvanced > 0 ? (
              <span className="cifra rounded-full bg-violeta px-1.5 text-xs font-bold text-sobre-violeta">
                {activeAdvanced}
              </span>
            ) : (
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={showAdvanced ? "rotate-180" : ""}
              />
            )}
          </button>
        </div>

        {/* ─── Los grupos de estado ─────────────────────────────────────── */}

        <div className="flex flex-wrap gap-2.5 border-b border-borde px-3 py-2.5">
          <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5">
            {STATUS_GROUPS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={group === item.id}
                onClick={() => {
                  setGroup(item.id);
                  setPage(1);
                }}
                className={`h-10 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  group === item.id
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {branches.length > 1 ? (
            <select
              value={branchUuid}
              onChange={(e) => {
                setBranchUuid(e.target.value);
                setPage(1);
              }}
              aria-label="Sucursal"
              className="h-10 rounded-campo border border-borde bg-superficie-2 px-3 text-sm text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            >
              <option value="">Todas las sucursales</option>
              {branches.map((branch) => (
                <option key={branch.uuid} value={branch.uuid}>
                  {branch.name}
                </option>
              ))}
            </select>
          ) : null}

          <select
            value={categoryUuid}
            onChange={(e) => {
              setCategoryUuid(e.target.value);
              setPage(1);
            }}
            aria-label="Categoría"
            className="h-10 rounded-campo border border-borde bg-superficie-2 px-3 text-sm text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category.uuid} value={category.uuid}>
                {category.name}
                {!category.isActive ? " (apagada)" : ""}
              </option>
            ))}
          </select>
        </div>

        {/* ─── Los avanzados ────────────────────────────────────────────── */}

        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={supplierUuid}
                onChange={(e) => {
                  setSupplierUuid(e.target.value);
                  setPage(1);
                }}
                aria-label="Proveedor"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Cualquier proveedor</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.uuid} value={supplier.uuid}>
                    {supplierName(supplier)}
                  </option>
                ))}
              </select>

              <select
                value={dateField}
                onChange={(e) => {
                  setDateField(e.target.value as typeof dateField);
                  setPage(1);
                }}
                aria-label="Qué fecha filtra"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="EXPENSE">Por fecha del gasto</option>
                <option value="DUE">Por fecha de pago</option>
                <option value="CREATED">Por cuándo se apuntó</option>
              </select>

              <select
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as ExpenseOrder);
                  setPage(1);
                }}
                aria-label="Cómo se ordena"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="RECENT">Lo más reciente primero</option>
                <option value="DUE">Por vencimiento</option>
                <option value="AMOUNT">Los más grandes primero</option>
                <option value="CATEGORY">Por categoría</option>
              </select>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={minimumAmount}
                  aria-label="Desde cuánto"
                  onChange={(e) => {
                    setMinimumAmount(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Desde C$"
                  className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-right text-sm text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={maximumAmount}
                  aria-label="Hasta cuánto"
                  onChange={(e) => {
                    setMaximumAmount(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Hasta C$"
                  className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-right text-sm text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {CHECKS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={item.value}
                  title={item.hint}
                  onClick={() => {
                    item.set(!item.value);
                    setPage(1);
                  }}
                  className={`h-10 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    item.value
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie text-texto hover:border-violeta"
                  }`}
                >
                  {item.label}
                </button>
              ))}

              {activeAdvanced > 0 ? (
                <Button size="md" variant="ghost" onClick={clearAdvanced}>
                  Quitar los filtros
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* ─── Los totales del filtro ───────────────────────────────────── */}

        {rows.length > 0 ? (
          <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
            <span className="text-tenue">
              Total{" "}
              <b className="cifra font-bold text-texto">
                <Money amount={totals.amount} />
              </b>
            </span>
            <span className="text-tenue">
              Pagado{" "}
              <b className="cifra font-semibold text-exito">
                <Money amount={totals.paid} />
              </b>
            </span>
            {totals.outstanding > 0 ? (
              <span className="text-tenue">
                Falta{" "}
                <b className="cifra font-semibold text-aviso">
                  <Money amount={totals.outstanding} />
                </b>
              </span>
            ) : null}
            {totals.overdue > 0 ? (
              <span className="text-tenue">
                Vencido{" "}
                <b className="cifra font-semibold text-error">
                  <Money amount={totals.overdue} />
                </b>
              </span>
            ) : null}
            {totals.pending > 0 ? (
              <span className="text-tenue">
                Sin aprobar{" "}
                <b className="cifra font-semibold text-aviso">
                  {totals.pending}
                </b>
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={Receipt}
              title={
                debouncedSearch ||
                activeAdvanced > 0 ||
                group !== "todo" ||
                categoryUuid
                  ? "Nada con esos filtros"
                  : "No hay gastos en este rango"
              }
              description={
                debouncedSearch ||
                activeAdvanced > 0 ||
                group !== "todo" ||
                categoryUuid
                  ? "Probá con otra búsqueda, ampliá el rango o quitá los filtros."
                  : "Apuntá el recibo cuando llegue: es lo que después dice en qué se fue la plata."
              }
            />
          ) : (
            <>
              <Table
                columns={columns}
                rows={rows}
                rowKey={(row) => row.uuid}
                caption="Gastos con su categoría, su estado y lo que falta pagar"
                minWidth="64rem"
              />
              <Pagination
                page={page}
                lastPage={totals.lastPage}
                total={totals.total}
                take={TAKE}
                onChange={setPage}
              />
            </>
          )}
        </div>
      </Section>

      {/* ─── Diálogos ───────────────────────────────────────────────────── */}

      {panel === "create" || panel === "edit" ? (
        <ExpenseForm
          storeUuid={storeUuid}
          branches={branches}
          categories={categories}
          detail={panel === "edit" ? detail : null}
          onClose={() => {
            setPanel(null);
            setDetail(null);
          }}
          onSave={(values) => {
            if (panel === "edit" && active) {
              void run(() =>
                updateExpense({
                  storeUuid,
                  uuid: active.uuid,
                  ...(values.supplierUuid && {
                    supplierUuid: values.supplierUuid,
                  }),
                  expenseDate: values.expenseDate,
                  dueDate: values.dueDate,
                  vendorReference: values.vendorReference,
                  // `""` es "volver a la fecha del gasto" / "tomar de la ficha".
                  vendorDocumentDate: values.vendorDocumentDate,
                  vendorTaxId: values.vendorTaxId,
                  vendorName: values.vendorName,
                  taxAdjustment: values.taxAdjustment,
                  description: values.description,
                  lines: values.lines,
                }),
              );
              return;
            }
            void run(() =>
              createExpense({
                storeUuid,
                ...(values.branchUuid && { branchUuid: values.branchUuid }),
                ...(values.supplierUuid && {
                  supplierUuid: values.supplierUuid,
                }),
                expenseDate: values.expenseDate,
                ...(values.dueDate && { dueDate: values.dueDate }),
                ...(values.vendorReference && {
                  vendorReference: values.vendorReference,
                }),
                ...(values.vendorDocumentDate && {
                  vendorDocumentDate: values.vendorDocumentDate,
                }),
                ...(values.vendorTaxId && { vendorTaxId: values.vendorTaxId }),
                ...(values.vendorName && { vendorName: values.vendorName }),
                ...(values.taxAdjustment !== 0 && {
                  taxAdjustment: values.taxAdjustment,
                }),
                ...(values.description && { description: values.description }),
                lines: values.lines,
                ...(values.paidNow > 0 && {
                  paidNow: values.paidNow,
                  ...(values.irWithholding && {
                    irWithholding: values.irWithholding,
                  }),
                  ...(values.paymentMethodUuid && {
                    paymentMethodUuid: values.paymentMethodUuid,
                  }),
                }),
              }),
            );
          }}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "detail" && active ? (
        <ExpenseDetailDialog
          detail={detail}
          onClose={() => {
            setPanel(null);
            setActive(null);
            setDetail(null);
          }}
          onAction={(action) => act(active, action)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "pay" && active ? (
        <PayExpenseDialog
          storeUuid={storeUuid}
          expense={active}
          onClose={() => setPanel(null)}
          onConfirm={(values) =>
            void run(() =>
              payExpense({
                storeUuid,
                uuid: active.uuid,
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

      {panel === "categories" ? (
        <CategoryDialog
          categories={categories}
          onClose={() => setPanel(null)}
          onSave={(values) => {
            setIsBusy(true);
            setPanelError(null);
            void saveExpenseCategory({
              storeUuid,
              ...(values.uuid && { uuid: values.uuid }),
              name: values.name,
              ...(values.code && { code: values.code }),
              description: values.description,
              isActive: values.isActive,
            })
              .then((result) => {
                notify(result.message);
                // El diálogo se queda abierto: casi siempre se crean varias
                // seguidas, y cerrarlo obligaría a volver a abrirlo cada vez.
                reload();
              })
              .catch((error: unknown) => setPanelError(errorText(error)))
              .finally(() => setIsBusy(false));
          }}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}
    </div>
  );
};

export default ExpensesView;
