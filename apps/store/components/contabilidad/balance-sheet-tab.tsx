"use client";

import React from "react";
import {
  fetchBalanceSheet,
  type BalanceSheet,
  type StatementLine,
} from "@nicore/data";
import { AlertTriangle, FileSpreadsheet } from "lucide-react";

import type { TabProps } from "@/components/contabilidad/tab-props";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import { formatDate, formatMoney } from "@/lib/accounting-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el balance.";

/** Un bloque del balance: activo, pasivo o patrimonio. */
const Block = ({
  title,
  lines,
  total,
  totalLabel,
}: {
  title: string;
  lines: StatementLine[];
  total: number;
  totalLabel: string;
}) => (
  <div className="rounded-tarjeta border border-borde">
    <div className="border-b border-borde bg-superficie-2 px-4 py-2">
      <h4 className="text-[11px] font-bold tracking-[0.08em] text-tenue uppercase">
        {title}
      </h4>
    </div>

    {lines.length === 0 ? (
      <p className="px-4 py-4 text-sm text-tenue">Sin saldos.</p>
    ) : (
      <ul className="divide-y divide-borde">
        {lines.map((line) => (
          <li
            key={line.accountUuid ?? line.label}
            className="flex items-baseline justify-between gap-3 px-4 py-2 text-sm"
          >
            <span className="flex min-w-0 items-baseline gap-2">
              {line.accountCode ? (
                <span className="cifra shrink-0 text-xs text-tenue">
                  {line.accountCode}
                </span>
              ) : null}
              <span
                className={`truncate ${
                  line.isTotal ? "font-semibold text-violeta-texto" : "text-texto"
                }`}
              >
                {line.accountCode
                  ? line.label.slice(line.accountCode.length + 1)
                  : line.label}
              </span>
            </span>
            <b
              className={`cifra shrink-0 font-medium ${
                line.amount < 0 ? "text-error" : "text-texto"
              }`}
            >
              {formatMoney(line.amount)}
            </b>
          </li>
        ))}
      </ul>
    )}

    <div className="flex items-baseline justify-between gap-3 border-t-2 border-borde bg-superficie-2 px-4 py-2.5">
      <b className="text-xs font-semibold text-tenue uppercase">{totalLabel}</b>
      <b className="cifra text-[15px] font-bold text-texto">
        {formatMoney(total)}
      </b>
    </div>
  </div>
);

/**
 * El balance general.
 *
 * **Es a una fecha, no de un rango.** Los saldos son acumulados desde el
 * principio de la historia hasta el corte, así que solo se usa la fecha "hasta"
 * del rango de arriba. Se dice en la pantalla porque es un malentendido fácil:
 * un balance "de agosto" no existe.
 *
 * **El resultado del período sin cerrar suma al patrimonio.** Es lo que hace que
 * la ecuación cuadre antes del cierre: los ingresos y los gastos del mes en
 * curso todavía no pasaron a utilidades acumuladas, y si no se contaran, el
 * activo no igualaría al pasivo más el patrimonio. Va como una línea propia y
 * marcada, porque un contador necesita ver que está ahí.
 */
