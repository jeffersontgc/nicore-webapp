"use client";

import React from "react";
import {
  accrueCommissions,
  approveCommissions,
  createSettlement,
  fetchCommissionOverview,
  type AccrualOutcome,
  type CommissionOverview,
  type CommissionSummaryRow,
} from "@nicore/data";
import {
  AlertTriangle,
  BadgeCheck,
  Calculator,
  CheckCircle2,
  HandCoins,
  ListChecks,
  Percent,
  Users,
} from "lucide-react";

import EntriesTab from "@/components/comisiones/entries-tab";
import PlansTab from "@/components/comisiones/plans-tab";
import SettlementsTab from "@/components/comisiones/settlements-tab";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import {
  accrualState,
  formatMoney,
  formatSigned,
  monthStart,
  rateState,
  today,
} from "@/lib/commission-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type TabKey = "resumen" | "comisiones" | "planes" | "liquidaciones";

const TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { key: "resumen", label: "Resumen", icon: Users },
  { key: "comisiones", label: "Comisiones", icon: ListChecks },
  { key: "planes", label: "Planes", icon: Percent },
  { key: "liquidaciones", label: "Liquidaciones", icon: HandCoins },
];

/**
 * Comisiones.
 *
 * **La comisión se gana al cobrar, no al vender**, y la pantalla lo dice en cada
 * sitio donde podría confundirse. Una venta al fiado no devenga nada hasta que
 * el cliente abona; después devenga en proporción a lo cobrado. Es la regla que
 * protege al negocio de pagar comisión por plata que nunca entró, y la que hay
 * que poder explicarle a un vendedor sin que suene a excusa — por eso cada
 * comisión enseña **qué porcentaje de su venta estaba cobrado** cuando se
 * calculó.
 *
 * **El primer aviso no es una cifra, es alguien esperando su dinero.** Mientras
 * haya ventas cobradas sin calcular, un vendedor no ve comisión que ya ganó, y
 * eso va arriba de todo con su botón al lado.
 *
 * **Y el segundo es quién vende sin plan.** Alguien sin plan asignado no
 * comisiona nada y nadie se entera hasta que reclama; la pantalla lo dice antes.
 */
