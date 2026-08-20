"use client";

import React from "react";
import {
  fetchDepartments,
  fetchLeaveTypes,
  fetchPositions,
  saveDepartment,
  saveLeaveType,
  savePosition,
  type StaffDepartment,
  type StaffLeaveType,
  type StaffPosition,
} from "@nicore/data";
import { Building2, CalendarOff, Plus, Users } from "lucide-react";

import type { TabProps } from "@/components/empleados/tab-props";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import TextField from "@/components/ui/text-field";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type Kind = "department" | "position" | "leaveType";

/**
 * Los catálogos: áreas, cargos y clases de permiso.
 *
 * **Ninguno se borra.** Un cargo con gente asignada, un área con cargos dentro y
 * un tipo de permiso ya usado están referenciados desde el historial: borrarlos
 * dejaría fichas apuntando a nada. Se desactivan, y dejan de ofrecerse.
 *
 * **El cargo enseña el sueldo promedio.** Es lo único que convierte esta pantalla
 * de configuración en algo que se consulta: al contratar, la pregunta es "¿cuánto
 * se paga acá por este puesto?", y la respuesta está en la propia tienda.
 *
 * **Un tipo de permiso dice si se paga.** Es el dato del que depende la planilla,
 * así que va en la lista y no dentro del formulario.
 */
