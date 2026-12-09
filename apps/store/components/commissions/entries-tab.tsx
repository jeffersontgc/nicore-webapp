"use client";

import React from "react";
import {
  cancelCommissionEntry,
  fetchCommissionEntries,
  fetchCommissionPlans,
  type CommissionEntriesView,
  type CommissionEntry,
  type CommissionOrder,
  type CommissionPlan,
  type CommissionStatus,
} from "@nicore/data";
import {
  ChevronDown,
  ListChecks,
  SlidersHorizontal,
} from "lucide-react";

import type { TabProps } from "@/components/commissions/tab-props";
import Button from "@/components/ui/button";
import ChipGroup, { Chip } from "@/components/ui/chip-group";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import SearchField from "@/components/ui/search-field";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import {
  COMMISSION_STATUS,
  formatDate,
  formatDateTime,
  formatMoney,
  formatPercent,
  RULE_TYPE,
} from "@/lib/commission-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 25;

const STATUS_GROUPS: Array<{
  id: string;
  label: string;
  statuses: CommissionStatus[];
}> = [
  { id: "todo", label: "Todas", statuses: [] },
  { id: "pendientes", label: "Por revisar", statuses: ["PENDING"] },
  { id: "aprobadas", label: "Autorizadas", statuses: ["APPROVED"] },
  { id: "pagadas", label: "Pagadas", statuses: ["PAID"] },
  { id: "canceladas", label: "Canceladas", statuses: ["CANCELLED"] },
];

/**
 * Qué proporción de la venta estaba cobrada cuando se calculó la comisión.
 *
 * Es la columna que contesta la única pregunta que un vendedor hace de verdad:
 * "vendí diez mil, ¿por qué me pagan la mitad?". Sin esto la respuesta es "así
 * lo calculó el sistema", que no es una respuesta.
 */
const CollectedRatio = ({ ratio }: { ratio: number | null }) => {
  if (ratio === null) return <span className="text-tenue">—</span>;

  // Ya viene en porcentaje desde el servidor (0 a 100), no en fracción.
  // Multiplicarlo otra vez daba "4000 %" en una venta cobrada al cuarenta.
  const percent = Math.round(ratio);
  const tone =
    percent >= 100 ? "bg-exito" : percent >= 50 ? "bg-aviso" : "bg-error";

  return (
    <span className="flex items-center justify-end gap-2">
      <span
        aria-hidden="true"
        className="h-1.5 w-12 overflow-hidden rounded-full bg-superficie-2"
      >
        <span
          className={`block h-full rounded-full ${tone}`}
          style={{ width: `${Math.min(100, Math.max(4, percent))}%` }}
        />
      </span>
      <b className="cifra w-10 text-right text-xs font-semibold text-tenue">
        {percent} %
      </b>
    </span>
  );
};

/**
 * Cada comisión, una por una.
 *
 * **Es un registro que solo crece.** Nunca se edita una comisión: si el cliente
 * abona más, se añade la parte nueva; si devuelve, se añade un ajuste en
 * negativo. Por eso la lista puede tener tres líneas de la misma venta, y por
 * eso cada línea dice de qué venta salió y cuánto de ella estaba cobrado.
 *
 * **Los ajustes en contra se ven en rojo y con su signo.** Un ajuste presentado
 * como un importe más, sin signo, es la clase de línea que alguien suma a mano
 * y le sale otra cifra que la del total.
 */