const CommissionsView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? null;

  const [tab, setTab] = React.useState<TabKey>("resumen");
  const [from, setFrom] = React.useState<string>(monthStart());
  const [to, setTo] = React.useState<string>(today());

  const [overview, setOverview] = React.useState<CommissionOverview | null>(
    null,
  );
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [panel, setPanel] = React.useState<
    null | "accrue" | "approve" | "settle"
  >(null);
  const [active, setActive] = React.useState<CommissionSummaryRow | null>(null);
  const [outcome, setOutcome] = React.useState<AccrualOutcome[] | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const filterKey = [from, to, reloadToken].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchCommissionOverview({ storeUuid, from, to })
      .then((loaded) => {
        if (!alive) return;
        setOverview(loaded);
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
  }, [storeUuid, filterKey, from, to]);

  const toastTimer = React.useRef<number | null>(null);
  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  };

  const reload = (): void => setReloadToken((token) => token + 1);

  const run = (action: () => Promise<{ message: string | null }>): void => {
    setIsBusy(true);
    setPanelError(null);
    void action()
      .then((result) => {
        setPanel(null);
        setActive(null);
        notify(result.message);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando las comisiones…</span>
      </div>
    );
  }

  if (!store || !storeUuid) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const shared = { storeUuid, from, to, overview, reload };
  const accrual = accrualState(overview?.unaccruedSaleCount ?? 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Comisiones
          </h1>
          <p className="text-sm text-tenue">
            Se ganan al cobrar, no al vender: una venta al fiado comisiona a
            medida que el cliente abona.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <label
              htmlFor="com-from"
              className="block text-xs font-semibold text-tenue"
            >
              Desde
            </label>
            <input
              id="com-from"
              type="date"
              value={from}
              max={to}
              onChange={(e) => setFrom(e.target.value)}
              className="cifra h-11 rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="com-to"
              className="block text-xs font-semibold text-tenue"
            >
              Hasta
            </label>
            <input
              id="com-to"
              type="date"
              value={to}
              min={from}
              onChange={(e) => setTo(e.target.value)}
              className="cifra h-11 rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>
        </div>
      </header>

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

      {/* ─── El aviso que importa ──────────────────────────────────────────── */}

      {(overview?.unaccruedSaleCount ?? 0) > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-aviso/40 bg-aviso/10 px-4 py-3.5"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-texto">
              <AlertTriangle size={16} aria-hidden="true" className="text-aviso" />
              Hay comisión ganada que nadie ha calculado
            </p>
            <p className="mt-0.5 text-xs text-tenue">
              {overview?.unaccruedSaleCount} ventas cobradas por C${" "}
              {formatMoney(overview?.unaccruedCollected ?? 0)} sin comisión
              calculada. Mientras no se calcule, el vendedor no ve plata que ya
              ganó.
            </p>
          </div>
          <Button
            size="md"
            onClick={() => {
              setOutcome(null);
              setPanelError(null);
              setPanel("accrue");
            }}
          >
            <Calculator size={16} aria-hidden="true" />
            Calcular
          </Button>
        </div>
      ) : (
        <p className="flex items-center gap-2 rounded-tarjeta border border-exito/30 bg-exito/10 px-4 py-3 text-sm font-medium text-exito">
          <CheckCircle2 size={16} aria-hidden="true" />
          {accrual.label}: no hay ventas cobradas esperando comisión.
        </p>
      )}

      {(overview?.sellersWithoutPlan ?? 0) > 0 ? (
        <p className="rounded-tarjeta border border-aviso/40 bg-aviso/10 px-4 py-3 text-sm text-texto">
          <b className="font-semibold">
            {overview?.sellersWithoutPlan}{" "}
            {overview?.sellersWithoutPlan === 1 ? "persona vende" : "personas venden"}{" "}
            sin plan asignado.
          </b>{" "}
          No están comisionando nada, y nadie se enteraría hasta que reclamen.
          Asignales un plan en la pestaña de planes.
        </p>
      ) : null}

      {/* ─── Las cifras ────────────────────────────────────────────────────── */}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Se le debe al equipo"
          value={<Money amount={overview?.owed ?? 0} compact />}
          tone={(overview?.owed ?? 0) > 0 ? "warning" : "neutral"}
          hint={`${overview?.employeeCount ?? 0} con plan asignado`}
          icon={HandCoins}
        />
        <StatCard
          label="Por revisar"
          value={<Money amount={overview?.pending ?? 0} compact />}
          tone={(overview?.pending ?? 0) > 0 ? "warning" : "success"}
          hint="Ganado y sin autorizar"
        />
        <StatCard
          label="Autorizado"
          value={<Money amount={overview?.approved ?? 0} compact />}
          hint="Falta liquidarlo y pagarlo"
          icon={BadgeCheck}
        />
        <StatCard
          label="Pagado en el rango"
          value={<Money amount={overview?.paid ?? 0} compact />}
          tone="success"
          hint={
            (overview?.clawbacks ?? 0) > 0
              ? `C$ ${formatMoney(overview?.clawbacks ?? 0)} de ajustes en contra`
              : "Sin ajustes en contra"
          }
        />
      </div>

      {/* ─── Las pestañas ──────────────────────────────────────────────────── */}

      <div
        role="tablist"
        aria-label="Secciones de comisiones"
        className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1"
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          const index = TABS.findIndex((item) => item.key === tab);
          const next =
            event.key === "ArrowRight"
              ? (index + 1) % TABS.length
              : (index - 1 + TABS.length) % TABS.length;
          setTab(TABS[next].key);
        }}
      >
        {TABS.map((item) => {
          const isActive = tab === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setTab(item.key)}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                isActive
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie text-texto hover:border-violeta"
              }`}
            >
              <Icon size={15} aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {tab === "resumen" ? (
          <Section
            title="Persona por persona"
            description="Lo que cada quien ganó en el rango, y en qué etapa está."
            flush
          >
            <div
              className={isLoading ? "opacity-60 transition-opacity" : ""}
              aria-busy={isLoading}
            >
              {(overview?.rows.length ?? 0) === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Nadie comisionó en este rango"
                  description="Armá un plan, asignalo a quien vende, y calculá lo devengado."
                />
              ) : (
                <ul className="divide-y divide-borde">
                  {overview?.rows.map((row) => {
                    const rate = rateState(row.effectiveRate);
                    return (
                      <li
                        key={row.employeeUuid}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2">
                            <b className="truncate text-sm font-semibold text-texto">
                              {row.employeeName}
                            </b>
                            {row.sellsWithoutPlan ? (
                              <StatusChip tone="aviso" label="sin plan" />
                            ) : null}
                          </p>
                          <p className="truncate text-xs text-tenue">
                            {row.planName ?? "Sin plan asignado"}
                            {row.saleCount > 0
                              ? ` · ${row.saleCount} ventas comisionadas`
                              : ""}
                            {row.collectedBase > 0
                              ? ` · cobró C$ ${formatMoney(row.collectedBase)}`
                              : ""}
                          </p>
                          {rate && row.effectiveRate !== null ? (
                            <p
                              className={`text-xs ${
                                rate.tone === "error"
                                  ? "font-semibold text-error"
                                  : "text-tenue"
                              }`}
                            >
                              {rate.label}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-4">
                          <span className="text-right">
                            <span className="block text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                              Por revisar
                            </span>
                            <b
                              className={`cifra block text-sm font-bold ${
                                row.pending > 0 ? "text-aviso" : "text-tenue"
                              }`}
                            >
                              <Money amount={row.pending} />
                            </b>
                          </span>
                          <span className="text-right">
                            <span className="block text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                              Autorizado
                            </span>
                            <b className="cifra block text-sm font-bold text-texto">
                              <Money amount={row.approved} />
                            </b>
                          </span>
                          {row.clawbacks > 0 ? (
                            <span className="text-right">
                              <span className="block text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                                Ajustes
                              </span>
                              <b className="cifra block text-sm font-bold text-error">
                                −<Money amount={row.clawbacks} />
                              </b>
                            </span>
                          ) : null}

                          <span className="flex gap-1">
                            {row.pending > 0 ? (
                              <Button
                                size="md"
                                variant="secondary"
                                onClick={() => {
                                  setActive(row);
                                  setPanelError(null);
                                  setPanel("approve");
                                }}
                              >
                                Autorizar
                              </Button>
                            ) : null}
                            {row.approved > 0 ? (
                              <Button
                                size="md"
                                onClick={() => {
                                  setActive(row);
                                  setPanelError(null);
                                  setPanel("settle");
                                }}
                              >
                                Liquidar
                              </Button>
                            ) : null}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Section>
        ) : null}

        {tab === "comisiones" ? <EntriesTab {...shared} /> : null}
        {tab === "planes" ? <PlansTab {...shared} /> : null}
        {tab === "liquidaciones" ? <SettlementsTab {...shared} /> : null}
      </div>

      {/* ─── Diálogos ──────────────────────────────────────────────────────── */}

      {panel === "accrue" ? (
        <Modal
          title={outcome ? "Lo que se calculó" : "Calcular comisiones"}
          subtitle={outcome ? undefined : `Del ${from} al ${to}`}
          size="lg"
          onClose={() => setPanel(null)}
          footer={
            outcome ? (
              <Button onClick={() => setPanel(null)}>Listo</Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  onClick={() => setPanel(null)}
                  disabled={isBusy}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    setIsBusy(true);
                    setPanelError(null);
                    void accrueCommissions({ storeUuid, from, to })
                      .then((result) => {
                        setOutcome(result);
                        reload();
                      })
                      .catch((error: unknown) =>
                        setPanelError(errorText(error)),
                      )
                      .finally(() => setIsBusy(false));
                  }}
                  disabled={isBusy}
                  loading={isBusy}
                  loadingText="Calculando…"
                >
                  Calcular
                </Button>
              </>
            )
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          {outcome ? (
            <div className="space-y-3">
              <p className="rounded-campo bg-exito/10 px-3 py-2.5 text-sm font-medium text-exito">
                Se escribieron{" "}
                {outcome.reduce((sum, row) => sum + row.created, 0)} comisiones
                nuevas
                {outcome.reduce((sum, row) => sum + row.clawbacks, 0) > 0
                  ? ` y ${outcome.reduce((sum, row) => sum + row.clawbacks, 0)} ajustes en contra`
                  : ""}
                .
              </p>

              <ul className="divide-y divide-borde rounded-campo border border-borde">
                {outcome.map((row) => {
                  const broken = row.employeeName.includes("no se pudo");
                  return (
                    <li
                      key={row.employeeUuid}
                      className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5"
                    >
                      <span className="min-w-0 flex-1">
                        <b className="block text-sm font-semibold text-texto">
                          {broken
                            ? row.employeeName.split(" — no se pudo")[0]
                            : row.employeeName}
                        </b>
                        {broken ? (
                          <span className="block text-xs text-error">
                            {row.employeeName.split("no se pudo: ")[1]}
                          </span>
                        ) : (
                          <span className="block text-xs text-tenue">
                            {row.created} nuevas
                            {row.clawbacks > 0
                              ? ` · ${row.clawbacks} ajustes`
                              : ""}
                            {row.unchanged > 0
                              ? ` · ${row.unchanged} sin cambios`
                              : ""}
                          </span>
                        )}
                      </span>
                      {!broken ? (
                        <b
                          className={`cifra shrink-0 text-sm font-semibold ${
                            row.amount < 0 ? "text-error" : "text-texto"
                          }`}
                        >
                          {formatSigned(row.amount)}
                        </b>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="space-y-3 text-sm text-tenue">
              <p>
                Se va a revisar cada venta del rango y calcular{" "}
                <b className="text-texto">cuánto debería estar devengado</b>
                según lo cobrado de esa venta. La diferencia con lo que ya está
                calculado se escribe como una comisión nueva.
              </p>
              <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-xs">
                Nunca se modifica una comisión existente. Si el cliente abonó más
                desde la última vez, se añade la parte nueva; si hubo una
                devolución, se añade un ajuste en negativo. Volver a calcular es
                seguro: sin cambios, no escribe nada.
              </p>
            </div>
          )}
        </Modal>
      ) : null}

      {(panel === "approve" || panel === "settle") && active ? (
        <Modal
          title={
            panel === "approve"
              ? `Autorizar las comisiones de ${active.employeeName}`
              : `Liquidar a ${active.employeeName}`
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
                Cancelar
              </Button>
              <Button
                onClick={() =>
                  run(() =>
                    panel === "approve"
                      ? approveCommissions({
                          storeUuid,
                          employeeUuid: active.employeeUuid,
                          from,
                          to,
                        })
                      : createSettlement({
                          storeUuid,
                          employeeUuid: active.employeeUuid,
                          from,
                          to,
                        }),
                  )
                }
                disabled={isBusy}
                loading={isBusy}
                loadingText="Guardando…"
              >
                {panel === "approve" ? "Autorizar" : "Armar la liquidación"}
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          {panel === "approve" ? (
            <>
              <p className="text-sm text-tenue">
                Se autorizan{" "}
                <b className="cifra font-semibold text-texto">
                  C$ {formatMoney(active.pending)}
                </b>{" "}
                de comisiones del rango. Desde aquí el negocio las debe, y si
                lleva libros, queda el asiento del gasto.
              </p>
              {active.clawbacks > 0 ? (
                <p className="mt-2 rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
                  Se autoriza <b>todo lo pendiente</b>, incluidos los{" "}
                  <b className="cifra">C$ {formatMoney(active.clawbacks)}</b> de
                  ajustes en contra. Autorizar solo lo que suma y dejar los
                  descuentos para después sería elegir a conveniencia.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-tenue">
              Se arma la liquidación con los{" "}
              <b className="cifra font-semibold text-texto">
                C$ {formatMoney(active.approved)}
              </b>{" "}
              autorizados del rango. Queda en borrador: el pago es el paso
              siguiente, en la pestaña de liquidaciones.
            </p>
          )}
        </Modal>
      ) : null}
    </div>
  );
};

export default CommissionsView;
