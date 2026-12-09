"use client";

import React from "react";
import {
  fetchCashMovements,
  fetchCashShift,
  fetchCashSummary,
  type CashMovement,
  type CashSessionSummary,
  type CashShift,
} from "@nicore/data";
import { ArrowLeft } from "lucide-react";

import ShiftSummary, { SummaryRow } from "@/components/cash/shift-summary";
import MovementBook from "@/components/cash/movement-book";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import { differenceLabel, formatDateTime, userName } from "@/lib/cash-labels";

interface Props {
  uuid: string;
}

const CashShiftDetailView = ({ uuid }: Props) => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;

  const [shift, setShift] = React.useState<CashShift | null>(null);
  const [summary, setSummary] = React.useState<CashSessionSummary | null>(null);
  const [movements, setMovements] = React.useState<CashMovement[] | null>(null);

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    if (!store || !uuid) return () => undefined;
    let active = true;

    void (async () => {
      try {
        const [shiftData, count, book] = await Promise.all([
          fetchCashShift(store.uuid, uuid),
          fetchCashSummary(store.uuid, uuid).catch(() => null),
          fetchCashMovements(store.uuid, uuid).catch(() => []),
        ]);
        if (!active) return;
        setShift(shiftData);
        setSummary(count);
        setMovements(book);
        setLoadError(null);
      } catch (error: unknown) {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "No se pudo cargar el detalle del turno.",
          );
        }
      } finally {
        if (active) setIsResolved(true);
      }
    })();

    return (): void => {
      active = false;
    };
  }, [store, uuid]);

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-20 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el detalle del turno…</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="lg" href="/cash">
            <ArrowLeft size={16} aria-hidden="true" />
            Volver a Caja
          </Button>
        </div>
        <ErrorNote message={loadError} />
      </div>
    );
  }

  if (!store || !shift) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="lg" href="/cash">
            <ArrowLeft size={16} aria-hidden="true" />
            Volver a Caja
          </Button>
        </div>
        <ErrorNote message="No se encontró la información del turno." />
      </div>
    );
  }

  const isClosed = shift.status === "CLOSED";
  const difference = Number(shift.differenceAmount ?? 0);
  const verdict = differenceLabel(difference);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="lg" href="/cash">
              <ArrowLeft size={16} aria-hidden="true" />
              Volver a Caja
            </Button>
          </div>
          <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
            Turno de {userName(shift.openedByUser)}
          </h1>
          <p className="text-sm text-tenue">
            {shift.cashRegister?.name ?? "Caja"} · Abierto el{" "}
            {formatDateTime(shift.openedAt)}
            {shift.closedAt
              ? ` · Cerrado el ${formatDateTime(shift.closedAt)}`
              : ""}
          </p>
        </div>
        <div className="pt-2">
          <StatusChip
            tone={isClosed ? verdict.tone : "exito"}
            label={isClosed ? verdict.label : "Abierto"}
          />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 min-[1700px]:grid-cols-[380px_minmax(0,1fr)]">
        {/* Columna Izquierda: Cierre y Arqueo */}
        <div className="space-y-4">
          {isClosed ? (
            <Section title="El cierre" flush>
              <div className="grid gap-px overflow-hidden bg-borde border border-borde rounded-campo">
                <SummaryRow
                  label="Esperado"
                  value={Number(shift.expectedAmount ?? 0)}
                />
                <SummaryRow
                  label="Contado"
                  value={Number(shift.countedAmount ?? 0)}
                />
                <div
                  className={`flex items-baseline justify-between gap-3 px-3.5 py-3 ${
                    difference === 0
                      ? "bg-exito-suave"
                      : difference < 0
                        ? "bg-error-suave"
                        : "bg-aviso-suave"
                  }`}
                >
                  <span
                    className={`text-sm font-semibold ${
                      difference === 0
                        ? "text-exito-texto"
                        : difference < 0
                          ? "text-error-texto"
                          : "text-aviso-texto"
                    }`}
                  >
                    {verdict.label}
                  </span>
                  <b
                    className={`cifra text-2xl font-bold tracking-tight ${
                      difference === 0
                        ? "text-exito-texto"
                        : difference < 0
                          ? "text-error-texto"
                          : "text-aviso-texto"
                    }`}
                  >
                    {difference > 0 ? "+ " : difference < 0 ? "− " : ""}
                    <Money amount={Math.abs(difference)} />
                  </b>
                </div>
              </div>

              {shift.closingNotes ? (
                <div className="mt-2 rounded-campo bg-superficie-2 px-3.5 py-3 text-[13.5px] text-tenue border border-borde">
                  <b className="font-semibold text-texto">Qué pasó:</b>{" "}
                  {shift.closingNotes}
                </div>
              ) : null}
            </Section>
          ) : null}

          <Section
            title="Arqueo del turno"
            description="La cuenta acumulada de lo que entró y salió según el tipo de cobro."
          >
            {summary ? (
              <ShiftSummary summary={summary} />
            ) : (
              <div className="space-y-2" role="status" aria-live="polite">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-11 animate-pulse rounded-campo bg-superficie-2"
                  />
                ))}
                <span className="sr-only">Cargando el arqueo…</span>
              </div>
            )}
          </Section>
        </div>

        {/* Columna Derecha: Libro de la Gaveta */}
        <div className="space-y-4">
          <Section
            title="El libro de la gaveta"
            description="Cada entrada y cada salida del turno, en orden, con el saldo después de cada una."
            flush
          >
            {movements ? (
              <MovementBook movements={movements} />
            ) : (
              <div className="space-y-2 p-3" role="status" aria-live="polite">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-9 animate-pulse rounded-campo bg-superficie-2"
                  />
                ))}
                <span className="sr-only">Cargando el libro…</span>
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
};

export default CashShiftDetailView;