const EntriesTab = ({ storeUuid, from, to, overview, reload }: TabProps) => {
  // ─── Filtros ──────────────────────────────────────────────────────────────

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [group, setGroup] = React.useState<string>("todo");
  const [employeeUuid, setEmployeeUuid] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [ruleType, setRuleType] = React.useState<string>("");
  const [planUuid, setPlanUuid] = React.useState<string>("");
  const [minimumAmount, setMinimumAmount] = React.useState<string>("");
  const [maximumAmount, setMaximumAmount] = React.useState<string>("");
  const [clawbacksOnly, setClawbacksOnly] = React.useState<boolean>(false);
  const [bonusesOnly, setBonusesOnly] = React.useState<boolean>(false);
  const [settledOnly, setSettledOnly] = React.useState<boolean>(false);
  const [order, setOrder] = React.useState<CommissionOrder>("RECENT");

  const activeAdvanced =
    (ruleType ? 1 : 0) +
    (planUuid ? 1 : 0) +
    (minimumAmount ? 1 : 0) +
    (maximumAmount ? 1 : 0) +
    (clawbacksOnly ? 1 : 0) +
    (bonusesOnly ? 1 : 0) +
    (settledOnly ? 1 : 0) +
    (order !== "RECENT" ? 1 : 0);

  const clearAdvanced = (): void => {
    setRuleType("");
    setPlanUuid("");
    setMinimumAmount("");
    setMaximumAmount("");
    setClawbacksOnly(false);
    setBonusesOnly(false);
    setSettledOnly(false);
    setOrder("RECENT");
    setPage(1);
  };

  // ─── Datos ────────────────────────────────────────────────────────────────

  const [view, setView] = React.useState<CommissionEntriesView | null>(null);
  const [plans, setPlans] = React.useState<CommissionPlan[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [active, setActive] = React.useState<CommissionEntry | null>(null);
  const [panel, setPanel] = React.useState<null | "detail" | "cancel">(null);
  const [reason, setReason] = React.useState<string>("");
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const statuses =
    STATUS_GROUPS.find((item) => item.id === group)?.statuses ?? [];

  const filterKey = [
    debouncedSearch,
    group,
    employeeUuid,
    ruleType,
    planUuid,
    minimumAmount,
    maximumAmount,
    clawbacksOnly,
    bonusesOnly,
    settledOnly,
    order,
    from,
    to,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchCommissionEntries({
      storeUuid,
      ...(debouncedSearch && { search: debouncedSearch }),
      ...(statuses.length > 0 && { statuses }),
      ...(employeeUuid && { employeeUuid }),
      ...(ruleType && { ruleTypes: [ruleType] }),
      ...(planUuid && { planUuid }),
      ...(minimumAmount && { minimumAmount: Number(minimumAmount) }),
      ...(maximumAmount && { maximumAmount: Number(maximumAmount) }),
      ...(clawbacksOnly && { clawbacksOnly: true }),
      ...(bonusesOnly && { bonusesOnly: true }),
      ...(settledOnly && { settledOnly: true }),
      from,
      to,
      order,
      page,
      take: TAKE,
    })
      .then((loaded) => {
        if (!alive) return;
        setView(loaded);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (alive) setLoadedKey(filterKey);
      });

    return (): void => {
      alive = false;
    };
    // `statuses` sale de `group`, que ya está en la clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeUuid, filterKey, reloadToken]);

  React.useEffect((): (() => void) => {
    let alive = true;
    void fetchCommissionPlans({ storeUuid, includeInactive: true })
      .then((loaded) => {
        if (alive) setPlans(loaded);
      })
      .catch(() => undefined);
    return (): void => {
      alive = false;
    };
  }, [storeUuid]);

  const toastTimer = React.useRef<number | null>(null);
  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  const cancel = (): void => {
    if (!active) return;
    setIsBusy(true);
    setPanelError(null);
    void cancelCommissionEntry({
      storeUuid,
      uuid: active.uuid,
      reason: reason.trim(),
    })
      .then((result) => {
        setPanel(null);
        setActive(null);
        setReason("");
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const columns: Column<CommissionEntry>[] = [
    {
      key: "persona",
      header: "Quién",
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => {
              setActive(row);
              setPanelError(null);
              setPanel("detail");
            }}
            className="block max-w-full text-left font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <TruncatedText isFocusable={false}>{row.employeeName}</TruncatedText>
          </button>
          <p className="cifra truncate text-xs text-tenue">
            {formatDateTime(row.calculatedAt)}
          </p>
        </div>
      ),
    },
    {
      key: "venta",
      header: "De qué venta",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra truncate text-texto">
            {row.saleNumber ?? "Bono del período"}
          </p>
          <TruncatedText className="text-xs text-tenue">
            {row.saleDate
              ? `${formatDate(row.saleDate)} · C$ ${formatMoney(row.saleTotal ?? 0)}`
              : row.periodStart && row.periodEnd
                ? `${formatDate(row.periodStart)} – ${formatDate(row.periodEnd)}`
                : "—"}
          </TruncatedText>
        </div>
      ),
    },
    {
      key: "regla",
      header: "Por qué regla",
      hideBelow: "lg",
      render: (row) => (
        <div className="min-w-0">
          <TruncatedText className="text-sm text-texto">
            {row.ruleType ? RULE_TYPE[row.ruleType].short : "—"}
            {row.rate !== null ? ` · ${formatPercent(row.rate)}` : ""}
          </TruncatedText>
          <TruncatedText className="text-xs text-tenue">
            {row.planName ?? "sin plan"}
            {row.baseAmount > 0 ? ` · base C$ ${formatMoney(row.baseAmount)}` : ""}
          </TruncatedText>
        </div>
      ),
    },
    {
      key: "cobrado",
      header: "Cobrado",
      align: "right",
      hideBelow: "md",
      render: (row) => <CollectedRatio ratio={row.collectedRatio} />,
    },
    {
      key: "estado",
      header: "Cómo va",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusChip
            tone={COMMISSION_STATUS[row.status].tone}
            label={COMMISSION_STATUS[row.status].label}
          />
          {row.settlementNumber ? (
            <span className="cifra truncate text-xs text-tenue">
              {row.settlementNumber}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "importe",
      header: "Comisión",
      align: "right",
      render: (row) => (
        <b
          className={`cifra font-semibold whitespace-nowrap ${
            row.isClawback ? "text-error-texto" : "text-texto"
          }`}
        >
          {row.isClawback ? "−" : ""}
          <Money amount={Math.abs(row.commissionAmount)} />
        </b>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          {row.allowedActions.includes("CANCEL") ? (
            <Button
              size="md"
              variant="ghost"
              onClick={() => {
                setActive(row);
                setReason("");
                setPanelError(null);
                setPanel("cancel");
              }}
            >
              Cancelar
            </Button>
          ) : null}
        </span>
      ),
    },
  ];

  // ─── Pintado ──────────────────────────────────────────────────────────────

  const people = overview?.rows ?? [];

  return (
    <div className="space-y-4">
      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-tarjeta border border-exito/30 bg-exito-suave px-4 py-3 text-sm font-medium text-exito-texto"
        >
          {toast}
        </p>
      ) : null}

      {loadError ? <ErrorNote message={loadError} /> : null}

      <Section
        title="Comisiones"
        description="Una línea por cada cálculo. Nunca se edita una: se añade la diferencia."
        flush
      >
        {/* La barra de siempre */}
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          <SearchField
            label="Buscar comisiones"
            value={search}
            onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            onClear={() => {
                setSearch("");
                setPage(1);
              }}
            autoComplete="off"
            placeholder="Buscar por persona, venta o liquidación…"
          />

          <select
            value={employeeUuid}
            onChange={(e) => {
              setEmployeeUuid(e.target.value);
              setPage(1);
            }}
            aria-label="De quién"
            className="w-full min-w-0 lg:w-56 h-9 rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
          >
            <option value="">De todo el equipo</option>
            {people.map((person) => (
              <option key={person.employeeUuid} value={person.employeeUuid}>
                {person.employeeName}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((value) => !value)}
            className={`flex items-center justify-center gap-2 rounded-campo border font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta h-9 px-3 text-[13px] max-sm:min-h-11 pointer-coarse:min-h-11 ${
              activeAdvanced > 0
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie text-texto hover:border-borde-3"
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

        {/* El eje con el que se lee: en qué etapa está */}
        <div className="border-b border-borde px-3 py-2.5">
          <ChipGroup
            ariaLabel="Filtrar por etapa"
            items={STATUS_GROUPS}
            value={group}
            onChange={(id) => {
              setGroup(id);
              setPage(1);
            }}
            layout="wrap"
          />
        </div>

        {/* Los avanzados */}
        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={ruleType}
                onChange={(e) => {
                  setRuleType(e.target.value);
                  setPage(1);
                }}
                aria-label="Por qué regla se pagó"
                className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
              >
                <option value="">Por cualquier regla</option>
                {Object.entries(RULE_TYPE).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>

              <select
                value={planUuid}
                onChange={(e) => {
                  setPlanUuid(e.target.value);
                  setPage(1);
                }}
                aria-label="De qué plan"
                className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
              >
                <option value="">De cualquier plan</option>
                {plans.map((plan) => (
                  <option key={plan.uuid} value={plan.uuid}>
                    {plan.name}
                  </option>
                ))}
              </select>

              <select
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as CommissionOrder);
                  setPage(1);
                }}
                aria-label="Cómo se ordena"
                className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
              >
                <option value="RECENT">Lo más reciente primero</option>
                <option value="AMOUNT">Las de más importe primero</option>
                <option value="EMPLOYEE">Agrupadas por persona</option>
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
                  className="cifra w-0 min-w-0 flex-1 text-right h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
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
                  className="cifra w-0 min-w-0 flex-1 text-right h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                {
                  on: clawbacksOnly,
                  set: setClawbacksOnly,
                  label: "Solo los ajustes en contra",
                  title: "Lo que se descontó por devoluciones",
                },
                {
                  on: bonusesOnly,
                  set: setBonusesOnly,
                  label: "Solo los bonos",
                  title: "Los que no salen de una venta sino de una meta",
                },
                {
                  on: settledOnly,
                  set: setSettledOnly,
                  label: "Solo las liquidadas",
                  title: "Las que ya entraron en un documento de pago",
                },
              ].map((toggle) => (
                <Chip
                  key={toggle.label}
                  label={toggle.label}
                  isActive={toggle.on}
                  title={toggle.title}
                  onClick={() => {
                    toggle.set((value) => !value);
                    setPage(1);
                  }}
                />
              ))}

              {activeAdvanced > 0 ? (
                <Button size="md" variant="ghost" onClick={clearAdvanced}>
                  Quitar los filtros
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Los totales del filtro: lo ganado y lo descontado, nunca solo el neto */}
        {view && view.data.length > 0 ? (
          <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
            <span className="text-tenue">
              {view.total} {view.total === 1 ? "comisión" : "comisiones"}
            </span>
            <span className="text-tenue">
              Ganado{" "}
              <b className="cifra font-bold text-texto">
                <Money amount={view.filteredEarned} />
              </b>
            </span>
            {view.filteredClawbacks > 0 ? (
              <span className="text-tenue">
                Ajustes{" "}
                <b className="cifra font-bold text-error-texto">
                  −<Money amount={view.filteredClawbacks} />
                </b>
              </span>
            ) : null}
            <span className="text-tenue">
              Neto{" "}
              <b className="cifra font-bold text-texto">
                <Money amount={view.filteredAmount} />
              </b>
            </span>
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {view && view.data.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title={
                debouncedSearch || activeAdvanced > 0 || group !== "todo"
                  ? "Nada con esos filtros"
                  : "No hay comisiones en este rango"
              }
              description={
                debouncedSearch || activeAdvanced > 0 || group !== "todo"
                  ? "Probá con otro rango o quitá los filtros."
                  : "Calculá lo devengado desde el resumen y las comisiones aparecen acá."
              }
            />
          ) : view ? (
            <>
              <Table
                columns={columns}
                rows={view.data}
                rowKey={(row) => row.uuid}
                caption="Comisiones con su venta, la regla que las produjo, cuánto estaba cobrado y su importe"
                minWidth="66rem"
              />
              <Pagination
                page={page}
                lastPage={view.lastPage}
                total={view.total}
                take={TAKE}
                onChange={setPage}
              />
            </>
          ) : null}
        </div>
      </Section>

      {/* ─── Diálogos ─────────────────────────────────────────────────────── */}

      {panel === "detail" && active ? (
        <Modal
          title={
            active.isClawback
              ? `Ajuste en contra de ${active.employeeName}`
              : `Comisión de ${active.employeeName}`
          }
          subtitle={formatDateTime(active.calculatedAt)}
          badge={
            <StatusChip
              tone={COMMISSION_STATUS[active.status].tone}
              label={COMMISSION_STATUS[active.status].label}
            />
          }
          size="md"
          onClose={() => {
            setPanel(null);
            setActive(null);
          }}
          footer={
            <>
              {active.allowedActions.includes("CANCEL") ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setReason("");
                    setPanelError(null);
                    setPanel("cancel");
                  }}
                >
                  Cancelarla
                </Button>
              ) : null}
              <Button
                onClick={() => {
                  setPanel(null);
                  setActive(null);
                }}
              >
                Listo
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-sm text-tenue">
              {COMMISSION_STATUS[active.status].hint}
            </p>

            <dl className="divide-y divide-borde rounded-campo border border-borde">
              {[
                {
                  label: "Importe",
                  value: (
                    <b
                      className={`cifra font-bold ${
                        active.isClawback ? "text-error-texto" : "text-texto"
                      }`}
                    >
                      {active.isClawback ? "−" : ""}
                      <Money amount={Math.abs(active.commissionAmount)} />
                    </b>
                  ),
                },
                {
                  label: "Venta",
                  value: active.saleNumber
                    ? `${active.saleNumber}${
                        active.saleTotal !== null
                          ? ` · C$ ${formatMoney(active.saleTotal)}`
                          : ""
                      }`
                    : "Bono del período, no sale de una venta",
                },
                {
                  label: "Cobrado de esa venta",
                  value:
                    active.collectedRatio === null
                      ? "—"
                      : `${Math.round(active.collectedRatio)} % cuando se calculó`,
                },
                {
                  label: "Regla",
                  value: active.ruleType
                    ? `${RULE_TYPE[active.ruleType].label}${
                        active.rate !== null
                          ? ` · ${formatPercent(active.rate)}`
                          : ""
                      }`
                    : "—",
                },
                {
                  label: "Base",
                  value: <Money amount={active.baseAmount} />,
                },
                { label: "Plan", value: active.planName ?? "—" },
                {
                  label: "Liquidación",
                  value: active.settlementNumber ?? "Todavía en ninguna",
                },
                {
                  label: "Motivo",
                  value: active.reversalReason ?? active.notes ?? null,
                },
              ]
                .filter((item) => item.value !== null)
                .map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2.5"
                  >
                    <dt className="text-xs font-semibold tracking-[0.04em] text-tenue uppercase">
                      {item.label}
                    </dt>
                    <dd className="text-sm text-texto">{item.value}</dd>
                  </div>
                ))}
            </dl>

            {active.ruleType ? (
              <p className="text-xs text-tenue">
                {RULE_TYPE[active.ruleType].hint}
              </p>
            ) : null}
          </div>
        </Modal>
      ) : null}

      {panel === "cancel" && active ? (
        <Modal
          title="Cancelar esta comisión"
          size="sm"
          onClose={() => setPanel(null)}
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => setPanel(null)}
                disabled={isBusy}
              >
                Dejarla
              </Button>
              <Button
                variant="danger"
                onClick={cancel}
                disabled={isBusy || reason.trim().length < 4}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Cancelarla
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            Se descarta esta comisión de{" "}
            <b className="cifra font-semibold text-texto">
              C$ {formatMoney(Math.abs(active.commissionAmount))}
            </b>{" "}
            con el motivo escrito. Queda en la lista, marcada como cancelada: no
            se borra, para que la próxima vez que alguien pregunte por qué no le
            pagaron esa venta haya una respuesta.
          </p>

          <p className="mt-2 rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
            Cancelar no impide que el cálculo la vuelva a producir: si esa venta
            sigue cobrada y con plan, el próximo cálculo la escribe otra vez.
            Para que no vuelva, hay que arreglar el plan.
          </p>

          <div className="mt-3 space-y-1.5">
            <label
              htmlFor="cancel-reason"
              className="block text-xs font-semibold text-texto"
            >
              Por qué se cancela
            </label>
            <textarea
              id="cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Se aplicó dos veces por un plan mal configurado"
              className="w-full py-2.5 rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:text-base pointer-coarse:text-base resize-y"
            />
            <p className="text-xs text-tenue">
              Al menos cuatro caracteres. Lo va a leer quien revise esto en tres
              meses.
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default EntriesTab;
