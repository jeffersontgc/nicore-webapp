"use client";

import React from "react";
import Link from "next/link";
import {
  deleteStaffDocument,
  fetchPositions,
  fetchStaffProfile,
  saveStaffCompensation,
  saveStaffContract,
  saveStaffDocument,
  setStaffStatus,
  staffCheckIn,
  staffCheckOut,
  type StaffCompensationType,
  type StaffContractType,
  type StaffDocumentType,
  type StaffPosition,
  type StaffProfile,
  type StaffStatus,
} from "@nicore/data";
import { DateRangeField } from "@nicore/ui";
import {
  ArrowLeft,
  CalendarClock,
  FileText,
  LogIn,
  LogOut,
  Plus,
  Trash2,
} from "lucide-react";

import ScheduleForm from "@/components/staff/schedule-form";
import StaffForm from "@/components/staff/staff-form";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import StatusChip from "@/components/ui/status-chip";
import Textarea from "@/components/ui/textarea";
import TextField from "@/components/ui/text-field";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  ATTENDANCE_STATUS,
  COMPENSATION_TYPE,
  contractState,
  CONTRACT_STATUS,
  CONTRACT_TYPE,
  documentState,
  DOCUMENT_TYPE,
  formatClock,
  formatDate,
  formatDateTime,
  formatDuration,
  formatTenure,
  formatTime,
  LEAVE_STATUS,
  STAFF_STATUS,
  WEEKDAYS,
} from "@/lib/staff-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const toNumber = (text: string): number | undefined => {
  const value = parseFloat(text.replace(",", "."));
  return Number.isFinite(value) ? value : undefined;
};

/**
 * La ficha de una persona.
 *
 * Es una ruta y no un diálogo a propósito: se comparte por enlace —"mirá el
 * expediente de Ana"—, se abre desde una notificación y aguanta el botón de
 * atrás del navegador. Un modal con doce bloques dentro no hace ninguna de las
 * tres cosas.
 *
 * **El orden es el de las preguntas que se hacen sobre alguien**, y no el de las
 * tablas de la base de datos: qué está haciendo ahora, cuánto cobra, qué horario
 * tiene, cómo ha venido, qué papeles le faltan, y al final el historial.
 *
 * **Terminar a alguien le quita el acceso al sistema.** Se dice antes de
 * confirmar, no después: alguien despedido con la cuenta abierta puede entrar al
 * punto de venta y vender, y eso lo descubre el conteo de caja.
 */
