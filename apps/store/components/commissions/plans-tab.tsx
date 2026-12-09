"use client";

import React from "react";
import {
  assignCommissionPlan,
  deactivateCommissionRule,
  endCommissionAssignment,
  fetchCatalogCategories,
  fetchCommissionPlans,
  fetchPlanAssignments,
  fetchStaffDirectory,
  saveCommissionPlan,
  type CatalogCategory,
  type CommissionPlan,
  type CommissionRule,
  type PlanAssignment,
  type StaffRow,
} from "@nicore/data";
import { Percent, Plus, UserPlus, Users } from "lucide-react";

import type { TabProps } from "@/components/commissions/tab-props";
import RuleForm from "@/components/commissions/rule-form";
import Button from "@/components/ui/button";
import { Chip } from "@/components/ui/chip-group";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import TextField from "@/components/ui/text-field";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  formatDate,
  formatMoney,
  RULE_TYPE,
  ruleSummary,
} from "@/lib/commission-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

/**
 * Planes, reglas y a quién se le aplican.
 *
 * **Un plan no paga nada hasta que se le asigna a alguien**, y una asignación no
 * paga nada si el plan no tiene reglas. Son dos vacíos silenciosos que producen
 * la misma queja —"no me comisionó"— y los dos se avisan aquí, en la tarjeta del
 * plan y en el bloque de asignaciones.
 *
 * **Las reglas de porcentaje compiten; las fijas y los bonos se suman.** Es la
 * única cosa de este módulo que nadie adivina, así que va escrita al lado de
 * cada regla y no en un manual: con "5 % en todo" y "8 % en ferretería", una
 * llave paga 8 %, no 13 %.
 *
 * **Las reglas no se borran, se desactivan.** Ya hay comisiones calculadas
 * apuntando a ellas; borrar la regla dejaría esas comisiones sin poder explicar
 * de dónde salieron.
 */
