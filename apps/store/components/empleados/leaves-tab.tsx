"use client";

import React from "react";
import {
  cancelStaffLeave,
  fetchLeaveTypes,
  fetchStaffDirectory,
  fetchStaffLeaves,
  requestStaffLeave,
  resolveStaffLeave,
  type StaffLeave,
  type StaffLeavesView,
  type StaffLeaveStatus,
  type StaffLeaveType,
  type StaffRow,
} from "@nicore/data";
import { CalendarOff, ChevronDown, Plus, SlidersHorizontal } from "lucide-react";

import type { TabProps } from "@/components/empleados/tab-props";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import { formatDate, LEAVE_STATUS, today } from "@/lib/staff-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 30;

const STATUS_GROUPS: Array<{
  id: string;
  label: string;
  statuses: StaffLeaveStatus[];
}> = [
  { id: "pendientes", label: "Esperan respuesta", statuses: ["PENDING"] },
  { id: "todos", label: "Todos", statuses: [] },
  { id: "aprobados", label: "Autorizados", statuses: ["APPROVED"] },
  { id: "rechazados", label: "Rechazados", statuses: ["REJECTED"] },
  { id: "cancelados", label: "Cancelados", statuses: ["CANCELLED"] },
];

/**
 * Permisos.
 *
 * **Abre en los que esperan respuesta**, porque cada uno es una persona que no
 * sabe si puede faltar el jueves. Los aprobados ya no son una tarea; los
 * pendientes sí.
 *
 * **Se dice si el permiso es con o sin goce.** Es lo que decide si esos días se
 * pagan, y quien autoriza tiene que saberlo antes de decir sí, no cuando llega
 * la planilla.
 *
 * **Rechazar pide motivo.** Un "no" sin explicación es lo que hace que la
 * siguiente vez la persona no pida permiso y simplemente falte.
 */
