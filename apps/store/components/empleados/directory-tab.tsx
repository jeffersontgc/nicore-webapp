"use client";

import React from "react";
import Link from "next/link";
import {
  fetchDepartments,
  fetchPositions,
  fetchStaffDirectory,
  staffCheckIn,
  staffCheckOut,
  type StaffDepartment,
  type StaffDirectory,
  type StaffOrder,
  type StaffPosition,
  type StaffRow,
  type StaffStatus,
} from "@nicore/data";
import {
  ChevronDown,
  IdCard,
  LogIn,
  LogOut,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";

import StaffForm from "@/components/empleados/staff-form";
import type { TabProps } from "@/components/empleados/tab-props";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import {
  contractState,
  CONTRACT_TYPE,
  formatClock,
  formatDuration,
  formatTenure,
  STAFF_STATUS,
} from "@/lib/staff-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 25;

const STATUS_GROUPS: Array<{
  id: string;
  label: string;
  statuses: StaffStatus[];
}> = [
  { id: "activos", label: "Trabajando", statuses: ["ACTIVE"] },
  { id: "todos", label: "Todos", statuses: [] },
  { id: "permiso", label: "De permiso", statuses: ["ON_LEAVE"] },
  { id: "suspendidos", label: "Suspendidos", statuses: ["SUSPENDED"] },
  { id: "salieron", label: "Ya no trabajan", statuses: ["TERMINATED"] },
];

/**
 * El directorio.
 *
 * **Abre en quien está trabajando**, no en todos. El expediente completo incluye
 * a quien salió hace dos años, y esa lista no es la que alguien quiere ver al
 * entrar: es la que se consulta cuando hace falta una constancia.
 *
 * **Cada fila dice si la persona está adentro y desde qué hora.** Es el dato que
 * se mira veinte veces al día, así que no está detrás de un clic.
 *
 * **Fichar entrada y salida se hace desde acá.** El reloj de asistencia es lo
 * que más se usa de este módulo y esconderlo en la ficha de cada persona
 * convertiría un gesto en tres.
 */
const DirectoryTab = ({ storeUuid, from, to, reload }: TabProps) => {
  const { context } = useShell();
  const branches = context?.branches ?? [];

  // ─── Filtros ──────────────────────────────────────────────────────────────

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [group, setGroup] = React.useState<string>("activos");
  const [page, setPage] = React.useState<number>(1);

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [positionUuid, setPositionUuid] = React.useState<string>("");
  const [departmentUuid, setDepartmentUuid] = React.useState<string>("");
  const [clockedInOnly, setClockedInOnly] = React.useState<boolean>(false);
  const [onLeaveTodayOnly, setOnLeaveTodayOnly] =
    React.useState<boolean>(false);
  const [withoutContractOnly, setWithoutContractOnly] =
    React.useState<boolean>(false);
  const [contractExpiringOnly, setContractExpiringOnly] =
    React.useState<boolean>(false);
  const [expiringDocumentsOnly, setExpiringDocumentsOnly] =
    React.useState<boolean>(false);
  const [withAccessOnly, setWithAccessOnly] = React.useState<boolean>(false);
  const [withoutCommissionPlanOnly, setWithoutCommissionPlanOnly] =
    React.useState<boolean>(false);
  const [order, setOrder] = React.useState<StaffOrder>("NAME");

  const activeAdvanced =
    (branchUuid ? 1 : 0) +
    (positionUuid ? 1 : 0) +
    (departmentUuid ? 1 : 0) +
    (clockedInOnly ? 1 : 0) +
    (onLeaveTodayOnly ? 1 : 0) +
    (withoutContractOnly ? 1 : 0) +
    (contractExpiringOnly ? 1 : 0) +
    (expiringDocumentsOnly ? 1 : 0) +
    (withAccessOnly ? 1 : 0) +
    (withoutCommissionPlanOnly ? 1 : 0) +
    (order !== "NAME" ? 1 : 0);

  const clearAdvanced = (): void => {
    setBranchUuid("");
    setPositionUuid("");
    setDepartmentUuid("");
    setClockedInOnly(false);
    setOnLeaveTodayOnly(false);
    setWithoutContractOnly(false);
    setContractExpiringOnly(false);
    setExpiringDocumentsOnly(false);
    setWithAccessOnly(false);
    setWithoutCommissionPlanOnly(false);
    setOrder("NAME");
    setPage(1);
  };

  // ─── Datos ────────────────────────────────────────────────────────────────

  const [view, setView] = React.useState<StaffDirectory | null>(null);
  const [positions, setPositions] = React.useState<StaffPosition[]>([]);
  const [departments, setDepartments] = React.useState<StaffDepartment[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<null | "create" | "edit">(null);
  const [active, setActive] = React.useState<StaffRow | null>(null);
  const [busyUuid, setBusyUuid] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const statuses =
    STATUS_GROUPS.find((item) => item.id === group)?.statuses ?? [];

  const filterKey = [
    debouncedSearch,
    group,
    branchUuid,
    positionUuid,
    departmentUuid,
    clockedInOnly,
    onLeaveTodayOnly,
    withoutContractOnly,
    contractExpiringOnly,
    expiringDocumentsOnly,
    withAccessOnly,
    withoutCommissionPlanOnly,
    order,
    from,
    to,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchStaffDirectory({
      storeUuid,
      ...(debouncedSearch && { search: debouncedSearch }),
      ...(statuses.length > 0 && { statuses }),
      ...(branchUuid && { branchUuid }),
      ...(positionUuid && { positionUuid }),
      ...(departmentUuid && { departmentUuid }),
      ...(clockedInOnly && { clockedInOnly: true }),
      ...(onLeaveTodayOnly && { onLeaveTodayOnly: true }),
      ...(withoutContractOnly && { withoutContractOnly: true }),
      ...(contractExpiringOnly && { contractExpiringOnly: true }),
      ...(expiringDocumentsOnly && { expiringDocumentsOnly: true }),
      ...(withAccessOnly && { withAccessOnly: true }),
      ...(withoutCommissionPlanOnly && { withoutCommissionPlanOnly: true }),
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

    void fetchPositions(storeUuid)
      .then((loaded) => {
        if (alive) setPositions(loaded);
      })
      .catch(() => undefined);

    void fetchDepartments(storeUuid)
      .then((loaded) => {
        if (alive) setDepartments(loaded);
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

  /**
   * Fichar.
   *
   * El error se enseña como aviso y no en un diálogo: los dos motivos por los
   * que falla —ya tiene un turno abierto, o no tiene ninguno— se arreglan
   * mirando la misma fila, y un modal taparía justo eso.
   */
  const punch = (row: StaffRow): void => {
    setBusyUuid(row.uuid);
    const action = row.isClockedIn
      ? staffCheckOut({ storeUuid, employeeUuid: row.uuid })
      : staffCheckIn({
          storeUuid,
          employeeUuid: row.uuid,
          ...(branchUuid && { branchUuid }),
        });

    void action
      .then((result) => {
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setLoadError(errorText(error)))
      .finally(() => setBusyUuid(null));
  };

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const columns: Column<StaffRow>[] = [
    {
      key: "persona",
      header: "Quién",
      render: (row) => {
        const initials = row.fullName
          .split(" ")
          .filter(Boolean)
          .map((n) => n[0])
          .slice(0, 2)
          .join("")
          .toUpperCase();

        return (
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-violeta/20 bg-violeta-suave text-xs font-bold text-violeta-texto shadow-2xs">
                {initials || "EE"}
              </div>
              {row.isClockedIn ? (
                <span
                  className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-exito ring-2 ring-superficie"
                  title="Adentro ahora"
                />
              ) : null}
            </div>
            <div className="min-w-0">
              <Link
                href={`/empleados/${row.uuid}`}
                className="truncate font-semibold text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                {row.fullName}
              </Link>
              <div className="flex items-center gap-1.5 truncate text-xs text-tenue">
                <span>{row.positionName ?? "Sin cargo"}</span>
                {row.departmentName ? <span>· {row.departmentName}</span> : null}
                {row.employeeCode ? (
                  <span className="cifra rounded-xs bg-superficie-2 px-1 py-0.5 text-[11px] font-medium text-tenue">
                    {row.employeeCode}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: "ahora",
      header: "Ahora",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          {row.isClockedIn ? (
            <>
              <StatusChip tone="exito" label="adentro" />
              {row.clockedInSince ? (
                <span className="cifra text-xs text-tenue">
                  desde {formatClock(row.clockedInSince)}
                </span>
              ) : null}
            </>
          ) : row.isOnLeaveToday ? (
            <>
              <StatusChip tone="info" label="de permiso" />
              {row.leaveTypeToday ? (
                <span className="truncate text-xs text-tenue">
                  {row.leaveTypeToday}
                </span>
              ) : null}
            </>
          ) : (
            <StatusChip
              tone={STAFF_STATUS[row.status].tone}
              label={STAFF_STATUS[row.status].label}
            />
          )}
        </div>
      ),
    },
    {
      key: "contrato",
      header: "Contrato",
      hideBelow: "md",
      render: (row) => {
        const state = contractState(row.contractDaysLeft);
        return (
          <div className="min-w-0">
            {row.contractType ? (
              <>
                <p className="truncate text-sm font-medium text-texto">
                  {CONTRACT_TYPE[row.contractType].label}
                </p>
                {state ? (
                  <p
                    className={`truncate text-xs ${
                      state.tone === "error"
                        ? "font-semibold text-error"
                        : state.tone === "aviso"
                          ? "font-semibold text-aviso"
                          : "text-tenue"
                    }`}
                  >
                    {state.label}
                  </p>
                ) : (
                  <p className="truncate text-xs text-tenue">sin vencimiento</p>
                )}
              </>
            ) : (
              <p className="text-xs font-semibold text-aviso">
                sin contrato vigente
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "horas",
      header: "En el rango",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra text-sm font-medium text-texto">
            {formatDuration(row.workedMinutes)}
          </p>
          <p className="cifra text-xs text-tenue">
            {row.overtimeMinutes > 0
              ? `+${formatDuration(row.overtimeMinutes)} extra`
              : ""}
            {row.lateCount > 0 ? ` · ${row.lateCount} tarde` : ""}
            {row.absentCount > 0 ? ` · ${row.absentCount} ausente` : ""}
            {row.overtimeMinutes === 0 &&
            row.lateCount === 0 &&
            row.absentCount === 0
              ? "al día"
              : ""}
          </p>
        </div>
      ),
    },
    {
      key: "sueldo",
      header: "Sueldo",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <div className="min-w-0">
          {row.baseSalary === null ? (
            <span className="text-xs text-tenue">sin registrar</span>
          ) : (
            <b className="cifra font-semibold whitespace-nowrap text-texto">
              <Money amount={row.baseSalary} />
            </b>
          )}
          <p className="truncate text-xs text-tenue">
            {row.commissionPlanName ?? "sin comisión"}
          </p>
        </div>
      ),
    },
    {
      key: "antiguedad",
      header: "Lleva",
      hideBelow: "lg",
      render: (row) => (
        <span className="text-sm text-tenue">
          {formatTenure(row.tenureMonths)}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1.5">
          {row.status === "ACTIVE" ? (
            <Button
              size="md"
              variant={row.isClockedIn ? "secondary" : "primary"}
              onClick={() => punch(row)}
              disabled={busyUuid !== null}
              loading={busyUuid === row.uuid}
              loadingText="…"
            >
              {row.isClockedIn ? (
                <>
                  <LogOut size={15} aria-hidden="true" />
                  Salida
                </>
              ) : (
                <>
                  <LogIn size={15} aria-hidden="true" />
                  Entrada
                </>
              )}
            </Button>
          ) : null}
          <Button size="md" variant="ghost" href={`/empleados/${row.uuid}`}>
            Ficha
          </Button>
        </span>
      ),
    },
  ];

  // ─── Pintado ──────────────────────────────────────────────────────────────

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
        title="Personas"
        description="Quién trabaja acá. El expediente de quien salió también se queda."
        aside={
          <Button
            size="md"
            onClick={() => {
              setActive(null);
              setPanel("create");
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Nueva persona
          </Button>
        }
        flush
      >
        {/* La barra de siempre */}
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto]">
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
              placeholder="Buscar por nombre, código, cédula o teléfono…"
              aria-label="Buscar personas"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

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

        {/* En qué situación está */}
        <div
          role="group"
          aria-label="Filtrar por situación"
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

        {/* Los avanzados */}
        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={branchUuid}
                onChange={(e) => {
                  setBranchUuid(e.target.value);
                  setPage(1);
                }}
                aria-label="De qué sucursal"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">De cualquier sucursal</option>
                {branches.map((branch) => (
                  <option key={branch.uuid} value={branch.uuid}>
                    {branch.name}
                  </option>
                ))}
              </select>

              <select
                value={positionUuid}
                onChange={(e) => {
                  setPositionUuid(e.target.value);
                  setPage(1);
                }}
                aria-label="De qué cargo"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">De cualquier cargo</option>
                {positions.map((position) => (
                  <option key={position.uuid} value={position.uuid}>
                    {position.name}
                  </option>
                ))}
              </select>

              <select
                value={departmentUuid}
                onChange={(e) => {
                  setDepartmentUuid(e.target.value);
                  setPage(1);
                }}
                aria-label="De qué área"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">De cualquier área</option>
                {departments.map((department) => (
                  <option key={department.uuid} value={department.uuid}>
                    {department.name}
                  </option>
                ))}
              </select>

              <select
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as StaffOrder);
                  setPage(1);
                }}
                aria-label="Cómo se ordena"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="NAME">Por nombre</option>
                <option value="RECENT">Los que entraron más nuevos</option>
                <option value="TENURE">Los que llevan más tiempo</option>
                <option value="SALARY">Por sueldo, de mayor a menor</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                {
                  on: clockedInOnly,
                  set: setClockedInOnly,
                  label: "Solo los que están adentro",
                  title: "Con turno abierto ahora mismo",
                },
                {
                  on: onLeaveTodayOnly,
                  set: setOnLeaveTodayOnly,
                  label: "Solo los de permiso hoy",
                  title: "Los que hoy no hay que esperar",
                },
                {
                  on: withoutContractOnly,
                  set: setWithoutContractOnly,
                  label: "Sin contrato vigente",
                  title: "Trabajan sin papel firmado",
                },
                {
                  on: contractExpiringOnly,
                  set: setContractExpiringOnly,
                  label: "Contrato por vencer",
                  title: "Vence dentro de treinta días",
                },
                {
                  on: expiringDocumentsOnly,
                  set: setExpiringDocumentsOnly,
                  label: "Papeles por caducar",
                  title: "Cédula, certificado médico u otro papel con fecha",
                },
                {
                  on: withAccessOnly,
                  set: setWithAccessOnly,
                  label: "Con cuenta en el sistema",
                  title: "Pueden entrar a vender",
                },
                {
                  on: withoutCommissionPlanOnly,
                  set: setWithoutCommissionPlanOnly,
                  label: "Sin plan de comisión",
                  title: "Si venden, no comisionan",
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
                <Button size="md" variant="ghost" onClick={clearAdvanced}>
                  Quitar los filtros
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Los totales del filtro */}
        {view && view.data.length > 0 ? (
          <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
            <span className="text-tenue">
              {view.total} {view.total === 1 ? "persona" : "personas"}
            </span>
            <span className="text-tenue">
              Adentro ahora{" "}
              <b className="cifra font-bold text-texto">
                {view.clockedInCount}
              </b>
            </span>
            <span className="text-tenue">
              Nómina{" "}
              <b className="cifra font-bold text-texto">
                <Money amount={view.monthlyPayroll} />
              </b>
            </span>
            {view.withoutContractCount > 0 ? (
              <span className="text-tenue">
                Sin contrato{" "}
                <b className="cifra font-semibold text-aviso">
                  {view.withoutContractCount}
                </b>
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {view && view.data.length === 0 ? (
            <EmptyState
              icon={IdCard}
              title={
                debouncedSearch || activeAdvanced > 0 || group !== "activos"
                  ? "Nadie con esos filtros"
                  : "Todavía no hay nadie registrado"
              }
              description={
                debouncedSearch || activeAdvanced > 0 || group !== "activos"
                  ? "Probá con otros filtros o mirá a todos."
                  : "Registrá a quien trabaja acá para poder fichar asistencia y pagar comisiones."
              }
            />
          ) : view ? (
            <>
              <Table
                columns={columns}
                rows={view.data}
                rowKey={(row) => row.uuid}
                caption="Personas con su cargo, si están adentro, su contrato, sus horas y su sueldo"
                minWidth="72rem"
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

      {panel !== null ? (
        <StaffForm
          storeUuid={storeUuid}
          person={panel === "edit" ? active : null}
          positions={positions}
          branches={branches}
          onClose={() => {
            setPanel(null);
            setActive(null);
          }}
          onSaved={(message) => {
            setPanel(null);
            setActive(null);
            notify(message);
            setReloadToken((token) => token + 1);
            reload();
          }}
        />
      ) : null}
    </div>
  );
};

export default DirectoryTab;
