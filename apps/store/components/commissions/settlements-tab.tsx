"use client";

import React from "react";
import {
  cancelSettlement,
  fetchPaymentMethods,
  fetchSettlements,
  paySettlement,
  unapproveCommissions,
  type CommissionSettlement,
  type PaymentMethod,
} from "@nicore/data";
import { HandCoins, Undo2 } from "lucide-react";

import type { TabProps } from "@/components/commissions/tab-props";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import TextField from "@/components/ui/text-field";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  SETTLEMENT_STATUS,
} from "@/lib/commission-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

/**
 * Liquidaciones: el documento con el que se paga.
 *
 * **Existe para que el pago tenga un papel detrás.** Sin liquidación, pagarle a
 * alguien es sacar plata de la caja y acordarse por qué; con ella, hay un número,
 * un período, un total y las comisiones que lo componen.
 *
 * **Pagar en efectivo saca la plata de la caja.** Se registra un retiro para que
 * el conteo del turno cuadre: si no, al cerrar caja falta plata y nadie sabe por
 * qué. Eso se dice antes de pagar, no después.
 *
 * **Cancelar una liquidación devuelve sus comisiones a autorizadas.** No las
 * borra: siguen ganadas, y vuelven a estar disponibles para la siguiente.
 */
const SettlementsTab = ({ storeUuid, from, to, overview, reload }: TabProps) => {
  const [rows, setRows] = React.useState<CommissionSettlement[]>([]);
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);
  const [employeeUuid, setEmployeeUuid] = React.useState<string>("");
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [panel, setPanel] = React.useState<
    null | "pay" | "cancel" | "unapprove"
  >(null);
  const [active, setActive] = React.useState<CommissionSettlement | null>(null);
  const [methodUuid, setMethodUuid] = React.useState<string>("");
  const [reference, setReference] = React.useState<string>("");
  const [unapproveUuid, setUnapproveUuid] = React.useState<string>("");
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const filterKey = [employeeUuid, reloadToken].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchSettlements({
      storeUuid,
      ...(employeeUuid && { employeeUuid }),
    })
      .then((loaded) => {
        if (!alive) return;
        setRows(loaded);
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
  }, [storeUuid, filterKey, employeeUuid]);

  React.useEffect((): (() => void) => {
    let alive = true;
    void fetchPaymentMethods(storeUuid)
      .then((loaded) => {
        if (alive) setMethods(loaded);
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
        setActive(null);
        setMethodUuid("");
        setReference("");
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  const chosenMethod = methods.find((method) => method.uuid === methodUuid);
  // Sin método elegido el backend usa el efectivo por defecto, así que el aviso
  // del retiro de caja tiene que salir también cuando no se ha elegido nada.
  const isCash = !methodUuid || chosenMethod?.type === "CASH";

  if (!isResolved) {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <div className="h-40 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando las liquidaciones…</span>
      </div>
    );
  }

  const people = overview?.rows ?? [];
  const draftTotal = rows
    .filter((row) => row.status === "DRAFT")
    .reduce((sum, row) => sum + row.totalAmount, 0);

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

      {draftTotal > 0 ? (
        <p className="rounded-tarjeta border border-aviso/40 bg-aviso-suave px-4 py-3 text-sm text-texto">
          Hay{" "}
          <b className="cifra font-semibold">C$ {formatMoney(draftTotal)}</b> en
          liquidaciones armadas y sin pagar. El equipo ya las tiene ganadas y
          autorizadas: falta que salga la plata.
        </p>
      ) : null}

      <Section
        title="Liquidaciones"
        description="El documento con el que se paga. Se arma desde el resumen, por persona y rango."
        aside={
          <select
            value={employeeUuid}
            onChange={(e) => setEmployeeUuid(e.target.value)}
            aria-label="De quién"
            className="h-9 rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
          >
            <option value="">De todo el equipo</option>
            {people.map((person) => (
              <option key={person.employeeUuid} value={person.employeeUuid}>
                {person.employeeName}
              </option>
            ))}
          </select>
        }
        flush
      >
        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 ? (
            <EmptyState
              icon={HandCoins}
              title="Todavía no hay ninguna liquidación"
              description="Autorizá lo devengado en el resumen y armá la liquidación desde ahí."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {rows.map((row) => (
                <li
                  key={row.uuid}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <b className="cifra text-sm font-semibold text-texto">
                        {row.settlementNumber}
                      </b>
                      <StatusChip
                        tone={SETTLEMENT_STATUS[row.status].tone}
                        label={SETTLEMENT_STATUS[row.status].label}
                      />
                    </p>
                    <TruncatedText className="text-sm text-texto">
                      {row.employeeName}
                    </TruncatedText>
                    <TruncatedText className="text-xs text-tenue">
                      {formatDate(row.periodStart)} –{" "}
                      {formatDate(row.periodEnd)} · {row.entryCount}{" "}
                      {row.entryCount === 1 ? "comisión" : "comisiones"}
                      {row.paidAt
                        ? ` · pagada ${formatDateTime(row.paidAt)}`
                        : ""}
                      {row.paymentMethodName ? ` · ${row.paymentMethodName}` : ""}
                      {row.reference ? ` · ${row.reference}` : ""}
                    </TruncatedText>
                    {row.journalEntryNumber ? (
                      <p className="cifra truncate text-xs text-tenue">
                        asiento {row.journalEntryNumber}
                      </p>
                    ) : null}
                    {row.notes ? (
                      <TruncatedText className="text-xs text-tenue">{row.notes}</TruncatedText>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <b className="cifra text-base font-bold text-texto">
                      <Money amount={row.totalAmount} />
                    </b>

                    <span className="flex gap-1">
                      {row.allowedActions.includes("PAY") ? (
                        <Button
                          size="md"
                          onClick={() => {
                            setActive(row);
                            setMethodUuid("");
                            setReference("");
                            setPanelError(null);
                            setPanel("pay");
                          }}
                        >
                          Pagar
                        </Button>
                      ) : null}
                      {row.allowedActions.includes("CANCEL") ? (
                        <Button
                          size="md"
                          variant="ghost"
                          onClick={() => {
                            setActive(row);
                            setPanelError(null);
                            setPanel("cancel");
                          }}
                        >
                          Cancelar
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

      {/* ─── Deshacer una autorización ─────────────────────────────────────── */}

      <Section
        title="Deshacer una autorización"
        description="Autorizar es un juicio, y un juicio se puede corregir."
      >
        <p className="text-sm text-tenue">
          Devuelve a «por revisar» lo que se autorizó del{" "}
          <b className="cifra text-texto">{from}</b> al{" "}
          <b className="cifra text-texto">{to}</b> y todavía no entró en ninguna
          liquidación. Si la tienda lleva libros, se escribe el asiento contrario
          para que el gasto no quede contado dos veces.
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <label
              htmlFor="unapprove-employee"
              className="block text-xs font-semibold text-texto"
            >
              A quién
            </label>
            <select
              id="unapprove-employee"
              value={unapproveUuid}
              onChange={(e) => setUnapproveUuid(e.target.value)}
              className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              <option value="">Elegí a alguien</option>
              {people
                .filter((person) => person.approved > 0)
                .map((person) => (
                  <option key={person.employeeUuid} value={person.employeeUuid}>
                    {person.employeeName} — C$ {formatMoney(person.approved)}{" "}
                    autorizado
                  </option>
                ))}
            </select>
          </div>

          <Button
            variant="secondary"
            onClick={() => {
              setPanelError(null);
              setPanel("unapprove");
            }}
            disabled={!unapproveUuid}
          >
            <Undo2 size={16} aria-hidden="true" />
            Deshacer
          </Button>
        </div>

        {people.filter((person) => person.approved > 0).length === 0 ? (
          <p className="mt-2 text-xs text-tenue">
            Nadie tiene comisiones autorizadas sin liquidar en este rango.
          </p>
        ) : null}
      </Section>

      {/* ─── Diálogos ─────────────────────────────────────────────────────── */}

      {panel === "pay" && active ? (
        <Modal
          title={`Pagar ${active.settlementNumber}`}
          subtitle={`${active.employeeName} · C$ ${formatMoney(active.totalAmount)}`}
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
                    paySettlement({
                      storeUuid,
                      uuid: active.uuid,
                      ...(methodUuid && { paymentMethodUuid: methodUuid }),
                      ...(reference.trim() && { reference: reference.trim() }),
                    }),
                  )
                }
                disabled={isBusy}
                loading={isBusy}
                loadingText="Pagando…"
              >
                Pagar
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="pay-method"
                className="block text-xs font-semibold text-texto"
              >
                Con qué se paga
              </label>
              <select
                id="pay-method"
                value={methodUuid}
                onChange={(e) => setMethodUuid(e.target.value)}
                className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
              >
                <option value="">Efectivo</option>
                {methods.map((method) => (
                  <option key={method.uuid} value={method.uuid}>
                    {method.name}
                  </option>
                ))}
              </select>
            </div>

            <TextField
              label="Referencia"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Transferencia 8842"
              helper="Opcional. El número de la transferencia o del cheque."
            />

            {isCash ? (
              <p className="rounded-campo bg-aviso-suave px-3 py-2.5 text-sm text-texto">
                <b className="font-semibold">Sale de la caja.</b> Se registra un
                retiro por C${" "}
                <b className="cifra">{formatMoney(active.totalAmount)}</b> para
                que el conteo del turno cuadre. Sin ese retiro, al cerrar caja
                falta esa plata y nadie sabría por qué.
              </p>
            ) : (
              <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-sm text-tenue">
                No sale de la caja, así que el conteo del turno no cambia.
              </p>
            )}

            <p className="text-xs text-tenue">
              Después de pagar, las {active.entryCount}{" "}
              {active.entryCount === 1 ? "comisión queda" : "comisiones quedan"}{" "}
              como pagadas y ya no se pueden cancelar.
            </p>
          </div>
        </Modal>
      ) : null}

      {panel === "cancel" && active ? (
        <Modal
          title={`Cancelar ${active.settlementNumber}`}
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
                onClick={() =>
                  run(() => cancelSettlement({ storeUuid, uuid: active.uuid }))
                }
                disabled={isBusy}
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
            Las {active.entryCount}{" "}
            {active.entryCount === 1 ? "comisión vuelve" : "comisiones vuelven"} a
            estar autorizadas y disponibles para la siguiente liquidación. No se
            pierde nada: {active.employeeName} sigue teniendo ganados esos C${" "}
            <b className="cifra font-semibold text-texto">
              {formatMoney(active.totalAmount)}
            </b>
            .
          </p>
        </Modal>
      ) : null}

      {panel === "unapprove" ? (
        <Modal
          title="Deshacer la autorización"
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
                    unapproveCommissions({
                      storeUuid,
                      employeeUuid: unapproveUuid,
                      from,
                      to,
                    }),
                  )
                }
                disabled={isBusy}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Deshacerlo
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            Vuelven a «por revisar» las comisiones autorizadas del{" "}
            <b className="cifra text-texto">{from}</b> al{" "}
            <b className="cifra text-texto">{to}</b> que no estén en ninguna
            liquidación. Lo que ya se pagó no se toca: para eso está cancelar la
            liquidación.
          </p>
        </Modal>
      ) : null}
    </div>
  );
};

export default SettlementsTab;