const LeavesTab = ({ storeUuid, from, to, reload }: TabProps) => {
  const [group, setGroup] = React.useState<string>("pendientes");
  const [employeeUuid, setEmployeeUuid] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [leaveTypeUuid, setLeaveTypeUuid] = React.useState<string>("");
  const [activeTodayOnly, setActiveTodayOnly] = React.useState<boolean>(false);
  const [unpaidOnly, setUnpaidOnly] = React.useState<boolean>(false);

  const activeAdvanced =
    (leaveTypeUuid ? 1 : 0) + (activeTodayOnly ? 1 : 0) + (unpaidOnly ? 1 : 0);

  const [view, setView] = React.useState<StaffLeavesView | null>(null);
  const [people, setPeople] = React.useState<StaffRow[]>([]);
  const [types, setTypes] = React.useState<StaffLeaveType[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [panel, setPanel] = React.useState<
    null | "request" | "reject" | "cancel"
  >(null);
  const [active, setActive] = React.useState<StaffLeave | null>(null);
  const [reason, setReason] = React.useState<string>("");
  const [newEmployee, setNewEmployee] = React.useState<string>("");
  const [newType, setNewType] = React.useState<string>("");
  const [startDate, setStartDate] = React.useState<string>(today());
  const [endDate, setEndDate] = React.useState<string>(today());
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const statuses =
    STATUS_GROUPS.find((item) => item.id === group)?.statuses ?? [];

  /**
   * Los pendientes **no se recortan al rango**.
   *
   * Un permiso que espera respuesta es casi siempre para la semana que viene, y
   * el rango de arriba termina hoy porque sirve para las horas trabajadas. Con
   * el rango aplicado, el aviso del encabezado decía "2 permisos esperan
   * respuesta", se entraba acá y aparecía uno: el otro era del jueves. Un
   * contador que no cuadra con su propia lista es peor que no tenerlo.
   */
  const ignoresRange = group === "pendientes";

  const filterKey = [
    group,
    employeeUuid,
    leaveTypeUuid,
    activeTodayOnly,
    unpaidOnly,
    ignoresRange ? "sin-rango" : from,
    ignoresRange ? "sin-rango" : to,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchStaffLeaves({
      storeUuid,
      ...(statuses.length > 0 && { statuses }),
      ...(employeeUuid && { employeeUuid }),
      ...(leaveTypeUuid && { leaveTypeUuid }),
      ...(activeTodayOnly && { activeTodayOnly: true }),
      ...(unpaidOnly && { unpaidOnly: true }),
      ...(!ignoresRange && { from, to }),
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

    void fetchStaffDirectory({ storeUuid, statuses: ["ACTIVE"], take: 200 })
      .then((loaded) => {
        if (alive) setPeople(loaded.data);
      })
      .catch(() => undefined);

    void fetchLeaveTypes(storeUuid)
      .then((loaded) => {
        if (alive) setTypes(loaded);
      })
      .catch(() => undefined);

    return (): void => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  const toastTimer = React.useRef<number | null>(null);
  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  const run = (action: () => Promise<{ message: string | null }>): void => {
    setIsBusy(true);
    setPanelError(null);
    void action()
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

  const chosenType = types.find((type) => type.uuid === newType);

  const columns: Column<StaffLeave>[] = [
    {
      key: "persona",
      header: "Quién",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{row.employeeName}</p>
          <p className="truncate text-xs text-tenue">
            {row.leaveTypeName}
            {row.isPaid ? " · con goce" : " · sin goce"}
          </p>
        </div>
      ),
    },
    {
      key: "cuando",
      header: "Cuándo",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra text-sm text-texto">
            {row.startDate === row.endDate
              ? formatDate(row.startDate)
              : `${formatDate(row.startDate)} – ${formatDate(row.endDate)}`}
          </p>
          <p className="cifra text-xs text-tenue">
            {row.dayCount} {row.dayCount === 1 ? "día" : "días"}
            {row.isActiveToday ? " · hoy no viene" : ""}
          </p>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Cómo va",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusChip
            tone={LEAVE_STATUS[row.status].tone}
            label={LEAVE_STATUS[row.status].label}
          />
          {row.approvedByName ? (
            <span className="truncate text-xs text-tenue">
              {row.approvedByName}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "motivo",
      header: "Motivo",
      hideBelow: "lg",
      render: (row) => (
        <span className="block max-w-56 truncate text-xs text-tenue">
          {row.reason ?? "—"}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          {row.allowedActions.includes("APPROVE") ? (
            <Button
              size="md"
              onClick={() =>
                run(() =>
                  resolveStaffLeave({
                    storeUuid,
                    uuid: row.uuid,
                    approve: true,
                  }),
                )
              }
              disabled={isBusy}
            >
              Autorizar
            </Button>
          ) : null}
          {row.allowedActions.includes("REJECT") ? (
            <Button
              size="md"
              variant="secondary"
              onClick={() => {
                setActive(row);
                setReason("");
                setPanelError(null);
                setPanel("reject");
              }}
            >
              Rechazar
            </Button>
          ) : null}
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

  return (
    <div className="space-y-4">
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
        title="Permisos"
        description={
          ignoresRange
            ? "Todo lo que espera respuesta, sea de cuando sea: un permiso pendiente suele ser para la semana que viene."
            : "Quién pidió faltar en el rango elegido, y si esos días se pagan."
        }
        aside={
          <Button
            size="md"
            onClick={() => {
              setNewEmployee("");
              setNewType("");
              setStartDate(today());
              setEndDate(today());
              setReason("");
              setPanelError(null);
              setPanel("request");
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Anotar un permiso
          </Button>
        }
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <select
            value={employeeUuid}
            onChange={(e) => {
              setEmployeeUuid(e.target.value);
              setPage(1);
            }}
            aria-label="De quién"
            className="h-12 w-full min-w-0 rounded-campo border border-borde bg-superficie-2 px-3 text-base text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">De todo el equipo</option>
            {people.map((person) => (
              <option key={person.uuid} value={person.uuid}>
                {person.fullName}
              </option>
            ))}
          </select>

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
              {item.id === "pendientes" && (view?.pendingCount ?? 0) > 0 ? (
                <span className="cifra ml-1.5 rounded-full bg-aviso px-1.5 text-xs font-bold text-white">
                  {view?.pendingCount}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <select
              value={leaveTypeUuid}
              onChange={(e) => {
                setLeaveTypeUuid(e.target.value);
                setPage(1);
              }}
              aria-label="De qué tipo"
              className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta sm:max-w-xs"
            >
              <option value="">De cualquier tipo</option>
              {types.map((type) => (
                <option key={type.uuid} value={type.uuid}>
                  {type.name}
                  {type.isPaid ? " (con goce)" : " (sin goce)"}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">
              {[
                {
                  on: activeTodayOnly,
                  set: setActiveTodayOnly,
                  label: "Solo los de hoy",
                  title: "Quien hoy no hay que esperar",
                },
                {
                  on: unpaidOnly,
                  set: setUnpaidOnly,
                  label: "Solo los sin goce",
                  title: "Los días que no se pagan",
                },
              ].map((toggle) => (
                <button
                  key={toggle.label}
                  type="button"
                  aria-pressed={toggle.on}
                  title={toggle.title}
                  onClick={() => {
                    toggle.set((value) => !value);
                    setPage(1);
                  }}
                  className={`h-10 rounded-campo border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    toggle.on
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie text-texto hover:border-violeta"
                  }`}
                >
                  {toggle.label}
                </button>
              ))}

              {activeAdvanced > 0 ? (
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() => {
                    setLeaveTypeUuid("");
                    setActiveTodayOnly(false);
                    setUnpaidOnly(false);
                    setPage(1);
                  }}
                >
                  Quitar los filtros
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {view && view.data.length > 0 ? (
          <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
            <span className="text-tenue">
              {view.total} {view.total === 1 ? "permiso" : "permisos"}
            </span>
            <span className="text-tenue">
              Días con goce{" "}
              <b className="cifra font-bold text-texto">{view.paidDayCount}</b>
            </span>
            <span className="text-tenue">
              Sin goce{" "}
              <b className="cifra font-bold text-texto">{view.unpaidDayCount}</b>
            </span>
            {view.pendingCount > 0 ? (
              <span className="text-tenue">
                Esperan respuesta{" "}
                <b className="cifra font-semibold text-aviso">
                  {view.pendingCount}
                </b>
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {view && view.data.length === 0 && !isLoading ? (
            <EmptyState
              icon={CalendarOff}
              title={
                group === "pendientes"
                  ? "Nada esperando respuesta"
                  : "No hay permisos en este rango"
              }
              description={
                group === "pendientes"
                  ? "Nadie tiene un permiso esperando respuesta. Mirá «Todos» para el historial."
                  : "Anotá un permiso cuando alguien avise que va a faltar."
              }
            />
          ) : view ? (
            <>
              <Table
                columns={columns}
                rows={view.data}
                rowKey={(row) => row.uuid}
                caption="Permisos con su tipo, si se pagan, las fechas y en qué estado están"
                minWidth="58rem"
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

      {panel === "request" ? (
        <Modal
          title="Anotar un permiso"
          size="md"
          onClose={() => setPanel(null)}
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => setPanel(null)}
                disabled={isBusy}
              >
                Cancelar
              </Button>
              <Button
                onClick={() =>
                  run(() =>
                    requestStaffLeave({
                      storeUuid,
                      employeeUuid: newEmployee,
                      leaveTypeUuid: newType,
                      startDate,
                      endDate,
                      ...(reason.trim() && { reason: reason.trim() }),
                    }),
                  )
                }
                disabled={
                  isBusy ||
                  !newEmployee ||
                  !newType ||
                  !startDate ||
                  !endDate ||
                  endDate < startDate
                }
                loading={isBusy}
                loadingText="Guardando…"
              >
                Anotarlo
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="leave-employee"
                className="block text-sm font-semibold text-texto"
              >
                Quién falta
              </label>
              <select
                id="leave-employee"
                value={newEmployee}
                onChange={(e) => setNewEmployee(e.target.value)}
                className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Elegí a alguien</option>
                {people.map((person) => (
                  <option key={person.uuid} value={person.uuid}>
                    {person.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="leave-type"
                className="block text-sm font-semibold text-texto"
              >
                Qué clase de permiso
              </label>
              <select
                id="leave-type"
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Elegí uno</option>
                {types
                  .filter((type) => type.isActive)
                  .map((type) => (
                    <option key={type.uuid} value={type.uuid}>
                      {type.name}
                    </option>
                  ))}
              </select>
              {chosenType ? (
                <p
                  className={`text-xs ${
                    chosenType.isPaid ? "text-tenue" : "font-semibold text-aviso"
                  }`}
                >
                  {chosenType.isPaid
                    ? "Estos días se pagan."
                    : "Estos días no se pagan."}
                  {chosenType.requiresApproval
                    ? " Queda esperando autorización."
                    : " Queda autorizado directamente."}
                </p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="leave-start"
                  className="block text-sm font-semibold text-texto"
                >
                  Desde
                </label>
                <input
                  id="leave-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (endDate < e.target.value) setEndDate(e.target.value);
                  }}
                  className="cifra h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="leave-end"
                  className="block text-sm font-semibold text-texto"
                >
                  Hasta
                </label>
                <input
                  id="leave-end"
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="cifra h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="leave-reason"
                className="block text-sm font-semibold text-texto"
              >
                Por qué
              </label>
              <textarea
                id="leave-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="Cita médica en el centro de salud"
                className="w-full rounded-campo border border-borde bg-superficie px-3 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              />
            </div>
          </div>
        </Modal>
      ) : null}

      {(panel === "reject" || panel === "cancel") && active ? (
        <Modal
          title={
            panel === "reject"
              ? `Rechazar el permiso de ${active.employeeName}`
              : `Cancelar el permiso de ${active.employeeName}`
          }
          size="sm"
          onClose={() => setPanel(null)}
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => setPanel(null)}
                disabled={isBusy}
              >
                Dejarlo
              </Button>
              <Button
                variant={panel === "reject" ? "danger" : "primary"}
                onClick={() =>
                  run(() =>
                    panel === "reject"
                      ? resolveStaffLeave({
                          storeUuid,
                          uuid: active.uuid,
                          approve: false,
                          reason: reason.trim(),
                        })
                      : cancelStaffLeave({
                          storeUuid,
                          uuid: active.uuid,
                          reason: reason.trim(),
                        }),
                  )
                }
                disabled={isBusy || reason.trim().length < 4}
                loading={isBusy}
                loadingText="Guardando…"
              >
                {panel === "reject" ? "Rechazarlo" : "Cancelarlo"}
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            {panel === "reject"
              ? `${active.employeeName} pidió ${active.dayCount} ${
                  active.dayCount === 1 ? "día" : "días"
                } de ${active.leaveTypeName.toLowerCase()}. El motivo del rechazo lo va a leer esa persona: un «no» sin explicación es lo que hace que la próxima vez no pida permiso y simplemente falte.`
              : `Se da de baja el permiso del ${formatDate(active.startDate)}. Si ya empezó, los días transcurridos se quedan como estaban.`}
          </p>

          <div className="mt-3 space-y-1.5">
            <label
              htmlFor="leave-decision-reason"
              className="block text-sm font-semibold text-texto"
            >
              Por qué
            </label>
            <textarea
              id="leave-decision-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder={
                panel === "reject"
                  ? "Esa semana no hay quién cubra el mostrador"
                  : "Al final no lo necesitó"
              }
              className="w-full rounded-campo border border-borde bg-superficie px-3 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
            <p className="text-xs text-tenue">Al menos cuatro caracteres.</p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default LeavesTab;