const ProfileView = ({ employeeUuid }: { employeeUuid: string }) => {
  const { today, monthStart } = useStoreToday();
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? null;
  const branches = context?.branches ?? [];

  const [from, setFrom] = React.useState<string>(() => monthStart());
  const [to, setTo] = React.useState<string>(() => today());

  const [profile, setProfile] = React.useState<StaffProfile | null>(null);
  const [positions, setPositions] = React.useState<StaffPosition[]>([]);
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [panel, setPanel] = React.useState<
    | null
    | "edit"
    | "status"
    | "contract"
    | "compensation"
    | "schedule"
    | "document"
    | "dropDocument"
  >(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  // Cambio de situación.
  const [newStatus, setNewStatus] = React.useState<StaffStatus>("ACTIVE");
  const [reason, setReason] = React.useState<string>("");
  const [effectiveDate, setEffectiveDate] = React.useState<string>(() =>
    today(),
  );

  // Contrato.
  const [contractType, setContractType] =
    React.useState<StaffContractType>("PERMANENT");
  const [startDate, setStartDate] = React.useState<string>(() => today());
  const [endDate, setEndDate] = React.useState<string>("");
  const [salary, setSalary] = React.useState<string>("");
  const [workingHours, setWorkingHours] = React.useState<string>("48");

  // Pago.
  const [compensationType, setCompensationType] =
    React.useState<StaffCompensationType>("BASE_SALARY");
  const [amount, setAmount] = React.useState<string>("");
  const [effectiveFrom, setEffectiveFrom] = React.useState<string>(() =>
    today(),
  );

  // Papel.
  const [documentType, setDocumentType] =
    React.useState<StaffDocumentType>("IDENTITY");
  const [documentName, setDocumentName] = React.useState<string>("");
  const [fileUrl, setFileUrl] = React.useState<string>("");
  const [expiresAt, setExpiresAt] = React.useState<string>("");
  const [documentUuid, setDocumentUuid] = React.useState<string | null>(null);

  const filterKey = [from, to, reloadToken].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchStaffProfile({ storeUuid, employeeUuid, from, to })
      .then((loaded) => {
        if (!alive) return;
        setProfile(loaded);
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
  }, [storeUuid, employeeUuid, filterKey, from, to]);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;
    void fetchPositions(storeUuid)
      .then((loaded) => {
        if (alive) setPositions(loaded);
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
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  };

  const run = (action: () => Promise<{ message: string | null }>): void => {
    setIsBusy(true);
    setPanelError(null);
    void action()
      .then((result) => {
        setPanel(null);
        notify(result.message);
        setReloadToken((token) => token + 1);
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-28 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando la ficha…</span>
      </div>
    );
  }

  if (!storeUuid) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" href="/staff">
          <ArrowLeft size={16} aria-hidden="true" />
          Volver a personas
        </Button>
        <ErrorNote
          message={loadError ?? "No se encontró esa persona en esta tienda."}
        />
      </div>
    );
  }

  const person = profile.summary;
  const currentContract = profile.contracts.find((item) => item.isCurrent);
  const contractHint = contractState(currentContract?.daysLeft ?? null);
  const currentPay = profile.compensation.filter((item) => item.isCurrent);

  return (
    <div className="space-y-6">
      {/* ─── Encabezado ────────────────────────────────────────────────────── */}

      <div className="space-y-3">
        <Button variant="ghost" href="/staff">
          <ArrowLeft size={16} aria-hidden="true" />
          Volver a personas
        </Button>

        <header className="flex flex-wrap items-start justify-between gap-4 rounded-tarjeta border border-borde bg-superficie p-4 sm:p-5 shadow-2xs">
          <div className="flex items-start gap-4 min-w-0">
            <div className="relative shrink-0">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-violeta/30 bg-violeta-suave text-lg font-bold text-violeta-texto shadow-xs">
                {person.fullName
                  .split(" ")
                  .filter(Boolean)
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase() || "EE"}
              </div>
              {person.isClockedIn ? (
                <span
                  className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-exito ring-2 ring-superficie"
                  title="Adentro ahora"
                />
              ) : null}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
                  {person.fullName}
                </h1>
                <StatusChip
                  tone={STAFF_STATUS[person.status].tone}
                  label={STAFF_STATUS[person.status].label}
                />
                {person.isClockedIn ? (
                  <StatusChip tone="exito" label="está adentro" />
                ) : null}
                {person.isOnLeaveToday ? (
                  <StatusChip tone="info" label="de permiso hoy" />
                ) : null}
              </div>
              <p className="text-sm font-medium text-tenue">
                {person.positionName ?? "Sin cargo"}
                {person.departmentName ? ` · ${person.departmentName}` : ""}
                {person.employeeCode ? (
                  <span className="ml-1.5 cifra rounded-xs bg-superficie-2 px-1.5 py-0.5 text-xs font-semibold text-texto border border-borde">
                    {person.employeeCode}
                  </span>
                ) : null}
                {person.branchNames ? ` · ${person.branchNames}` : ""}
              </p>
              <p className="text-xs text-tenue">
                {STAFF_STATUS[person.status].hint}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {person.status === "ACTIVE" ? (
              <Button
                variant={person.isClockedIn ? "secondary" : "primary"}
                onClick={() => {
                  setIsBusy(true);
                  void (
                    person.isClockedIn
                      ? staffCheckOut({ storeUuid, employeeUuid })
                      : staffCheckIn({
                          storeUuid,
                          employeeUuid,
                          ...(branches.length === 1 && {
                            branchUuid: branches[0].uuid,
                          }),
                        })
                  )
                    .then((result) => {
                      notify(result.message);
                      setReloadToken((token) => token + 1);
                    })
                    .catch((error: unknown) => setLoadError(errorText(error)))
                    .finally(() => setIsBusy(false));
                }}
                disabled={isBusy}
              >
                {person.isClockedIn ? (
                  <>
                    <LogOut size={16} aria-hidden="true" />
                    Fichar salida
                  </>
                ) : (
                  <>
                    <LogIn size={16} aria-hidden="true" />
                    Fichar entrada
                  </>
                )}
              </Button>
            ) : null}

            <Button variant="secondary" onClick={() => setPanel("edit")}>
              Editar datos
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setNewStatus(person.status);
                setReason("");
                setEffectiveDate(today());
                setPanelError(null);
                setPanel("status");
              }}
            >
              Cambiar situación
            </Button>
          </div>
        </header>
      </div>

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

      {/* ─── Lo que falta ──────────────────────────────────────────────────── */}

      {currentContract === undefined && person.status === "ACTIVE" ? (
        <p className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-aviso/40 bg-aviso-suave px-4 py-3 text-sm text-texto">
          <span>
            <b className="font-semibold">Trabaja sin contrato vigente.</b> No
            hay papel que diga en qué condiciones ni por cuánto.
          </span>
          <Button
            size="md"
            onClick={() => {
              setContractType("PERMANENT");
              setStartDate(person.hireDate ?? today());
              setEndDate("");
              setSalary("");
              setWorkingHours("48");
              setPanelError(null);
              setPanel("contract");
            }}
          >
            Registrar el contrato
          </Button>
        </p>
      ) : null}

      {contractHint &&
      (contractHint.tone === "error" || contractHint.tone === "aviso") ? (
        <p className="rounded-tarjeta border border-aviso/40 bg-aviso-suave px-4 py-3 text-sm text-texto">
          <b className="font-semibold">El contrato {contractHint.label}.</b>{" "}
          Renovalo antes de la fecha o se termina solo.
        </p>
      ) : null}

      {/* ─── Las cifras del rango ──────────────────────────────────────────── */}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-tenue">Lo del rango elegido:</p>
        <div className="flex flex-wrap items-end gap-2">
          <DateRangeField
            label="Cuándo"
            clearable={false}
            from={from}
            to={to}
            onChange={(range) => {
              setFrom(range.from);
              setTo(range.to);
            }}
          />
        </div>
      </div>

      <div
        className={isLoading ? "opacity-60 transition-opacity" : ""}
        aria-busy={isLoading}
      >
        <StatGrid columns={4}>
          <StatCard
            bare
            label="Horas trabajadas"
            value={formatDuration(person.workedMinutes)}
            hint={
              person.overtimeMinutes > 0
                ? `${formatDuration(person.overtimeMinutes)} de extra`
                : "sin horas extra"
            }
            icon={CalendarClock}
          />
          <StatCard
            bare
            label="Cómo llegó"
            value={
              person.lateCount === 0 && person.absentCount === 0
                ? "Sin novedades"
                : `${person.lateCount} tarde`
            }
            tone={
              person.absentCount > 0
                ? "danger"
                : person.lateCount > 0
                  ? "warning"
                  : "success"
            }
            hint={
              person.absentCount > 0
                ? `${person.absentCount} días sin venir`
                : "vino todos los días"
            }
          />
          <StatCard
            bare
            label="Vendió"
            value={<Money amount={profile.salesTotal} compact />}
            hint={`${profile.salesCount} ventas en el rango`}
          />
          <StatCard
            bare
            label="Comisión sin pagar"
            value={<Money amount={profile.commissionOwed} compact />}
            tone={profile.commissionOwed > 0 ? "warning" : "neutral"}
            hint={person.commissionPlanName ?? "sin plan de comisión"}
          />
        </StatGrid>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ─── Datos personales ──────────────────────────────────────────── */}

        <Section
          title="Datos"
          description="Lo que hace falta para una constancia o para avisar a alguien."
        >
          <dl className="divide-y divide-borde">
            {[
              { label: "Cédula", value: profile.identityDocument },
              { label: "Teléfono", value: person.phone },
              { label: "Correo", value: person.email },
              {
                label: "Nacimiento",
                value: profile.birthDate ? formatDate(profile.birthDate) : null,
              },
              {
                label: "Entró",
                value: person.hireDate
                  ? `${formatDate(person.hireDate)} · lleva ${formatTenure(person.tenureMonths)}`
                  : null,
              },
              {
                label: "Salió",
                value: person.terminationDate
                  ? formatDate(person.terminationDate)
                  : null,
              },
              { label: "Dirección", value: profile.address },
              {
                label: "Avisar a",
                value: profile.emergencyContactName
                  ? `${profile.emergencyContactName}${
                      profile.emergencyContactPhone
                        ? ` · ${profile.emergencyContactPhone}`
                        : ""
                    }`
                  : null,
              },
              {
                label: "Entra al sistema",
                value: person.hasAccess
                  ? "Sí, tiene cuenta"
                  : "No, solo está en el expediente",
              },
            ]
              .filter((item) => item.value !== null)
              .map((item) => (
                <div
                  key={item.label}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-2"
                >
                  <dt className="text-xs font-semibold tracking-[0.04em] text-tenue uppercase">
                    {item.label}
                  </dt>
                  <dd className="text-sm text-texto">{item.value}</dd>
                </div>
              ))}
          </dl>
        </Section>

        {/* ─── Contratos ─────────────────────────────────────────────────── */}

        <Section
          title="Contratos"
          description="El vigente arriba. Los anteriores se quedan."
          aside={
            <Button
              size="md"
              onClick={() => {
                setContractType(currentContract?.contractType ?? "PERMANENT");
                setStartDate(today());
                setEndDate("");
                setSalary(
                  currentContract?.salary === null ||
                    currentContract?.salary === undefined
                    ? ""
                    : String(currentContract.salary),
                );
                setWorkingHours(String(currentContract?.workingHours ?? 48));
                setPanelError(null);
                setPanel("contract");
              }}
            >
              <Plus size={15} aria-hidden="true" />
              Nuevo
            </Button>
          }
          flush
        >
          {profile.contracts.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Sin contratos registrados"
              description="El contrato es lo que dice en qué condiciones trabaja y por cuánto."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {profile.contracts.map((contract) => {
                const state = contractState(contract.daysLeft);
                return (
                  <li key={contract.uuid} className="px-4 py-3">
                    <p className="flex flex-wrap items-center gap-2">
                      <b className="text-sm font-semibold text-texto">
                        {CONTRACT_TYPE[contract.contractType].label}
                      </b>
                      <StatusChip
                        tone={CONTRACT_STATUS[contract.status].tone}
                        label={CONTRACT_STATUS[contract.status].label}
                      />
                      {contract.isCurrent ? (
                        <StatusChip tone="info" label="el que aplica" />
                      ) : null}
                    </p>
                    <p className="cifra text-xs text-tenue">
                      {formatDate(contract.startDate)} –{" "}
                      {contract.endDate
                        ? formatDate(contract.endDate)
                        : "sin fecha de fin"}
                      {state && contract.isCurrent ? ` · ${state.label}` : ""}
                      {contract.workingHours
                        ? ` · ${contract.workingHours} h semanales`
                        : ""}
                    </p>
                    {contract.salary !== null ? (
                      <p className="cifra text-sm font-semibold text-texto">
                        <Money amount={contract.salary} />
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        {/* ─── Lo que cobra ──────────────────────────────────────────────── */}

        <Section
          title="Lo que cobra"
          description="Sueldo, viáticos y bonos fijos. La comisión va aparte."
          aside={
            <Button
              size="md"
              onClick={() => {
                setCompensationType("BASE_SALARY");
                setAmount("");
                setEffectiveFrom(today());
                setPanelError(null);
                setPanel("compensation");
              }}
            >
              <Plus size={15} aria-hidden="true" />
              Nuevo
            </Button>
          }
          flush
        >
          {profile.compensation.length === 0 ? (
            <EmptyState
              title="Sin sueldo registrado"
              description="Sin esto, esta persona no entra en la nómina del mes."
            />
          ) : (
            <>
              {currentPay.length > 0 ? (
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borde bg-superficie-2 px-4 py-3">
                  <span className="text-sm font-semibold text-texto">
                    Hoy cobra al mes
                  </span>
                  <b className="cifra text-base font-bold text-texto">
                    <Money
                      amount={currentPay.reduce(
                        (sum, item) => sum + item.amount,
                        0,
                      )}
                    />
                  </b>
                </div>
              ) : null}

              <ul className="divide-y divide-borde">
                {profile.compensation.map((item) => (
                  <li
                    key={item.uuid}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <b className="font-semibold text-texto">
                          {COMPENSATION_TYPE[item.compensationType].label}
                        </b>
                        {item.isCurrent ? (
                          <StatusChip tone="exito" label="vigente" />
                        ) : null}
                      </p>
                      <p className="cifra text-xs text-tenue">
                        desde {formatDate(item.effectiveFrom)}
                        {item.effectiveTo
                          ? ` hasta ${formatDate(item.effectiveTo)}`
                          : ""}
                      </p>
                    </div>
                    <b className="cifra shrink-0 text-sm font-semibold text-texto">
                      <Money amount={item.amount} />
                    </b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Section>

        {/* ─── Horario ───────────────────────────────────────────────────── */}

        <Section
          title="Horario"
          description={
            profile.weeklyPlannedMinutes > 0
              ? `${formatDuration(profile.weeklyPlannedMinutes)} a la semana. De acá sale si llegó tarde y qué es hora extra.`
              : "Sin horario no se puede saber si alguien llegó tarde ni qué es hora extra."
          }
          aside={
            <Button size="md" onClick={() => setPanel("schedule")}>
              {profile.schedule.length === 0 ? "Ponerlo" : "Cambiarlo"}
            </Button>
          }
          flush
        >
          {profile.schedule.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Sin horario"
              description="Mientras no haya horario, todas las jornadas se marcan a tiempo y no hay horas extra."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {WEEKDAYS.map((day) => {
                const entry = profile.schedule.find(
                  (item) => item.dayOfWeek === day.value,
                );
                const isOff = entry === undefined || entry.isDayOff;
                return (
                  <li
                    key={day.value}
                    className="flex items-center justify-between gap-2 px-4 py-2"
                  >
                    <span
                      className={`text-sm ${
                        isOff ? "text-tenue" : "font-medium text-texto"
                      }`}
                    >
                      {day.label}
                    </span>
                    <span className="cifra text-sm text-tenue">
                      {isOff ? (
                        "descansa"
                      ) : (
                        <>
                          {formatTime(entry.startTime)} –{" "}
                          {formatTime(entry.endTime)}
                          {entry.breakStartTime ? (
                            <span className="text-tenue">
                              {" "}
                              · almuerzo {formatTime(entry.breakStartTime)}
                            </span>
                          ) : null}
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>

      {/* ─── Asistencia reciente ───────────────────────────────────────────── */}

      <Section
        title="Últimas jornadas"
        description="Del rango elegido. El detalle completo está en la pestaña de asistencia."
        flush
      >
        {profile.recentAttendance.length === 0 ? (
          <EmptyState
            title="No fichó en este rango"
            description="La entrada y la salida se fichan desde acá arriba o desde la lista de personas."
          />
        ) : (
          <ul className="divide-y divide-borde">
            {profile.recentAttendance.map((day) => (
              <li
                key={day.uuid}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="cifra text-sm text-texto">
                    {formatDate(day.checkIn)}
                  </p>
                  <p className="cifra text-xs text-tenue">
                    {formatClock(day.checkIn)} –{" "}
                    {day.checkOut === null
                      ? "sin cerrar"
                      : formatClock(day.checkOut)}
                    {day.branchName ? ` · ${day.branchName}` : ""}
                  </p>
                </div>
                <StatusChip
                  tone={ATTENDANCE_STATUS[day.status].tone}
                  label={ATTENDANCE_STATUS[day.status].label}
                />
                <b className="cifra shrink-0 text-sm font-semibold text-texto">
                  {formatDuration(day.workedMinutes)}
                  {day.overtimeMinutes > 0 ? (
                    <span className="font-normal text-info-texto">
                      {" "}
                      +{formatDuration(day.overtimeMinutes)}
                    </span>
                  ) : null}
                </b>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ─── Permisos ──────────────────────────────────────────────────── */}

        <Section
          title="Permisos"
          description="Los últimos, con su estado."
          flush
        >
          {profile.recentLeaves.length === 0 ? (
            <EmptyState
              title="No ha pedido permisos"
              description="Se anotan desde la pestaña de permisos."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {profile.recentLeaves.map((leave) => (
                <li
                  key={leave.uuid}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <TruncatedText className="text-sm text-texto">
                      {leave.leaveTypeName}
                      <span className="text-tenue">
                        {leave.isPaid ? " · con goce" : " · sin goce"}
                      </span>
                    </TruncatedText>
                    <p className="cifra text-xs text-tenue">
                      {leave.startDate === leave.endDate
                        ? formatDate(leave.startDate)
                        : `${formatDate(leave.startDate)} – ${formatDate(leave.endDate)}`}{" "}
                      · {leave.dayCount} {leave.dayCount === 1 ? "día" : "días"}
                    </p>
                  </div>
                  <StatusChip
                    tone={LEAVE_STATUS[leave.status].tone}
                    label={LEAVE_STATUS[leave.status].label}
                  />
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* ─── Papeles ───────────────────────────────────────────────────── */}

        <Section
          title="Papeles"
          description="Cédula, contrato firmado, certificados. Los que caducan avisan."
          aside={
            <Button
              size="md"
              onClick={() => {
                setDocumentType("IDENTITY");
                setDocumentName("");
                setFileUrl("");
                setExpiresAt("");
                setPanelError(null);
                setPanel("document");
              }}
            >
              <Plus size={15} aria-hidden="true" />
              Nuevo
            </Button>
          }
          flush
        >
          {profile.documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Sin papeles guardados"
              description="Guardar la cédula y el contrato firmado evita buscarlos en una carpeta cuando hacen falta."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {profile.documents.map((document) => {
                const state = documentState(document.daysToExpiry);
                return (
                  <li
                    key={document.uuid}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <Link
                          href={document.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block max-w-full text-sm font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                        ><TruncatedText isFocusable={false}>
                          {document.name}
                        </TruncatedText></Link>
                        {state ? (
                          <StatusChip tone={state.tone} label={state.label} />
                        ) : null}
                      </p>
                      <TruncatedText className="text-xs text-tenue">
                        {DOCUMENT_TYPE[document.documentType]} · guardado{" "}
                        {formatDate(document.createdAt)}
                      </TruncatedText>
                    </div>
                    <Button
                      size="md"
                      variant="ghost"
                      onClick={() => {
                        setDocumentUuid(document.uuid);
                        setDocumentName(document.name);
                        setPanelError(null);
                        setPanel("dropDocument");
                      }}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      <span className="sr-only">Borrar {document.name}</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>

      {/* ─── El historial ──────────────────────────────────────────────────── */}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="px-4 py-3.5">
          <h3 className="text-[15px] font-semibold tracking-tight text-texto">
            Cargos que ha tenido
          </h3>
          {profile.positionHistory.length === 0 ? (
            <p className="mt-2 text-sm text-tenue">Sin historial de cargos.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {profile.positionHistory.map((item, index) => (
                <li
                  key={`${item.positionName}-${item.startDate}-${index}`}
                  className="text-sm"
                >
                  <b className="font-medium text-texto">{item.positionName}</b>
                  <span className="cifra text-xs text-tenue">
                    {" "}
                    · {formatDate(item.startDate)} –{" "}
                    {item.endDate ? formatDate(item.endDate) : "hoy"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="px-4 py-3.5">
          <h3 className="text-[15px] font-semibold tracking-tight text-texto">
            Cambios de situación
          </h3>
          {profile.statusHistory.length === 0 ? (
            <p className="mt-2 text-sm text-tenue">
              Sin cambios desde que se registró.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {profile.statusHistory.map((item, index) => (
                <li
                  key={`${item.changedAt}-${index}`}
                  className="text-sm text-texto"
                >
                  {item.oldStatus
                    ? `${STAFF_STATUS[item.oldStatus].label} → `
                    : ""}
                  <b className="font-medium">
                    {STAFF_STATUS[item.newStatus].label}
                  </b>
                  <span className="cifra text-xs text-tenue">
                    {" "}
                    · {formatDateTime(item.changedAt)}
                    {item.changedByName ? ` · ${item.changedByName}` : ""}
                  </span>
                  {item.reason ? (
                    <p className="text-xs text-tenue">{item.reason}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ─── Diálogos ─────────────────────────────────────────────────────── */}

      {panel === "edit" ? (
        <StaffForm
          storeUuid={storeUuid}
          person={person}
          profile={profile}
          positions={positions}
          branches={branches}
          onClose={() => setPanel(null)}
          onSaved={(message) => {
            setPanel(null);
            notify(message);
            setReloadToken((token) => token + 1);
          }}
        />
      ) : null}

      {panel === "schedule" ? (
        <ScheduleForm
          storeUuid={storeUuid}
          employeeUuid={employeeUuid}
          employeeName={person.fullName}
          schedule={profile.schedule}
          onClose={() => setPanel(null)}
          onSaved={(message) => {
            setPanel(null);
            notify(message);
            setReloadToken((token) => token + 1);
          }}
        />
      ) : null}

      {panel === "status" ? (
        <Modal
          title={`Cambiar la situación de ${person.fullName}`}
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
                variant={newStatus === "TERMINATED" ? "danger" : "primary"}
                onClick={() =>
                  run(() =>
                    setStaffStatus({
                      storeUuid,
                      employeeUuid,
                      status: newStatus,
                      reason: reason.trim(),
                      ...(effectiveDate && { effectiveDate }),
                    }),
                  )
                }
                disabled={
                  isBusy ||
                  reason.trim().length < 4 ||
                  newStatus === person.status
                }
                loading={isBusy}
                loadingText="Guardando…"
              >
                {newStatus === "TERMINATED" ? "Terminar" : "Guardar"}
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="status-next"
                className="block text-sm font-semibold text-texto"
              >
                Nueva situación
              </label>
              <select
                id="status-next"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as StaffStatus)}
                className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
              >
                {Object.entries(STAFF_STATUS).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-tenue">
                {STAFF_STATUS[newStatus].hint}
              </p>
            </div>

            {newStatus === "TERMINATED" ? (
              <p className="rounded-campo bg-error-suave px-3 py-2.5 text-sm text-texto">
                <b className="font-semibold">
                  Se le quita el acceso al sistema.
                </b>{" "}
                También se cierran su contrato, su plan de comisión y sus
                sucursales. El expediente se queda entero: alguien despedido con
                la cuenta abierta puede entrar al punto de venta y vender, y eso
                se descubre en el conteo de caja.
              </p>
            ) : null}

            <div className="space-y-1.5">
              <label
                htmlFor="status-date"
                className="block text-sm font-semibold text-texto"
              >
                Desde cuándo
              </label>
              <input
                id="status-date"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="cifra h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
              />
            </div>

            <Textarea
              id="status-reason"
              label="Por qué"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Renunció para irse a estudiar"
              helper="Queda en el historial con quién lo cambió y cuándo."
            />
          </div>
        </Modal>
      ) : null}

      {panel === "contract" ? (
        <Modal
          title="Registrar un contrato"
          subtitle={person.fullName}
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
                    saveStaffContract({
                      storeUuid,
                      employeeUuid,
                      contractType,
                      startDate,
                      ...(endDate && { endDate }),
                      ...(toNumber(salary) !== undefined && {
                        salary: toNumber(salary),
                      }),
                      ...(toNumber(workingHours) !== undefined && {
                        workingHours: toNumber(workingHours),
                      }),
                    }),
                  )
                }
                disabled={
                  isBusy ||
                  !startDate ||
                  (CONTRACT_TYPE[contractType].hasEnd && !endDate)
                }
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
            <div className="space-y-1.5">
              <label
                htmlFor="contract-type"
                className="block text-sm font-semibold text-texto"
              >
                Qué clase de contrato
              </label>
              <select
                id="contract-type"
                value={contractType}
                onChange={(e) =>
                  setContractType(e.target.value as StaffContractType)
                }
                className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
              >
                {Object.entries(CONTRACT_TYPE).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-tenue">
                {CONTRACT_TYPE[contractType].hint}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="contract-start"
                  className="block text-sm font-semibold text-texto"
                >
                  Empieza
                </label>
                <input
                  id="contract-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="cifra h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="contract-end"
                  className="block text-sm font-semibold text-texto"
                >
                  Termina
                </label>
                <input
                  id="contract-end"
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="cifra h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
                />
                {CONTRACT_TYPE[contractType].hasEnd ? (
                  <p className="text-xs text-tenue">
                    Este tipo de contrato la necesita.
                  </p>
                ) : (
                  <p className="text-xs text-tenue">
                    Dejala vacía si no vence.
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Sueldo del contrato"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                inputMode="decimal"
                placeholder="9000"
                helper="Es lo que dice el papel. Lo que cobra hoy se registra aparte."
                className="cifra text-right"
              />
              <TextField
                label="Horas a la semana"
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                inputMode="numeric"
                placeholder="48"
                className="cifra text-right"
              />
            </div>

            <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
              Guardar un contrato nuevo cierra el anterior. Los dos se quedan en
              la ficha: el historial es lo que sirve para calcular prestaciones.
            </p>
          </div>
        </Modal>
      ) : null}

      {panel === "compensation" ? (
        <Modal
          title="Registrar lo que cobra"
          subtitle={person.fullName}
          size="sm"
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
                    saveStaffCompensation({
                      storeUuid,
                      employeeUuid,
                      compensationType,
                      amount: toNumber(amount) ?? 0,
                      effectiveFrom,
                    }),
                  )
                }
                disabled={
                  isBusy ||
                  toNumber(amount) === undefined ||
                  (toNumber(amount) ?? 0) <= 0 ||
                  !effectiveFrom
                }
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
            <div className="space-y-1.5">
              <label
                htmlFor="pay-type"
                className="block text-sm font-semibold text-texto"
              >
                Qué concepto
              </label>
              <select
                id="pay-type"
                value={compensationType}
                onChange={(e) =>
                  setCompensationType(e.target.value as StaffCompensationType)
                }
                className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
              >
                {Object.entries(COMPENSATION_TYPE).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-tenue">
                {COMPENSATION_TYPE[compensationType].hint}
              </p>
            </div>

            <TextField
              label="Cuánto"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="9000"
              className="cifra text-right"
            />

            <div className="space-y-1.5">
              <label
                htmlFor="pay-from"
                className="block text-sm font-semibold text-texto"
              >
                Desde cuándo
              </label>
              <input
                id="pay-from"
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="cifra h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
              />
              <p className="text-xs text-tenue">
                El monto anterior del mismo concepto se cierra el día antes: así
                queda el historial de aumentos.
              </p>
            </div>
          </div>
        </Modal>
      ) : null}

      {panel === "document" ? (
        <Modal
          title="Guardar un papel"
          subtitle={person.fullName}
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
                    saveStaffDocument({
                      storeUuid,
                      employeeUuid,
                      documentType,
                      name: documentName.trim(),
                      fileUrl: fileUrl.trim(),
                      ...(expiresAt && { expiresAt }),
                    }),
                  )
                }
                disabled={
                  isBusy ||
                  documentName.trim().length < 2 ||
                  fileUrl.trim().length < 4
                }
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
            <div className="space-y-1.5">
              <label
                htmlFor="doc-type"
                className="block text-sm font-semibold text-texto"
              >
                Qué papel es
              </label>
              <select
                id="doc-type"
                value={documentType}
                onChange={(e) =>
                  setDocumentType(e.target.value as StaffDocumentType)
                }
                className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
              >
                {Object.entries(DOCUMENT_TYPE).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <TextField
              label="Cómo se llama"
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              placeholder="Cédula de identidad"
            />

            <TextField
              label="Dónde está"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              type="url"
              inputMode="url"
              placeholder="https://…"
              helper="El enlace al archivo. Todavía no se sube desde acá."
            />

            <div className="space-y-1.5">
              <label
                htmlFor="doc-expires"
                className="block text-sm font-semibold text-texto"
              >
                Cuándo caduca
              </label>
              <input
                id="doc-expires"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="cifra h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-base sm:text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
              />
              <p className="text-xs text-tenue">
                Opcional. Si la ponés, la ficha avisa treinta días antes.
              </p>
            </div>
          </div>
        </Modal>
      ) : null}

      {panel === "dropDocument" && documentUuid ? (
        <Modal
          title="Borrar este papel"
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
                variant="danger"
                onClick={() =>
                  run(() =>
                    deleteStaffDocument({ storeUuid, uuid: documentUuid }),
                  )
                }
                disabled={isBusy}
                loading={isBusy}
                loadingText="Borrando…"
              >
                Borrarlo
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            Se quita <b className="font-semibold text-texto">{documentName}</b>{" "}
            de la ficha. El archivo en sí no se toca: acá solo se guarda el
            enlace.
          </p>
        </Modal>
      ) : null}
    </div>
  );
};

export default ProfileView;