const OrgTab = ({ storeUuid, reload }: TabProps) => {
  const [departments, setDepartments] = React.useState<StaffDepartment[]>([]);
  const [positions, setPositions] = React.useState<StaffPosition[]>([]);
  const [leaveTypes, setLeaveTypes] = React.useState<StaffLeaveType[]>([]);
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [kind, setKind] = React.useState<Kind | null>(null);
  const [uuid, setUuid] = React.useState<string | null>(null);
  const [name, setName] = React.useState<string>("");
  const [description, setDescription] = React.useState<string>("");
  const [departmentUuid, setDepartmentUuid] = React.useState<string>("");
  const [isPaid, setIsPaid] = React.useState<boolean>(true);
  const [requiresApproval, setRequiresApproval] = React.useState<boolean>(true);
  const [isActive, setIsActive] = React.useState<boolean>(true);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    let alive = true;

    void Promise.all([
      fetchDepartments(storeUuid),
      fetchPositions(storeUuid),
      fetchLeaveTypes(storeUuid),
    ])
      .then(([loadedDepartments, loadedPositions, loadedTypes]) => {
        if (!alive) return;
        setDepartments(loadedDepartments);
        setPositions(loadedPositions);
        setLeaveTypes(loadedTypes);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (alive) setIsResolved(true);
      });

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

  const open = (
    next: Kind,
    values?: {
      uuid: string;
      name: string;
      description: string | null;
      departmentUuid?: string | null;
      isPaid?: boolean;
      requiresApproval?: boolean;
      isActive: boolean;
    },
  ): void => {
    setKind(next);
    setUuid(values?.uuid ?? null);
    setName(values?.name ?? "");
    setDescription(values?.description ?? "");
    setDepartmentUuid(values?.departmentUuid ?? "");
    setIsPaid(values?.isPaid ?? true);
    setRequiresApproval(values?.requiresApproval ?? true);
    setIsActive(values?.isActive ?? true);
    setPanelError(null);
  };

  const save = (): void => {
    if (kind === null) return;
    setIsBusy(true);
    setPanelError(null);

    const base = {
      storeUuid,
      ...(uuid && { uuid }),
      name: name.trim(),
      ...(description.trim() && { description: description.trim() }),
      isActive,
    };

    const action =
      kind === "department"
        ? saveDepartment(base)
        : kind === "position"
          ? savePosition({
              ...base,
              ...(departmentUuid && { departmentUuid }),
            })
          : saveLeaveType({ ...base, isPaid, requiresApproval });

    void action
      .then((result) => {
        setKind(null);
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  if (!isResolved) {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <div className="h-40 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando los catálogos…</span>
      </div>
    );
  }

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

      {/* ─── Cargos ────────────────────────────────────────────────────────── */}

      <Section
        title="Cargos"
        description="El puesto que ocupa cada quien, con lo que se paga acá por él."
        aside={
          <Button size="md" onClick={() => open("position")}>
            <Plus size={16} aria-hidden="true" />
            Nuevo cargo
          </Button>
        }
        flush
      >
        {positions.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Todavía no hay cargos"
            description="Un cargo es «vendedor», «cajero», «bodeguero». Sirve para agrupar y para saber qué se paga por cada puesto."
          />
        ) : (
          <ul className="divide-y divide-borde">
            {positions.map((position) => (
              <li
                key={position.uuid}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <b className="truncate text-sm font-semibold text-texto">
                      {position.name}
                    </b>
                    {!position.isActive ? (
                      <StatusChip tone="neutro" label="inactivo" />
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-tenue">
                    {position.departmentName ?? "Sin área"} ·{" "}
                    {position.employeeCount === 0
                      ? "nadie lo ocupa"
                      : `${position.employeeCount} ${
                          position.employeeCount === 1 ? "persona" : "personas"
                        }`}
                  </p>
                  {position.description ? (
                    <p className="truncate text-xs text-tenue">
                      {position.description}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  {position.averageSalary !== null ? (
                    <span className="text-right">
                      <span className="block text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                        Promedio
                      </span>
                      <b className="cifra block text-sm font-bold text-texto">
                        <Money amount={position.averageSalary} />
                      </b>
                    </span>
                  ) : null}
                  <Button
                    size="md"
                    variant="ghost"
                    onClick={() =>
                      open("position", {
                        uuid: position.uuid,
                        name: position.name,
                        description: position.description,
                        departmentUuid: position.departmentUuid,
                        isActive: position.isActive,
                      })
                    }
                  >
                    Editar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* ─── Áreas ─────────────────────────────────────────────────────────── */}

      <Section
        title="Áreas"
        description="Agrupan cargos: ventas, bodega, administración."
        aside={
          <Button size="md" variant="secondary" onClick={() => open("department")}>
            <Plus size={16} aria-hidden="true" />
            Nueva área
          </Button>
        }
        flush
      >
        {departments.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="Todavía no hay áreas"
            description="Con una sola tienda casi nunca hacen falta. Sirven cuando ya hay bodega y mostrador con jefes distintos."
          />
        ) : (
          <ul className="divide-y divide-borde">
            {departments.map((department) => (
              <li
                key={department.uuid}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <b className="truncate text-sm font-semibold text-texto">
                      {department.name}
                    </b>
                    {!department.isActive ? (
                      <StatusChip tone="neutro" label="inactiva" />
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-tenue">
                    {department.positionCount}{" "}
                    {department.positionCount === 1 ? "cargo" : "cargos"} ·{" "}
                    {department.employeeCount}{" "}
                    {department.employeeCount === 1 ? "persona" : "personas"}
                    {department.description ? ` · ${department.description}` : ""}
                  </p>
                </div>
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() =>
                    open("department", {
                      uuid: department.uuid,
                      name: department.name,
                      description: department.description,
                      isActive: department.isActive,
                    })
                  }
                >
                  Editar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* ─── Tipos de permiso ──────────────────────────────────────────────── */}

      <Section
        title="Clases de permiso"
        description="Cada una decide si esos días se pagan y si hay que autorizarlos."
        aside={
          <Button size="md" variant="secondary" onClick={() => open("leaveType")}>
            <Plus size={16} aria-hidden="true" />
            Nueva clase
          </Button>
        }
        flush
      >
        {leaveTypes.length === 0 ? (
          <EmptyState
            icon={CalendarOff}
            title="Todavía no hay clases de permiso"
            description="Vacaciones, enfermedad, permiso sin goce. Sin al menos una no se puede anotar un permiso."
          />
        ) : (
          <ul className="divide-y divide-borde">
            {leaveTypes.map((type) => (
              <li
                key={type.uuid}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <b className="truncate text-sm font-semibold text-texto">
                      {type.name}
                    </b>
                    <StatusChip
                      tone={type.isPaid ? "exito" : "aviso"}
                      label={type.isPaid ? "con goce" : "sin goce"}
                    />
                    {type.requiresApproval ? (
                      <StatusChip tone="info" label="hay que autorizarlo" />
                    ) : null}
                    {!type.isActive ? (
                      <StatusChip tone="neutro" label="inactiva" />
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-tenue">
                    {type.usageCount === 0
                      ? "no se ha usado"
                      : `${type.usageCount} ${
                          type.usageCount === 1 ? "vez" : "veces"
                        } · ${type.dayCount} días en total`}
                    {type.description ? ` · ${type.description}` : ""}
                  </p>
                </div>
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() =>
                    open("leaveType", {
                      uuid: type.uuid,
                      name: type.name,
                      description: type.description,
                      isPaid: type.isPaid,
                      requiresApproval: type.requiresApproval,
                      isActive: type.isActive,
                    })
                  }
                >
                  Editar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* ─── El diálogo, uno para los tres ─────────────────────────────────── */}

      {kind !== null ? (
        <Modal
          title={
            uuid === null
              ? kind === "department"
                ? "Nueva área"
                : kind === "position"
                  ? "Nuevo cargo"
                  : "Nueva clase de permiso"
              : `Editar ${name}`
          }
          size="md"
          onClose={() => setKind(null)}
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => setKind(null)}
                disabled={isBusy}
              >
                Cancelar
              </Button>
              <Button
                onClick={save}
                disabled={isBusy || name.trim().length < 2}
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
            <TextField
              label="Cómo se llama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                kind === "department"
                  ? "Bodega"
                  : kind === "position"
                    ? "Vendedor de mostrador"
                    : "Vacaciones"
              }
            />

            <div className="space-y-1.5">
              <label
                htmlFor="org-description"
                className="block text-sm font-semibold text-texto"
              >
                Para qué es
              </label>
              <textarea
                id="org-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full rounded-campo border border-borde bg-superficie px-3 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              />
            </div>

            {kind === "position" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="org-department"
                  className="block text-sm font-semibold text-texto"
                >
                  En qué área
                </label>
                <select
                  id="org-department"
                  value={departmentUuid}
                  onChange={(e) => setDepartmentUuid(e.target.value)}
                  className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                >
                  <option value="">Sin área</option>
                  {departments
                    .filter((department) => department.isActive)
                    .map((department) => (
                      <option key={department.uuid} value={department.uuid}>
                        {department.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : null}

            {kind === "leaveType" ? (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-pressed={isPaid}
                  onClick={() => setIsPaid((value) => !value)}
                  className={`h-12 w-full rounded-campo border px-3.5 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    isPaid
                      ? "border-exito bg-exito/10 text-texto"
                      : "border-aviso bg-aviso/10 text-texto"
                  }`}
                >
                  {isPaid
                    ? "Estos días se pagan"
                    : "Estos días no se pagan"}
                </button>
                <p className="text-xs text-tenue">
                  De esto depende la planilla. Cambiarlo no toca los permisos ya
                  anotados: los que están guardados se quedan como estaban.
                </p>

                <button
                  type="button"
                  aria-pressed={requiresApproval}
                  onClick={() => setRequiresApproval((value) => !value)}
                  className={`h-12 w-full rounded-campo border px-3.5 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    requiresApproval
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie text-tenue hover:border-violeta"
                  }`}
                >
                  {requiresApproval
                    ? "Hay que autorizarlo antes"
                    : "Queda autorizado al anotarlo"}
                </button>
              </div>
            ) : null}

            <button
              type="button"
              aria-pressed={isActive}
              onClick={() => setIsActive((value) => !value)}
              className={`h-11 w-full rounded-campo border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                isActive
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie text-tenue hover:border-violeta"
              }`}
            >
              {isActive ? "Está activo" : "Está inactivo"}
            </button>
            <p className="text-xs text-tenue">
              Desactivarlo deja de ofrecerlo de aquí en adelante. Lo que ya está
              asignado no se toca: borrarlo dejaría fichas apuntando a nada.
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default OrgTab;
