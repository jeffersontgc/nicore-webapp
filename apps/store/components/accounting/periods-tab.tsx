"use client";

import React from "react";
import {
  closeAccountingPeriod,
  fetchAccountingPeriods,
  lockAccountingPeriod,
  reopenAccountingPeriod,
  type AccountingPeriod,
} from "@nicore/data";
import { CalendarRange } from "lucide-react";

import type { TabProps } from "@/components/accounting/tab-props";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import { formatDate, PERIOD_STATUS } from "@/lib/accounting-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type Action = "close" | "reopen" | "lock";

const COPY: Record<
  Action,
  { title: string; button: string; body: string; danger: boolean }
> = {
  close: {
    title: "Cerrar el período",
    button: "Cerrarlo",
    body: "El cierre no es una marca: es un asiento. Se saldan todas las cuentas de ingreso y de gasto contra “Resultado del período”, que es lo que deja el mes siguiente arrancando en cero. Sin ese asiento, las ventas de este mes seguirían sumando en el resultado del que viene.",
    danger: false,
  },
  reopen: {
    title: "Reabrir el período",
    button: "Reabrirlo",
    body: "Se anula el asiento de cierre y el período vuelve a aceptar asientos. Se puede reabrir porque en un negocio real aparece una factura de agosto en septiembre, y asentarla en septiembre deja el resultado de los dos meses mal.",
    danger: false,
  },
  lock: {
    title: "Bloquear el período",
    button: "Bloquearlo",
    body: "Un período bloqueado es el que ya se declaró al fisco, y no se vuelve a abrir. Desde aquí, cualquier ajuste tiene que ir con un asiento en el período abierto: si el libro cambiara, dejaría de decir lo mismo que la declaración.",
    danger: true,
  },
};

/**
 * Los períodos contables.
 *
 * **Se crean solos, mes a mes.** No hay botón de "abrir septiembre": si el 1 de
 * septiembre entra una venta y el período no existe, el asiento no tendría dónde
 * ir y la venta —que ya ocurrió— quedaría sin contabilizar. El período nace al
 * necesitarlo.
 *
 * **Un período no se cierra con borradores dentro.** Un borrador es una
 * operación que alguien empezó a contabilizar y no terminó; cerrar sobre él lo
 * deja fuera del resultado para siempre, porque después el período ya no acepta
 * asientos. La fila lo dice y ofrece ir a revisarlos en vez del botón de cerrar.
 */
const PeriodsTab = ({ storeUuid, reload }: TabProps) => {
  const [periods, setPeriods] = React.useState<AccountingPeriod[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const [loadedToken, setLoadedToken] = React.useState<number>(-1);
  const isLoading = loadedToken !== reloadToken;

  const [action, setAction] = React.useState<Action | null>(null);
  const [active, setActive] = React.useState<AccountingPeriod | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchAccountingPeriods(storeUuid)
      .then((loaded) => {
        if (!alive) return;
        setPeriods(loaded);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (alive) setLoadedToken(reloadToken);
      });

    return (): void => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  const toastTimer = React.useRef<number | null>(null);
  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  };

  const run = (): void => {
    if (!active || !action) return;
    setIsBusy(true);
    setPanelError(null);

    const variables = { storeUuid, uuid: active.uuid };
    const call =
      action === "close"
        ? closeAccountingPeriod(variables)
        : action === "reopen"
          ? reopenAccountingPeriod(variables)
          : lockAccountingPeriod(variables);

    void call
      .then((result) => {
        setAction(null);
        setActive(null);
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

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
        title="Períodos contables"
        description="Meses naturales. Se crean solos cuando entra el primer asiento del mes."
        flush
      >
        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {periods.length === 0 ? (
            <EmptyState
              icon={CalendarRange}
              title="Todavía no hay períodos"
              description="El primero se crea al contabilizar la primera operación."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {periods.map((period) => (
                <li
                  key={period.uuid}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                    period.isCurrent ? "bg-violeta-suave/30" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <b className="text-sm font-semibold text-texto capitalize">
                        {period.name}
                      </b>
                      <StatusChip
                        tone={PERIOD_STATUS[period.status].tone}
                        label={PERIOD_STATUS[period.status].label}
                      />
                      {period.isCurrent ? (
                        <StatusChip tone="info" label="en curso" />
                      ) : null}
                    </p>
                    <p className="cifra mt-0.5 text-xs text-tenue">
                      {formatDate(period.startDate)} –{" "}
                      {formatDate(period.endDate)} · {period.entryCount}{" "}
                      {period.entryCount === 1 ? "asiento" : "asientos"}
                      {period.closedByName
                        ? ` · cerrado por ${period.closedByName}`
                        : ""}
                    </p>
                    {period.draftCount > 0 ? (
                      <p className="mt-0.5 text-xs text-aviso-texto">
                        {period.draftCount}{" "}
                        {period.draftCount === 1 ? "asiento" : "asientos"} en
                        borrador. Hay que contabilizarlos o anularlos antes de
                        cerrar, o quedarían fuera del resultado para siempre.
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <span className="text-right">
                      <span className="block text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                        Resultado
                      </span>
                      <b
                        className={`cifra block text-[15px] font-bold ${
                          period.result < 0 ? "text-error-texto" : "text-texto"
                        }`}
                      >
                        <Money amount={period.result} />
                      </b>
                    </span>

                    <span className="flex gap-1">
                      {period.allowedActions.includes("CLOSE") ? (
                        <Button
                          size="md"
                          onClick={() => {
                            setActive(period);
                            setPanelError(null);
                            setAction("close");
                          }}
                        >
                          Cerrar
                        </Button>
                      ) : null}
                      {period.allowedActions.includes("REVIEW_DRAFTS") ? (
                        <Button size="md" variant="secondary" disabled>
                          Revisá los borradores
                        </Button>
                      ) : null}
                      {period.allowedActions.includes("REOPEN") ? (
                        <Button
                          size="md"
                          variant="secondary"
                          onClick={() => {
                            setActive(period);
                            setPanelError(null);
                            setAction("reopen");
                          }}
                        >
                          Reabrir
                        </Button>
                      ) : null}
                      {period.allowedActions.includes("LOCK") ? (
                        <Button
                          size="md"
                          variant="ghost"
                          onClick={() => {
                            setActive(period);
                            setPanelError(null);
                            setAction("lock");
                          }}
                        >
                          Bloquear
                        </Button>
                      ) : null}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      {action && active ? (
        <Modal
          title={COPY[action].title}
          subtitle={<span className="capitalize">{active.name}</span>}
          size="sm"
          onClose={() => setAction(null)}
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => setAction(null)}
                disabled={isBusy}
              >
                Cancelar
              </Button>
              <Button
                variant={COPY[action].danger ? "danger" : "primary"}
                onClick={run}
                disabled={isBusy}
                loading={isBusy}
                loadingText="Guardando…"
              >
                {COPY[action].button}
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">{COPY[action].body}</p>

          {action === "close" ? (
            <p className="mt-3 rounded-campo bg-superficie-2 px-3 py-2.5 text-sm">
              <span className="text-tenue">El resultado que se va a llevar al patrimonio es de </span>
              <b
                className={`cifra font-bold ${
                  active.result < 0 ? "text-error-texto" : "text-texto"
                }`}
              >
                <Money amount={active.result} />
              </b>
              <span className="text-tenue">.</span>
            </p>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
};

export default PeriodsTab;
