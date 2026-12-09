"use client";

import React from "react";
import {
  adjustStaffAttendance,
  fetchStaffAttendance,
  fetchStaffDirectory,
  type StaffAttendance,
  type StaffAttendanceStatus,
  type StaffAttendanceView,
  type StaffRow,
} from "@nicore/data";
import { CalendarCheck, ChevronDown, SlidersHorizontal } from "lucide-react";

import type { TabProps } from "@/components/staff/tab-props";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import { useStoreToday } from "@/hooks/use-store-today";
import { dateIn, todayIn } from "@/lib/fechas";
import {
  ATTENDANCE_STATUS,
  formatClock,
  formatDate,
  formatDuration,
} from "@/lib/staff-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 30;

/**
 * `Date` → `YYYY-MM-DDTHH:MM` **en hora local**, que es lo que entiende
 * `datetime-local`.
 *
 * No vale `toISOString().slice(0, 16)`: eso da UTC, y en Nicaragua —seis horas
 * detrás— una entrada de las 8:00 aparecería como las 14:00 en el campo. Al
 * guardar sí se manda ISO, porque `new Date("2026-08-19T08:00")` se interpreta
 * como hora local y la conversión vuelve a cuadrar.
 */
const toLocalInput = (iso: string): string => {
  const date = new Date(iso);
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/**
 * La asistencia del rango.
 *
 * **Un turno abierto de un día anterior es un error, no un dato.** Alguien fichó
 * la entrada y nadie fichó la salida: si se deja así, esas horas quedan en cero
 * para siempre o crecen sin fin según cómo se mire. Van marcados y con el botón
 * de corregir al lado, porque el que lo nota es el que puede arreglarlo.
 *
 * **Las horas van en horas y minutos.** «7.5 h» obliga a traducir mentalmente, y
 * en una columna de veinte filas eso se hace veinte veces.
 *
 * **Corregir a mano deja rastro.** Se guarda quién lo cambió: un registro de
 * asistencia que cualquiera puede reescribir sin huella no sirve para discutir
 * un pago de horas extra, que es exactamente para lo que se usa.
 */
const AttendanceTab = ({ storeUuid, from, to, reload }: TabProps) => {
  const { context } = useShell();
  const { timeZone } = useStoreToday();
  const branches = context?.branches ?? [];

  const [employeeUuid, setEmployeeUuid] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [branchUuid, setBranchUuid] = React.useState<string>("");
  const [status, setStatus] = React.useState<string>("");
  const [openOnly, setOpenOnly] = React.useState<boolean>(false);
  const [overtimeOnly, setOvertimeOnly] = React.useState<boolean>(false);

  const activeAdvanced =
    (branchUuid ? 1 : 0) +
    (status ? 1 : 0) +
    (openOnly ? 1 : 0) +
    (overtimeOnly ? 1 : 0);

  const [view, setView] = React.useState<StaffAttendanceView | null>(null);
  const [people, setPeople] = React.useState<StaffRow[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [active, setActive] = React.useState<StaffAttendance | null>(null);
  const [checkIn, setCheckIn] = React.useState<string>("");
  const [checkOut, setCheckOut] = React.useState<string>("");
  const [newStatus, setNewStatus] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const filterKey = [
    employeeUuid,
    branchUuid,
    status,
    openOnly,
    overtimeOnly,
    from,
    to,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchStaffAttendance({
      storeUuid,
      ...(employeeUuid && { employeeUuid }),
      ...(branchUuid && { branchUuid }),
      ...(status && { statuses: [status as StaffAttendanceStatus] }),
      ...(openOnly && { openOnly: true }),
      ...(overtimeOnly && { overtimeOnly: true }),
      from,
      to,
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
  }, [
    storeUuid,
    filterKey,
    reloadToken,
    employeeUuid,
    branchUuid,
    status,
    openOnly,
    overtimeOnly,
    from,
    to,
    page,
  ]);

  React.useEffect((): (() => void) => {
    let alive = true;
    void fetchStaffDirectory({ storeUuid, take: 200 })
      .then((loaded) => {
        if (alive) setPeople(loaded.data);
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

  const openAdjust = (row: StaffAttendance): void => {
    setActive(row);
    setCheckIn(toLocalInput(row.checkIn));
    setCheckOut(row.checkOut === null ? "" : toLocalInput(row.checkOut));
    setNewStatus(row.status);
    setNotes(row.notes ?? "");
    setPanelError(null);
  };

  const adjust = (): void => {
    if (!active) return;
    setIsBusy(true);
    setPanelError(null);
    void adjustStaffAttendance({
      storeUuid,
      uuid: active.uuid,
      ...(checkIn && { checkIn: new Date(checkIn).toISOString() }),
      ...(checkOut && { checkOut: new Date(checkOut).toISOString() }),
      ...(newStatus && { status: newStatus as StaffAttendanceStatus }),
      ...(notes.trim() && { notes: notes.trim() }),
    })
      .then((result) => {
        setActive(null);
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  /** Un turno abierto que no es de hoy: alguien no fichó la salida. */
  const isStale = (row: StaffAttendance): boolean =>
    row.isOpen &&
    dateIn(row.checkIn, timeZone) !== todayIn(timeZone);

  const columns: Column<StaffAttendance>[] = [
    {
      key: "persona",
      header: "Quién",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{row.employeeName}</p>
          <p className="cifra truncate text-xs text-tenue">
            {formatDate(row.checkIn)}
            {row.branchName ? ` · ${row.branchName}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "horario",
      header: "Entró y salió",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra text-sm text-texto">
            {formatClock(row.checkIn)} –{" "}
            {row.checkOut === null ? (
              <span
                className={
                  isStale(row) ? "font-semibold text-error" : "text-tenue"
                }
              >
                {isStale(row) ? "nadie fichó la salida" : "sigue adentro"}
              </span>
            ) : (
              formatClock(row.checkOut)
            )}
          </p>
          {row.plannedMinutes > 0 ? (
            <p className="cifra text-xs text-tenue">
              tocaba {formatDuration(row.plannedMinutes)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "estado",
      header: "Cómo llegó",
      render: (row) => (
        <StatusChip
          tone={ATTENDANCE_STATUS[row.status].tone}
          label={ATTENDANCE_STATUS[row.status].label}
        />
      ),
    },
    {
      key: "trabajado",
      header: "Trabajó",
      align: "right",
      render: (row) => (
        <div className="min-w-0">
          <b className="cifra font-semibold whitespace-nowrap text-texto">
            {formatDuration(row.workedMinutes)}
          </b>
          {row.overtimeMinutes > 0 ? (
            <p className="cifra text-xs font-semibold text-info">
              +{formatDuration(row.overtimeMinutes)} extra
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "notas",
      header: "Nota",
      hideBelow: "lg",
      render: (row) => (
        <span className="block max-w-48 truncate text-xs text-tenue">
          {row.notes ?? "—"}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end">
          <Button
            size="md"
            variant={isStale(row) ? "primary" : "ghost"}
            onClick={() => openAdjust(row)}
          >
            {isStale(row) ? "Cerrarlo" : "Corregir"}
          </Button>
        </span>
      ),
    },
  ];

  const staleCount = (view?.data ?? []).filter(isStale).length;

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

      {staleCount > 0 ? (
        <p className="rounded-tarjeta border border-error/40 bg-error/10 px-4 py-3 text-sm text-texto">
          <b className="font-semibold">
            {staleCount}{" "}
            {staleCount === 1
              ? "turno quedó abierto de un día anterior"
              : "turnos quedaron abiertos de días anteriores"}
            .
          </b>{" "}
          Nadie fichó la salida, así que esas horas no cuentan. Cerralos con la
          hora real antes de pagar horas extra.
        </p>
      ) : null}

      <Section
        title="Asistencia"
        description="Quién entró, a qué hora y cuánto trabajó en el rango elegido."
        flush
      >
        {/* La barra */}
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

        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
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
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                aria-label="Cómo llegó"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Como sea</option>
                {Object.entries(ATTENDANCE_STATUS).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                {
                  on: openOnly,
                  set: setOpenOnly,
                  label: "Solo los turnos abiertos",
                  title: "Fichó entrada y todavía no salida",
                },
                {
                  on: overtimeOnly,
                  set: setOvertimeOnly,
                  label: "Solo con horas extra",
                  title: "Trabajó por encima de su horario",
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
                    setBranchUuid("");
                    setStatus("");
                    setOpenOnly(false);
                    setOvertimeOnly(false);
                    setPage(1);
                  }}
                >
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
              {view.total} {view.total === 1 ? "jornada" : "jornadas"}
            </span>
            <span className="text-tenue">
              Trabajado{" "}
              <b className="cifra font-bold text-texto">
                {formatDuration(view.workedMinutes)}
              </b>
            </span>
            {view.overtimeMinutes > 0 ? (
              <span className="text-tenue">
                Extra{" "}
                <b className="cifra font-bold text-info">
                  {formatDuration(view.overtimeMinutes)}
                </b>
              </span>
            ) : null}
            {view.lateCount > 0 ? (
              <span className="text-tenue">
                Llegadas tarde{" "}
                <b className="cifra font-semibold text-aviso">
                  {view.lateCount}
                </b>
              </span>
            ) : null}
            {view.openCount > 0 ? (
              <span className="text-tenue">
                Sin cerrar{" "}
                <b className="cifra font-semibold text-error">
                  {view.openCount}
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
              icon={CalendarCheck}
              title={
                activeAdvanced > 0 || employeeUuid
                  ? "Nada con esos filtros"
                  : "Nadie fichó en este rango"
              }
              description={
                activeAdvanced > 0 || employeeUuid
                  ? "Probá con otro rango o quitá los filtros."
                  : "La entrada y la salida se fichan desde la lista de personas."
              }
            />
          ) : view ? (
            <>
              <Table
                columns={columns}
                rows={view.data}
                rowKey={(row) => row.uuid}
                caption="Jornadas con la hora de entrada y salida, lo trabajado y las horas extra"
                minWidth="60rem"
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

      {active ? (
        <Modal
          title={`Corregir la jornada de ${active.employeeName}`}
          subtitle={formatDate(active.checkIn)}
          size="md"
          onClose={() => setActive(null)}
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => setActive(null)}
                disabled={isBusy}
              >
                Cancelar
              </Button>
              <Button
                onClick={adjust}
                disabled={isBusy}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Guardar
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <div className="space-y-3">
            {isStale(active) ? (
              <p className="rounded-campo bg-error/10 px-3 py-2.5 text-sm text-texto">
                Este turno quedó abierto desde{" "}
                <b className="cifra">{formatDate(active.checkIn)}</b>. Poné la
                hora en que realmente salió: mientras esté abierto, las horas de
                ese día no cuentan.
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="adjust-in"
                  className="block text-sm font-semibold text-texto"
                >
                  Entrada
                </label>
                <input
                  id="adjust-in"
                  type="datetime-local"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="cifra h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="adjust-out"
                  className="block text-sm font-semibold text-texto"
                >
                  Salida
                </label>
                <input
                  id="adjust-out"
                  type="datetime-local"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="cifra h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adjust-status"
                className="block text-sm font-semibold text-texto"
              >
                Cómo se marca
              </label>
              <select
                id="adjust-status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                {Object.entries(ATTENDANCE_STATUS).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adjust-notes"
                className="block text-sm font-semibold text-texto"
              >
                Por qué se corrige
              </label>
              <textarea
                id="adjust-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Se le olvidó fichar la salida; cerró la tienda a las 6"
                className="w-full rounded-campo border border-borde bg-superficie px-3 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              />
              <p className="text-xs text-tenue">
                Queda escrito quién lo cambió. Sin eso, un registro de horas no
                sirve para discutir un pago.
              </p>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default AttendanceTab;
