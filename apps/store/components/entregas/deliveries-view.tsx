"use client";

import React from "react";
import {
  advanceDelivery,
  assignDeliveryCourier,
  cancelDelivery,
  collectDelivery,
  createDelivery,
  fetchCouriers,
  fetchDeliveriesBoard,
  fetchDeliveryCities,
  fetchDeliveryDetail,
  fetchDeliverySummary,
  rescheduleDelivery,
  updateDelivery,
  type CourierOption,
  type DeliveryDetail,
  type DeliveryOrder,
  type DeliveryPaymentStatus,
  type DeliveryRow,
  type DeliveryStatus,
  type DeliverySummary,
  type DeliveryType,
} from "@nicore/data";
import {
  ChevronDown,
  MapPin,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Truck,
  Wallet,
} from "lucide-react";

import AdvanceDialog from "@/components/entregas/advance-dialog";
import CollectDialog from "@/components/entregas/collect-dialog";
import CourierSelect from "@/components/entregas/courier-select";
import DeliveryDetailDialog from "@/components/entregas/delivery-detail-dialog";
import DeliveryForm from "@/components/entregas/delivery-form";
import RescheduleDialog from "@/components/entregas/reschedule-dialog";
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
import {
  ADVANCE_LABEL,
  DELIVERY_STATUS,
  DELIVERY_TYPE,
  formatMinutes,
  formatQuantity,
  formatSchedule,
  lateState,
  mapLink,
  PAYMENT_STATUS,
  STATUS_GROUPS,
} from "@/lib/delivery-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 20;

type Panel =
  | null
  | "create"
  | "edit"
  | "detail"
  | "advance"
  | "collect"
  | "reschedule";

/** El paso que se ofrece de un toque desde la fila, según dónde esté. */
const QUICK_STEP: Partial<Record<DeliveryStatus, DeliveryStatus>> = {
  PENDING: "PREPARING",
  PREPARING: "READY",
  READY: "IN_TRANSIT",
  IN_TRANSIT: "DELIVERED",
  FAILED: "IN_TRANSIT",
};

/**
 * La pizarra de reparto.
 *
 * **Abre en "todo el trabajo"**: lo que está por preparar, listo, en la calle o
 * fallido. Lo entregado y lo cancelado ya no es trabajo, y dejarlo en la lista
 * la llena de ruido en una semana.
 *
 * **El orden lo manda la hora prometida**, con lo atrasado arriba y lo sin
 * fecha al final. Es el orden en que se reparte el trabajo de la mañana; por
 * número de entrega no sirve para nada.
 *
 * **Cada fila lleva su siguiente paso como botón.** Preparar, alistar, mandar y
 * entregar son cuatro toques sobre cuarenta entregas al día: meter un diálogo
 * de confirmación en medio sería meter ciento sesenta. Los pasos que salen mal
 * —fallar, cancelar, devolver— sí abren diálogo, porque exigen decir qué pasó.
 *
 * **Los filtros avanzados se esconden detrás de un botón** y se cuentan en él.
 * La barra de siempre son cuatro cosas —buscar, el grupo de estados, la
 * sucursal y el repartidor—; el resto son diez, y diez filtros a la vista
 * convierten una pizarra de trabajo en un formulario.
 */