const PlansTab = ({ storeUuid, overview, reload }: TabProps) => {
  const { today } = useStoreToday();
  const [plans, setPlans] = React.useState<CommissionPlan[]>([]);
  const [assignments, setAssignments] = React.useState<PlanAssignment[]>([]);
  const [staff, setStaff] = React.useState<StaffRow[]>([]);
  const [categories, setCategories] = React.useState<CatalogCategory[]>([]);
  const [includeInactive, setIncludeInactive] = React.useState<boolean>(false);

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [panel, setPanel] = React.useState<
    null | "plan" | "rule" | "assign" | "endAssign" | "dropRule"
  >(null);
  const [activePlan, setActivePlan] = React.useState<CommissionPlan | null>(
    null,
  );
  const [activeRule, setActiveRule] = React.useState<CommissionRule | null>(
    null,
  );
  const [activeAssignment, setActiveAssignment] =
    React.useState<PlanAssignment | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  // El formulario del plan.
  const [name, setName] = React.useState<string>("");
  const [code, setCode] = React.useState<string>("");
  const [description, setDescription] = React.useState<string>("");
  const [isActive, setIsActive] = React.useState<boolean>(true);

  // El formulario de la asignación.
  const [employeeUuid, setEmployeeUuid] = React.useState<string>("");
  const [planUuid, setPlanUuid] = React.useState<string>("");
  const [validFrom, setValidFrom] = React.useState<string>(() => today());
  const [validTo, setValidTo] = React.useState<string>("");

  const filterKey = [includeInactive, reloadToken].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void Promise.all([
      fetchCommissionPlans({ storeUuid, includeInactive }),
      fetchPlanAssignments(storeUuid),
    ])
      .then(([loadedPlans, loadedAssignments]) => {
        if (!alive) return;
        setPlans(loadedPlans);
        setAssignments(loadedAssignments);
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
  }, [storeUuid, filterKey, includeInactive]);

  // El personal y las categorías cambian poco: se piden una vez.
  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchStaffDirectory({ storeUuid, statuses: ["ACTIVE"], take: 200 })
      .then((loaded) => {
        if (alive) setStaff(loaded.data);
      })
      .catch(() => undefined);

    void fetchCatalogCategories(storeUuid)
      .then((loaded) => {
        if (alive) setCategories(loaded.filter((item) => item.isActive));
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

  const run = (action: () => Promise<{ message: string | null }>): void => {
    setIsBusy(true);
    setPanelError(null);
    void action()
      .then((result) => {
        setPanel(null);
        setActivePlan(null);
        setActiveRule(null);
        setActiveAssignment(null);
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  const openPlan = (plan: CommissionPlan | null): void => {
    setActivePlan(plan);
    setName(plan?.name ?? "");
    setCode(plan?.code ?? "");
    setDescription(plan?.description ?? "");
    setIsActive(plan?.isActive ?? true);
    setPanelError(null);
    setPanel("plan");
  };

  const openAssign = (plan: CommissionPlan | null): void => {
    setActivePlan(plan);
    setEmployeeUuid("");
    setPlanUuid(plan?.uuid ?? "");
    setValidFrom(today());
    setValidTo("");
    setPanelError(null);
    setPanel("assign");
  };

  // ─── Pintado ──────────────────────────────────────────────────────────────

  if (!isResolved) {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <div className="h-40 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando los planes…</span>
      </div>
    );
  }

  const current = assignments.filter((item) => item.isCurrent);
  const past = assignments.filter((item) => !item.isCurrent);
  const unplanned = staff.filter(
    (person) =>
      !current.some((item) => item.employeeUuid === person.uuid) &&
      person.commissionPlanName === null,
  );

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

      {/* ─── Los planes ────────────────────────────────────────────────────── */}

      <Section
        title="Planes de comisión"
        description="Cada plan es un conjunto de reglas. Sin reglas, no paga nada."
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Chip
              label="Ver los inactivos"
              isActive={includeInactive}
              onClick={() => setIncludeInactive((value) => !value)}
            />
            <Button size="md" onClick={() => openPlan(null)}>
              <Plus size={16} aria-hidden="true" />
              Nuevo plan
            </Button>
          </div>
        }
        flush
      >
        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {plans.length === 0 ? (
            <EmptyState
              icon={Percent}
              title="Todavía no hay ningún plan"
              description="Un plan dice qué porcentaje se paga y sobre qué. Después se le asigna a quien vende."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {plans.map((plan) => (
                <li key={plan.uuid} className="space-y-3 px-4 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <TruncatedText className="text-[15px] font-semibold text-texto">
                          {plan.name}
                        </TruncatedText>
                        {plan.code ? (
                          <span className="cifra text-xs text-tenue">
                            {plan.code}
                          </span>
                        ) : null}
                        {!plan.isActive ? (
                          <StatusChip tone="neutro" label="inactivo" />
                        ) : null}
                        {plan.ruleCount === 0 ? (
                          <StatusChip tone="aviso" label="sin reglas" />
                        ) : null}
                        {plan.ruleCount > 0 && plan.employeeCount === 0 ? (
                          <StatusChip tone="aviso" label="sin nadie" />
                        ) : null}
                      </p>
                      {plan.description ? (
                        <p className="mt-0.5 text-sm text-tenue">
                          {plan.description}
                        </p>
                      ) : null}
                      <p className="mt-0.5 text-xs text-tenue">
                        {plan.employeeCount === 0
                          ? "Nadie lo tiene asignado, así que no está pagando nada."
                          : `${plan.employeeCount} ${
                              plan.employeeCount === 1 ? "persona" : "personas"
                            }: ${plan.employeeNames.join(", ")}`}
                        {plan.accruedAmount > 0
                          ? ` · ha devengado C$ ${formatMoney(plan.accruedAmount)}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-1">
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => {
                          setActivePlan(plan);
                          setActiveRule(null);
                          setPanelError(null);
                          setPanel("rule");
                        }}
                      >
                        <Plus size={15} aria-hidden="true" />
                        Regla
                      </Button>
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => openAssign(plan)}
                      >
                        <UserPlus size={15} aria-hidden="true" />
                        Asignar
                      </Button>
                      <Button
                        size="md"
                        variant="ghost"
                        onClick={() => openPlan(plan)}
                      >
                        Editar
                      </Button>
                    </div>
                  </div>

                  {/* Las reglas del plan */}
                  {plan.rules.length === 0 ? (
                    <p className="rounded-campo bg-aviso-suave px-3 py-2.5 text-xs text-texto">
                      Este plan no tiene ninguna regla. Quien lo tenga asignado
                      no va a comisionar nada.
                    </p>
                  ) : (
                    <ul className="divide-y divide-borde rounded-campo border border-borde">
                      {plan.rules.map((rule) => (
                        <li
                          key={rule.uuid}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-2 text-sm">
                              <b className="font-semibold text-texto">
                                {ruleSummary(rule)}
                              </b>
                              {!rule.isActive ? (
                                <StatusChip tone="neutro" label="inactiva" />
                              ) : (
                                <StatusChip
                                  tone={
                                    RULE_TYPE[rule.ruleType].stacks
                                      ? "info"
                                      : "neutro"
                                  }
                                  label={
                                    RULE_TYPE[rule.ruleType].stacks
                                      ? "se suma"
                                      : "compite"
                                  }
                                />
                              )}
                            </p>
                            <p className="text-xs text-tenue">
                              {RULE_TYPE[rule.ruleType].hint}
                              {rule.entryCount > 0
                                ? ` · ha pagado ${rule.entryCount} veces, C$ ${formatMoney(rule.accruedAmount)}`
                                : " · todavía no ha pagado nada"}
                            </p>
                          </div>

                          <span className="flex shrink-0 gap-1">
                            <Button
                              size="md"
                              variant="ghost"
                              onClick={() => {
                                setActivePlan(plan);
                                setActiveRule(rule);
                                setPanelError(null);
                                setPanel("rule");
                              }}
                            >
                              Editar
                            </Button>
                            {rule.isActive ? (
                              <Button
                                size="md"
                                variant="ghost"
                                onClick={() => {
                                  setActivePlan(plan);
                                  setActiveRule(rule);
                                  setPanelError(null);
                                  setPanel("dropRule");
                                }}
                              >
                                Desactivar
                              </Button>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      {/* ─── Quién tiene qué ───────────────────────────────────────────────── */}

      <Section
        title="Quién tiene qué plan"
        description="Una persona no puede tener dos planes a la vez: la misma venta comisionaría dos veces."
        aside={
          <Button size="md" variant="secondary" onClick={() => openAssign(null)}>
            <UserPlus size={16} aria-hidden="true" />
            Asignar un plan
          </Button>
        }
        flush
      >
        {unplanned.length > 0 ? (
          <p className="border-b border-borde bg-aviso-suave px-4 py-3 text-sm text-texto">
            <b className="font-semibold">
              {unplanned.length}{" "}
              {unplanned.length === 1
                ? "persona activa no tiene"
                : "personas activas no tienen"}{" "}
              plan:
            </b>{" "}
            {unplanned.map((person) => person.fullName).join(", ")}. Si venden,
            no comisionan.
          </p>
        ) : null}

        {current.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Nadie tiene un plan asignado"
            description="Un plan sin asignar no paga nada. Asignalo a quien vende y con qué fecha empieza a contar."
          />
        ) : (
          <ul className="divide-y divide-borde">
            {current.map((item) => (
              <li
                key={`${item.employeeUuid}-${item.planUuid}-${item.validFrom}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <TruncatedText className="text-sm font-semibold text-texto">
                    {item.employeeName}
                  </TruncatedText>
                  <TruncatedText className="text-xs text-tenue">
                    {item.planName} · desde {formatDate(item.validFrom)}
                    {item.validTo ? ` hasta ${formatDate(item.validTo)}` : ""}
                  </TruncatedText>
                </div>
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() => {
                    setActiveAssignment(item);
                    setValidTo(today());
                    setPanelError(null);
                    setPanel("endAssign");
                  }}
                >
                  Terminar
                </Button>
              </li>
            ))}
          </ul>
        )}

        {past.length > 0 ? (
          <details className="border-t border-borde px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-texto">
              Asignaciones terminadas ({past.length})
            </summary>
            <ul className="mt-2 space-y-1.5">
              {past.map((item) => (
                <li
                  key={`${item.employeeUuid}-${item.planUuid}-${item.validFrom}`}
                  className="text-xs text-tenue"
                >
                  <b className="font-semibold text-texto">
                    {item.employeeName}
                  </b>{" "}
                  · {item.planName} · {formatDate(item.validFrom)} –{" "}
                  {item.validTo ? formatDate(item.validTo) : "sin fin"}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </Section>

      {/* ─── Diálogos ─────────────────────────────────────────────────────── */}

      {panel === "plan" ? (
        <Modal
          title={activePlan ? `Editar ${activePlan.name}` : "Nuevo plan"}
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
                    saveCommissionPlan({
                      storeUuid,
                      ...(activePlan && { uuid: activePlan.uuid }),
                      name: name.trim(),
                      ...(code.trim() && { code: code.trim() }),
                      ...(description.trim() && {
                        description: description.trim(),
                      }),
                      isActive,
                    }),
                  )
                }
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
              placeholder="Vendedores de mostrador"
              helper="Es lo que se ve al asignarlo y en cada comisión."
            />
            <TextField
              label="Código"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="MOSTRADOR"
              helper="Opcional. Para reconocerlo en un listado largo."
            />

            <div className="space-y-1.5">
              <label
                htmlFor="plan-description"
                className="block text-xs font-semibold text-texto"
              >
                Para qué es
              </label>
              <textarea
                id="plan-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="5 % de todo lo que venda, cobrado"
                className="w-full py-2.5 rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:text-base pointer-coarse:text-base resize-y"
              />
            </div>

            <button
              type="button"
              aria-pressed={isActive}
              onClick={() => setIsActive((value) => !value)}
              className={`w-full rounded-campo border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta h-[38px] px-3 text-[13px] max-sm:min-h-11 pointer-coarse:min-h-11 ${
                isActive
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie text-tenue hover:border-borde-3"
              }`}
            >
              {isActive ? "Está activo" : "Está inactivo"}
            </button>
            <p className="text-xs text-tenue">
              Desactivarlo no borra nada ni quita las comisiones ya calculadas:
              deja de aplicarse de aquí en adelante.
            </p>
          </div>
        </Modal>
      ) : null}

      {panel === "rule" && activePlan ? (
        <RuleForm
          storeUuid={storeUuid}
          plan={activePlan}
          rule={activeRule}
          categories={categories}
          onClose={() => {
            setPanel(null);
            setActiveRule(null);
          }}
          onSaved={(message) => {
            setPanel(null);
            setActiveRule(null);
            notify(message);
            setReloadToken((token) => token + 1);
            reload();
          }}
        />
      ) : null}

      {panel === "dropRule" && activeRule ? (
        <Modal
          title="Desactivar esta regla"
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
                onClick={() =>
                  run(() =>
                    deactivateCommissionRule({
                      storeUuid,
                      uuid: activeRule.uuid,
                    }),
                  )
                }
                disabled={isBusy}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Desactivarla
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            <b className="font-semibold text-texto">
              {ruleSummary(activeRule)}
            </b>{" "}
            deja de aplicarse a partir de ahora.
          </p>
          <p className="mt-2 rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
            No se borra. Las{" "}
            <b className="cifra">{activeRule.entryCount}</b> comisiones que ya
            pagó siguen apuntando a ella: borrarla las dejaría sin explicación de
            dónde salió el importe.
          </p>
        </Modal>
      ) : null}

      {panel === "assign" ? (
        <Modal
          title="Asignar un plan"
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
                    assignCommissionPlan({
                      storeUuid,
                      employeeUuid,
                      planUuid,
                      validFrom,
                      ...(validTo && { validTo }),
                    }),
                  )
                }
                disabled={isBusy || !employeeUuid || !planUuid || !validFrom}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Asignar
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="assign-employee"
                className="block text-xs font-semibold text-texto"
              >
                A quién
              </label>
              <select
                id="assign-employee"
                value={employeeUuid}
                onChange={(e) => setEmployeeUuid(e.target.value)}
                className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
              >
                <option value="">Elegí a alguien</option>
                {staff.map((person) => (
                  <option key={person.uuid} value={person.uuid}>
                    {person.fullName}
                    {person.commissionPlanName
                      ? ` — hoy tiene ${person.commissionPlanName}`
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="assign-plan"
                className="block text-xs font-semibold text-texto"
              >
                Qué plan
              </label>
              <select
                id="assign-plan"
                value={planUuid}
                onChange={(e) => setPlanUuid(e.target.value)}
                className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
              >
                <option value="">Elegí un plan</option>
                {plans
                  .filter((plan) => plan.isActive)
                  .map((plan) => (
                    <option key={plan.uuid} value={plan.uuid}>
                      {plan.name}
                      {plan.ruleCount === 0 ? " — sin reglas" : ""}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="assign-from"
                  className="block text-xs font-semibold text-texto"
                >
                  Desde cuándo
                </label>
                <input
                  id="assign-from"
                  type="date"
                  value={validFrom}
                  onChange={(e) => setValidFrom(e.target.value)}
                  className="cifra w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="assign-to"
                  className="block text-xs font-semibold text-texto"
                >
                  Hasta cuándo
                </label>
                <input
                  id="assign-to"
                  type="date"
                  value={validTo}
                  min={validFrom}
                  onChange={(e) => setValidTo(e.target.value)}
                  className="cifra w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                />
              </div>
            </div>

            <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
              Dejá el «hasta» vacío si es el plan de siempre. La fecha de inicio
              importa: lo que se venda antes de ella no comisiona con este plan.
            </p>
          </div>
        </Modal>
      ) : null}

      {panel === "endAssign" && activeAssignment ? (
        <Modal
          title={`Terminar el plan de ${activeAssignment.employeeName}`}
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
                onClick={() =>
                  run(() =>
                    endCommissionAssignment({
                      storeUuid,
                      employeeUuid: activeAssignment.employeeUuid,
                      planUuid: activeAssignment.planUuid,
                      validTo,
                    }),
                  )
                }
                disabled={isBusy || !validTo}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Terminarlo
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            {activeAssignment.planName} deja de aplicarse a{" "}
            {activeAssignment.employeeName} a partir del día siguiente a la
            fecha que pongas. Lo que ya devengó no se toca.
          </p>

          <div className="mt-3 space-y-1.5">
            <label
              htmlFor="end-assign-to"
              className="block text-xs font-semibold text-texto"
            >
              Último día que cuenta
            </label>
            <input
              id="end-assign-to"
              type="date"
              value={validTo}
              min={activeAssignment.validFrom}
              onChange={(e) => setValidTo(e.target.value)}
              className="cifra w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            />
          </div>

          {overview && overview.rows.length > 0 ? (
            <p className="mt-2 rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
              Si esta persona sigue vendiendo sin otro plan, deja de comisionar y
              nadie se enteraría hasta que reclame.
            </p>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
};

export default PlansTab;