const BalanceSheetTab = ({ storeUuid, from, to }: TabProps) => {
  const [includeDrafts, setIncludeDrafts] = React.useState<boolean>(false);
  const [view, setView] = React.useState<BalanceSheet | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const filterKey = [from, to, includeDrafts].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchBalanceSheet({ storeUuid, from, to, includeDrafts })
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
  }, [storeUuid, filterKey, from, to, includeDrafts]);

  return (
    <div className="space-y-4">
      {loadError ? <ErrorNote message={loadError} /> : null}

      {view?.hasPending ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-tarjeta border border-aviso/40 bg-aviso/10 px-4 py-3 text-sm text-texto"
        >
          <AlertTriangle
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-aviso"
          />
          <span>
            <b className="font-semibold">Este balance no está completo.</b> Hay{" "}
            {view.pendingCount}{" "}
            {view.pendingCount === 1 ? "operación" : "operaciones"} sin
            contabilizar en toda la historia. Los saldos de abajo se van a mover.
          </span>
        </p>
      ) : null}

      {/* ─── La ecuación ──────────────────────────────────────────────────── */}

      {view ? (
        <Card
          className={`px-4 py-4 ${
            view.isBalanced ? "border-exito/40 bg-exito/5" : "border-error bg-error/5"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                Al {formatDate(to)}
              </p>
              <b
                className={`block text-xl font-bold tracking-tight ${
                  view.isBalanced ? "text-exito" : "text-error"
                }`}
              >
                {view.isBalanced
                  ? "Activo = Pasivo + Patrimonio"
                  : `Descuadrado en C$ ${formatMoney(Math.abs(view.difference))}`}
              </b>
              <p className="mt-0.5 max-w-md text-xs text-tenue">
                {view.isBalanced
                  ? "La ecuación contable cierra, con el resultado del período incluido en el patrimonio."
                  : "Un balance que no cuadra casi siempre es un resultado que no se llevó al patrimonio, o un asiento descuadrado."}
              </p>
            </div>

            <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-sm">
              <dt className="text-tenue">Activo</dt>
              <dd className="cifra text-right font-bold text-texto">
                {formatMoney(view.assets)}
              </dd>
              <dt className="text-tenue">Pasivo</dt>
              <dd className="cifra text-right font-semibold text-texto">
                {formatMoney(view.liabilities)}
              </dd>
              <dt className="text-tenue">Patrimonio</dt>
              <dd className="cifra text-right font-semibold text-texto">
                {formatMoney(view.equity)}
              </dd>
            </dl>
          </div>
        </Card>
      ) : null}

      <Section
        title="Balance general"
        description="Los saldos acumulados hasta la fecha de corte. Un balance es a una fecha, no de un rango: solo se usa el “hasta”."
        aside={
          <button
            type="button"
            aria-pressed={includeDrafts}
            title="Para ver qué pasaría al contabilizarlos"
            onClick={() => setIncludeDrafts((value) => !value)}
            className={`h-10 rounded-campo border px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              includeDrafts
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta"
            }`}
          >
            Borradores
          </button>
        }
      >
        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {view &&
          view.assetLines.length === 0 &&
          view.liabilityLines.length === 0 &&
          view.equityLines.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="No hay saldos todavía"
              description="Contabilizá la operación desde el resumen y el balance se llena."
            />
          ) : view ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Block
                title="Activo"
                lines={view.assetLines}
                total={view.assets}
                totalLabel="Total activo"
              />
              <div className="space-y-4">
                <Block
                  title="Pasivo"
                  lines={view.liabilityLines}
                  total={view.liabilities}
                  totalLabel="Total pasivo"
                />
                <Block
                  title="Patrimonio"
                  lines={view.equityLines}
                  total={view.equity}
                  totalLabel="Total patrimonio"
                />
                <div className="flex items-baseline justify-between gap-3 rounded-tarjeta border border-borde bg-superficie-2 px-4 py-2.5">
                  <b className="text-xs font-semibold text-tenue uppercase">
                    Pasivo + patrimonio
                  </b>
                  <b className="cifra text-[15px] font-bold text-texto">
                    {formatMoney(view.liabilities + view.equity)}
                  </b>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {view && Math.abs(view.periodResult) >= 0.005 ? (
          <p className="mt-3 rounded-campo bg-violeta-suave px-3 py-2.5 text-xs text-violeta-texto">
            El patrimonio incluye{" "}
            <b className="cifra font-semibold">
              <Money amount={view.periodResult} />
            </b>{" "}
            de <b>resultado del período abierto a esta fecha</b>: son los
            ingresos menos los gastos que todavía no pasaron a utilidades
            acumuladas. Sin esa línea el activo no igualaría al pasivo más el
            patrimonio.
            {/* Se dice "a esta fecha" y no "sin cerrar" a propósito. El asiento
                de cierre se fecha el último día del período, así que un balance
                cortado antes de ese día enseña el resultado abierto aunque el
                período ya se haya cerrado —y es correcto: a esa fecha lo
                estaba—. La primera redacción decía "sin cerrar" y se leía como
                un olvido del usuario. */}{" "}
            El asiento de cierre lleva la fecha del último día del período, así
            que esta línea desaparece en un balance cortado a partir de ahí.
          </p>
        ) : null}
      </Section>
    </div>
  );
};

export default BalanceSheetTab;