const DeliveriesView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  // ─── Filtros ──────────────────────────────────────────────────────────────

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [group, setGroup] = React.useState<string>("todo");
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [courierUuid, setCourierUuid] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  // Los avanzados.
  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [type, setType] = React.useState<DeliveryType | "">("");
  const [paymentStatus, setPaymentStatus] = React.useState<
    DeliveryPaymentStatus | ""
  >("");
  const [city, setCity] = React.useState<string>("");
  const [order, setOrder] = React.useState<DeliveryOrder>("SCHEDULED");
  const [from, setFrom] = React.useState<string>("");
  const [to, setTo] = React.useState<string>("");
  const [todayOnly, setTodayOnly] = React.useState<boolean>(false);
  const [overdueOnly, setOverdueOnly] = React.useState<boolean>(false);
  const [unassignedOnly, setUnassignedOnly] = React.useState<boolean>(false);
  const [unscheduledOnly, setUnscheduledOnly] = React.useState<boolean>(false);
  const [pendingPaymentOnly, setPendingPaymentOnly] =
    React.useState<boolean>(false);
  const [withCoordinatesOnly, setWithCoordinatesOnly] =
    React.useState<boolean>(false);

  const activeAdvanced =
    (type ? 1 : 0) +
    (paymentStatus ? 1 : 0) +
    (city ? 1 : 0) +
    (from ? 1 : 0) +
    (to ? 1 : 0) +
    (todayOnly ? 1 : 0) +
    (overdueOnly ? 1 : 0) +
    (unassignedOnly ? 1 : 0) +
    (unscheduledOnly ? 1 : 0) +
    (pendingPaymentOnly ? 1 : 0) +
    (withCoordinatesOnly ? 1 : 0) +
    (order !== "SCHEDULED" ? 1 : 0);

  const clearAdvanced = (): void => {
    setType("");
    setPaymentStatus("");
    setCity("");
    setFrom("");
    setTo("");
    setTodayOnly(false);
    setOverdueOnly(false);
    setUnassignedOnly(false);
    setUnscheduledOnly(false);
    setPendingPaymentOnly(false);
    setWithCoordinatesOnly(false);
    setOrder("SCHEDULED");
    setPage(1);
  };

  // ─── Datos ────────────────────────────────────────────────────────────────

  const [rows, setRows] = React.useState<DeliveryRow[]>([]);
  const [totals, setTotals] = React.useState<{
    total: number;
    lastPage: number | null;
    open: number;
    overdue: number;
    unassigned: number;
    pending: number;
  }>({ total: 0, lastPage: 1, open: 0, overdue: 0, unassigned: 0, pending: 0 });
  const [summary, setSummary] = React.useState<DeliverySummary | null>(null);
  const [couriers, setCouriers] = React.useState<CourierOption[]>([]);
  const [cities, setCities] = React.useState<string[]>([]);

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [active, setActive] = React.useState<DeliveryRow | null>(null);
  const [detail, setDetail] = React.useState<DeliveryDetail | null>(null);
  const [target, setTarget] = React.useState<DeliveryStatus>("PREPARING");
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
    courierUuid,
    type,
    paymentStatus,
    city,
    order,
    from,
    to,
    todayOnly,
    overdueOnly,
    unassignedOnly,
    unscheduledOnly,
    pendingPaymentOnly,
    withCoordinatesOnly,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let alive = true;

    void Promise.all([
      fetchDeliveriesBoard({
        storeUuid: store.uuid,
        search: debouncedSearch || undefined,
        statuses: statuses.length > 0 ? statuses : undefined,
        type: type || undefined,
        paymentStatus: paymentStatus || undefined,
        branchUuid: branchUuid || undefined,
        courierUuid: courierUuid || undefined,
        city: city || undefined,
        from: from || undefined,
        to: to || undefined,
        todayOnly: todayOnly || undefined,
        overdueOnly: overdueOnly || undefined,
        unassignedOnly: unassignedOnly || undefined,
        unscheduledOnly: unscheduledOnly || undefined,
        pendingPaymentOnly: pendingPaymentOnly || undefined,
        withCoordinatesOnly: withCoordinatesOnly || undefined,
        order,
        page,
        take: TAKE,
      }),
      fetchDeliverySummary({
        storeUuid: store.uuid,
        branchUuid: branchUuid || undefined,
        courierUuid: courierUuid || undefined,
      }),
    ])
      .then(([board, loadedSummary]) => {
        if (!alive) return;
        setRows(board.data);
        setTotals({
          total: board.total,
          lastPage: board.lastPage,
          open: board.openCount,
          overdue: board.overdueCount,
          unassigned: board.unassignedCount,
          pending: board.pendingToCollect,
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

  // Los catálogos de los filtros se piden una vez: no dependen de la búsqueda.
  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let alive = true;

    void Promise.all([
      fetchCouriers(store.uuid),
      fetchDeliveryCities(store.uuid),
    ])
      .then(([loadedCouriers, loadedCities]) => {
        if (!alive) return;
        setCouriers(loadedCouriers);
        setCities(loadedCities);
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
    keepPanel = false,
  ): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const result = await action();
      if (!keepPanel) {
        setPanel(null);
        setActive(null);
        setDetail(null);
      }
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

  const openDetail = async (row: DeliveryRow): Promise<void> => {
    if (!store) return;
    setActive(row);
    setDetail(null);
    setPanelError(null);
    setPanel("detail");
    setDetail(
      await fetchDeliveryDetail({
        storeUuid: store.uuid,
        uuid: row.uuid,
      }).catch(() => null),
    );
  };

  const step = (row: DeliveryRow, status: DeliveryStatus): void => {
    if (!store) return;
    // Los pasos que salen mal exigen motivo, así que abren diálogo. Los que
    // salen bien se dan de un toque: es el trabajo del día, cuarenta veces.
    if (["FAILED", "CANCELLED", "RETURNED"].includes(status)) {
      setActive(row);
      setTarget(status);
      setPanelError(null);
      setPanel("advance");
      return;
    }
    void run(() =>
      advanceDelivery({ storeUuid: store.uuid, uuid: row.uuid, status }),
    );
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el reparto…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const storeUuid = store.uuid;

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const columns: Column<DeliveryRow>[] = [
    {
      key: "cuando",
      header: "Prometida",
      render: (row) => {
        const late = lateState(row.minutesLate, row.isOpen);
        return (
          <div className="min-w-0">
            <p className="whitespace-nowrap font-medium text-texto">
              {formatSchedule(row.scheduledAt)}
            </p>
            {late ? (
              <StatusChip tone={late.tone} label={late.label} />
            ) : (
              <p className="cifra truncate text-xs text-tenue">
                {row.deliveryNumber}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "destino",
      header: "A dónde va",
      render: (row) => {
        const map = mapLink(row.latitude, row.longitude, row.address);
        return (
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => void openDetail(row)}
              className="truncate text-left font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
            >
              {row.recipientName ?? row.customerName ?? row.deliveryNumber}
            </button>
            <p className="flex items-center gap-1 truncate text-xs text-tenue">
              {row.type === "PICKUP" ? (
                DELIVERY_TYPE.PICKUP.label
              ) : (
                <>
                  {map ? (
                    <a
                      href={map}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 truncate underline decoration-dotted transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                    >
                      <MapPin size={11} aria-hidden="true" className="shrink-0" />
                      <span className="truncate">
                        {row.city ?? row.address}
                      </span>
                    </a>
                  ) : (
                    <span className="truncate">{row.address ?? "—"}</span>
                  )}
                </>
              )}
            </p>
          </div>
        );
      },
    },
    {
      key: "telefono",
      header: "Llamar",
      hideBelow: "lg",
      render: (row) =>
        row.recipientPhone ? (
          <a
            href={`tel:${row.recipientPhone.replace(/\s/g, "")}`}
            className="cifra inline-flex items-center gap-1 whitespace-nowrap text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <Phone size={12} aria-hidden="true" />
            {row.recipientPhone}
          </a>
        ) : (
          <span className="text-xs text-tenue">sin teléfono</span>
        ),
    },
    {
      key: "lleva",
      header: "Lleva",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {row.itemCount} × {formatQuantity(row.totalQuantity)}
        </span>
      ),
    },
    {
      key: "repartidor",
      header: "Quién",
      hideBelow: "md",
      render: (row) =>
        row.courierName ? (
          <span className="truncate text-texto">{row.courierName}</span>
        ) : row.isOpen ? (
          // Sin repartidor no sale a la calle, así que se ofrece asignarlo aquí
          // mismo en vez de obligar a abrir la ficha.
          <CourierSelect
            couriers={couriers}
            ariaLabel={`Asignar repartidor a ${row.deliveryNumber}`}
            value=""
            onChange={(uuid) =>
              void run(() =>
                assignDeliveryCourier({
                  storeUuid,
                  uuid: row.uuid,
                  courierUuid: uuid || undefined,
                }),
              )
            }
            placeholder="Asignar…"
            disabled={isBusy}
            className="h-10 text-sm"
          />
        ) : (
          <span className="text-xs text-tenue">nadie</span>
        ),
    },
    {
      key: "estado",
      header: "Cómo va",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusChip
            tone={DELIVERY_STATUS[row.status].tone}
            label={DELIVERY_STATUS[row.status].label}
          />
          {row.paymentStatus === "COD" ? (
            <StatusChip
              tone={row.status === "DELIVERED" ? "error" : "aviso"}
              label={
                row.status === "DELIVERED"
                  ? "Falta cobrar"
                  : PAYMENT_STATUS.COD.label
              }
            />
          ) : null}
        </div>
      ),
    },
    {
      key: "cobrar",
      header: "Cobrar",
      align: "right",
      hideBelow: "md",
      render: (row) =>
        row.paymentStatus === "COD" && row.amountToCollect > 0 ? (
          <b className="cifra font-semibold whitespace-nowrap text-aviso">
            <Money amount={row.amountToCollect} />
          </b>
        ) : (
          <span className="text-xs text-tenue">—</span>
        ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => {
        const next = QUICK_STEP[row.status];
        const needsCollect =
          row.paymentStatus === "COD" && row.status === "DELIVERED";
        return (
          <span className="flex justify-end gap-1">
            {needsCollect ? (
              <Button
                size="md"
                onClick={() => {
                  setActive(row);
                  setPanelError(null);
                  setPanel("collect");
                }}
                disabled={isBusy}
              >
                <Wallet size={15} aria-hidden="true" />
                Cobrar
              </Button>
            ) : next ? (
              <Button
                size="md"
                variant={next === "DELIVERED" ? "primary" : "secondary"}
                onClick={() => step(row, next)}
                disabled={isBusy}
              >
                {ADVANCE_LABEL[next]}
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
        );
      },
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
      label: "Solo de hoy",
      hint: "Prometidas para hoy",
      value: todayOnly,
      set: setTodayOnly,
    },
    {
      label: "Solo atrasadas",
      hint: "Se pasó la hora y no se entregó",
      value: overdueOnly,
      set: setOverdueOnly,
    },
    {
      label: "Sin repartidor",
      hint: "La cola que hay que repartir",
      value: unassignedOnly,
      set: setUnassignedOnly,
    },
    {
      label: "Sin fecha",
      hint: "Nadie sabe cuándo van, y por eso se olvidan",
      value: unscheduledOnly,
      set: setUnscheduledOnly,
    },
    {
      label: "Contra entrega",
      hint: "Plata que está en la calle",
      value: pendingPaymentOnly,
      set: setPendingPaymentOnly,
    },
    {
      label: "Con ubicación",
      hint: "Tienen coordenadas para el mapa",
      value: withCoordinatesOnly,
      set: setWithCoordinatesOnly,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Entregas
          </h1>
          <p className="text-sm text-tenue">
            Qué hay que despachar, quién lo lleva y qué falta cobrar.
          </p>
        </div>

        <Button
          size="md"
          onClick={() => {
            setActive(null);
            setPanelError(null);
            setPanel("create");
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Nueva entrega
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Trabajo abierto"
          value={summary?.openCount ?? 0}
          hint={
            summary
              ? `${summary.todayCount} para hoy · ${summary.unscheduledCount} sin fecha`
              : ""
          }
        />
        <StatCard
          label="Atrasadas"
          value={summary?.overdueCount ?? 0}
          tone={(summary?.overdueCount ?? 0) > 0 ? "danger" : "success"}
          hint={
            (summary?.overdueCount ?? 0) > 0
              ? "Se pasó la hora prometida"
              : "Todo en hora"
          }
        />
        <StatCard
          label="Plata en la calle"
          value={<Money amount={summary?.pendingToCollect ?? 0} compact />}
          tone={(summary?.pendingToCollect ?? 0) > 0 ? "warning" : "neutral"}
          hint="Contra entrega sin cobrar"
        />
        <StatCard
          label="Entregadas hoy"
          value={summary?.deliveredToday ?? 0}
          tone="success"
          hint={
            summary?.averageMinutesToDeliver !== null &&
            summary?.averageMinutesToDeliver !== undefined
              ? `${formatMinutes(summary.averageMinutesToDeliver)} de media`
              : "Sin historial todavía"
          }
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

      {/* ─── Cómo va cada repartidor ─────────────────────────────────────── */}

      {summary && summary.couriers.length > 0 ? (
        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borde px-4 py-3">
            <h3 className="text-[15px] font-semibold tracking-tight text-texto">
              Quién lleva qué
            </h3>
            <p className="text-xs text-tenue">
              {summary.onTimeRate !== null
                ? `${summary.onTimeRate}% llegó a tiempo`
                : "Sin entregas con fecha todavía"}
              {summary.failureRate !== null
                ? ` · ${summary.failureRate}% no se pudo entregar`
                : ""}
            </p>
          </div>

          <ul className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {summary.couriers.map((courier) => (
              <li key={courier.uuid ?? "sin-asignar"}>
                <button
                  type="button"
                  aria-pressed={courierUuid === (courier.uuid ?? "")}
                  disabled={courier.uuid === null}
                  onClick={() => {
                    setCourierUuid(courier.uuid ?? "");
                    setPage(1);
                  }}
                  className={`w-full rounded-campo border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-default ${
                    courierUuid === courier.uuid && courier.uuid
                      ? "border-violeta bg-violeta-suave"
                      : "border-borde bg-superficie-2 hover:border-violeta disabled:hover:border-borde"
                  }`}
                >
                  <p className="truncate text-sm font-semibold text-texto">
                    {courier.name}
                  </p>
                  <p className="text-xs text-tenue">
                    lleva{" "}
                    <b className="cifra font-semibold text-texto">
                      {courier.openCount}
                    </b>
                    {courier.overdueCount > 0 ? (
                      <span className="font-semibold text-error">
                        {" "}
                        · {courier.overdueCount} atrasada
                        {courier.overdueCount === 1 ? "" : "s"}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-tenue">
                    {courier.deliveredCount} entregadas
                    {courier.averageMinutes !== null
                      ? ` · ${formatMinutes(courier.averageMinutes)} en ruta`
                      : ""}
                    {courier.pendingToCollect > 0
                      ? ` · C$ ${courier.pendingToCollect.toFixed(2)} por cobrar`
                      : ""}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Section
        title="Pizarra de reparto"
        description="Lo prometido primero y lo atrasado arriba. Lo sin fecha, al final."
        aside={
          courierUuid ? (
            <Button
              size="md"
              variant="ghost"
              onClick={() => {
                setCourierUuid("");
                setPage(1);
              }}
            >
              Ver de todos
            </Button>
          ) : null
        }
        flush
      >
        {/* ─── La barra de siempre ──────────────────────────────────────── */}

        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_170px_180px_auto]">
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
              placeholder="Buscar por número, nombre, teléfono, dirección o nota…"
              aria-label="Buscar entregas"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          {branches.length > 1 ? (
            <select
              value={branchUuid}
              onChange={(e) => {
                setBranchUuid(e.target.value);
                setPage(1);
              }}
              aria-label="Sucursal"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            >
              <option value="">Todas las sucursales</option>
              {branches.map((branch) => (
                <option key={branch.uuid} value={branch.uuid}>
                  {branch.name}
                </option>
              ))}
            </select>
          ) : (
            <div />
          )}

          <CourierSelect
            couriers={couriers}
            value={courierUuid}
            onChange={(uuid) => {
              setCourierUuid(uuid);
              setPage(1);
            }}
            placeholder="Cualquier repartidor"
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

        <div
          role="group"
          aria-label="Filtrar por estado"
          className="flex flex-wrap gap-1.5 border-b border-borde px-3 py-2.5"
        >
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

        {/* ─── Los avanzados ────────────────────────────────────────────── */}

        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value as DeliveryType | "");
                  setPage(1);
                }}
                aria-label="Cómo llega"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Cualquier modo</option>
                <option value="LOCAL_DELIVERY">A domicilio</option>
                <option value="PICKUP">Retiro en tienda</option>
                <option value="THIRD_PARTY">Por mensajería</option>
              </select>

              <select
                value={paymentStatus}
                onChange={(e) => {
                  setPaymentStatus(e.target.value as DeliveryPaymentStatus | "");
                  setPage(1);
                }}
                aria-label="Cómo se cobra"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Cualquier cobro</option>
                <option value="PAID">Ya pagada</option>
                <option value="COD">Contra entrega</option>
                <option value="UNPAID">Sin pagar</option>
              </select>

              <select
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPage(1);
                }}
                aria-label="Ciudad o barrio"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Cualquier zona</option>
                {cities.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <select
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as DeliveryOrder);
                  setPage(1);
                }}
                aria-label="Cómo se ordena"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="SCHEDULED">Por hora prometida</option>
                <option value="ROUTE">Por zona, para armar ruta</option>
                <option value="CUSTOMER">Por cliente</option>
                <option value="NEWEST">Las más nuevas primero</option>
              </select>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ent-from"
                  className="mb-1 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
                >
                  Prometidas desde
                </label>
                <input
                  id="ent-from"
                  type="date"
                  value={from}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setPage(1);
                  }}
                  className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
              </div>
              <div>
                <label
                  htmlFor="ent-to"
                  className="mb-1 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
                >
                  Hasta
                </label>
                <input
                  id="ent-to"
                  type="date"
                  value={to}
                  onChange={(e) => {
                    setTo(e.target.value);
                    setPage(1);
                  }}
                  className="cifra h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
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
              Abiertas{" "}
              <b className="cifra font-semibold text-texto">{totals.open}</b>
            </span>
            {totals.overdue > 0 ? (
              <span className="text-tenue">
                Atrasadas{" "}
                <b className="cifra font-semibold text-error">
                  {totals.overdue}
                </b>
              </span>
            ) : null}
            {totals.unassigned > 0 ? (
              <span className="text-tenue">
                Sin repartidor{" "}
                <b className="cifra font-semibold text-aviso">
                  {totals.unassigned}
                </b>
              </span>
            ) : null}
            {totals.pending > 0 ? (
              <span className="text-tenue">
                Por cobrar{" "}
                <b className="cifra font-semibold text-aviso">
                  <Money amount={totals.pending} />
                </b>
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && !isLoading ? (
            <EmptyState
              icon={Truck}
              title={
                debouncedSearch || activeAdvanced > 0 || group !== "todo"
                  ? "Nada con esos filtros"
                  : "No hay nada por despachar"
              }
              description={
                debouncedSearch || activeAdvanced > 0 || group !== "todo"
                  ? "Probá con otra búsqueda o quitá los filtros."
                  : "Cuando haya algo que llevar, aparece acá ordenado por la hora prometida."
              }
            />
          ) : (
            <>
              <Table
                columns={columns}
                rows={rows}
                rowKey={(row) => row.uuid}
                caption="Entregas con su hora prometida, a dónde van y qué falta hacer"
                minWidth="70rem"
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
        <DeliveryForm
          storeUuid={storeUuid}
          branches={branches}
          couriers={couriers}
          delivery={panel === "edit" ? active : null}
          onClose={() => setPanel(null)}
          onSave={(values) => {
            if (panel === "edit" && active) {
              void run(() =>
                updateDelivery({
                  storeUuid,
                  uuid: active.uuid,
                  type: values.type,
                  paymentStatus: values.paymentStatus,
                  ...(values.scheduledAt && {
                    scheduledAt: values.scheduledAt,
                  }),
                  ...(values.address && { address: values.address }),
                  notes: values.notes,
                }),
              );
              return;
            }
            void run(() =>
              createDelivery({
                storeUuid,
                branchUuid: values.branchUuid,
                type: values.type,
                paymentStatus: values.paymentStatus,
                ...(values.scheduledAt && { scheduledAt: values.scheduledAt }),
                ...(values.courierUuid && { courierUuid: values.courierUuid }),
                ...(values.customerUuid && {
                  customerUuid: values.customerUuid,
                }),
                ...(values.address && { address: values.address }),
                lines: values.lines,
                ...(values.notes && { notes: values.notes }),
              }),
            );
          }}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "detail" && active ? (
        <DeliveryDetailDialog
          detail={detail}
          couriers={couriers}
          isOwner={isOwner}
          onClose={() => {
            setPanel(null);
            setActive(null);
            setDetail(null);
          }}
          onAdvance={(status) => {
            if (["FAILED", "CANCELLED", "RETURNED"].includes(status)) {
              setTarget(status);
              setPanelError(null);
              setPanel("advance");
              return;
            }
            void run(() =>
              advanceDelivery({ storeUuid, uuid: active.uuid, status }),
            );
          }}
          onAssign={(courierUuidValue) =>
            void run(() =>
              assignDeliveryCourier({
                storeUuid,
                uuid: active.uuid,
                courierUuid: courierUuidValue || undefined,
              }),
            )
          }
          onReschedule={() => {
            setPanelError(null);
            setPanel("reschedule");
          }}
          onCollect={() => {
            setPanelError(null);
            setPanel("collect");
          }}
          onEdit={() => {
            setPanelError(null);
            setPanel("edit");
          }}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "advance" && active ? (
        <AdvanceDialog
          delivery={active}
          target={target}
          onClose={() => setPanel(null)}
          onConfirm={(reason) => {
            // Cancelar tiene su propia mutación porque es del dueño.
            if (target === "CANCELLED") {
              void run(() =>
                cancelDelivery({ storeUuid, uuid: active.uuid, reason }),
              );
              return;
            }
            void run(() =>
              advanceDelivery({
                storeUuid,
                uuid: active.uuid,
                status: target,
                reason,
              }),
            );
          }}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "collect" && active ? (
        <CollectDialog
          storeUuid={storeUuid}
          delivery={active}
          onClose={() => setPanel(null)}
          onConfirm={(values) =>
            void run(() =>
              collectDelivery({
                storeUuid,
                uuid: active.uuid,
                ...(values.amount > 0 && { amount: values.amount }),
                ...(values.paymentMethodUuid && {
                  paymentMethodUuid: values.paymentMethodUuid,
                }),
                ...(values.reference && { reference: values.reference }),
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "reschedule" && active ? (
        <RescheduleDialog
          delivery={active}
          onClose={() => setPanel(null)}
          onConfirm={(values) =>
            void run(() =>
              rescheduleDelivery({
                storeUuid,
                uuid: active.uuid,
                scheduledAt: values.scheduledAt,
                ...(values.reason && { reason: values.reason }),
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}
    </div>
  );
};

export default DeliveriesView;
