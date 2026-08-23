"use client";

import React from "react";
import {
  fetchIncomeStatement,
  type IncomeStatement,
  type StatementLine,
} from "@nicore/data";
import { AlertTriangle, TrendingUp } from "lucide-react";

import type { TabProps } from "@/components/contabilidad/tab-props";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import {
  formatDate,
  formatMoney,
  formatPercent,
} from "@/lib/accounting-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el estado.";

/**
 * Una fila del estado, con su comparación y su peso sobre la venta.
 *
 * `shareOfRevenue` es la columna que convierte un estado de resultados en una
 * herramienta: "el flete se lleva el 8 % de lo que vendo" se puede decidir; "el
 * flete fueron 19 800 córdobas" no, hasta que se compara con algo.
 */
const Row = ({
  line,
  compare,
  emphasis,
}: {
  line: StatementLine;
  compare: boolean;
  emphasis?: boolean;
}) => (
  <tr className={emphasis ? "bg-superficie-2" : ""}>
    <td className="px-4 py-2">
      <span className="flex items-baseline gap-2">
        {line.accountCode ? (
          <span className="cifra shrink-0 text-xs text-tenue">
            {line.accountCode}
          </span>
        ) : null}
        <span
          className={`truncate ${emphasis ? "font-semibold text-texto" : "text-texto"}`}
        >
          {line.accountCode
            ? line.label.slice(line.accountCode.length + 1)
            : line.label}
        </span>
      </span>
    </td>
    <td
      className={`cifra px-3 py-2 text-right ${
        emphasis ? "font-bold text-texto" : "font-medium text-texto"
      }`}
    >
      {formatMoney(line.amount)}
    </td>
    <td className="cifra px-3 py-2 text-right text-xs text-tenue">
      {line.shareOfRevenue === null ? "—" : formatPercent(line.shareOfRevenue)}
    </td>
    {compare ? (
      <>
        <td className="cifra px-3 py-2 text-right text-tenue">
          {line.previousAmount === null ? "—" : formatMoney(line.previousAmount)}
        </td>
        <td className="cifra px-4 py-2 text-right text-xs text-tenue">
          {formatPercent(line.change, true)}
        </td>
      </>
    ) : null}
  </tr>
);

/**
 * El estado de resultados.
 *
 * **Cinco cifras en el orden en el que se leen**, y el margen bruto aparte de
 * la lista de cuentas: es la cifra que decide precios, y hundida entre veinte
 * líneas de gastos no se ve.
 *
 * **Va contra el rango anterior del mismo largo.** Una utilidad suelta no dice
 * nada; "30 000 en agosto" solo significa algo al lado de julio. Es la misma
 * regla que en la pantalla de gastos.
 *
 * **Si falta contabilizar algo, lo dice arriba.** Presentar una utilidad con
 * doscientas ventas fuera del libro y no avisar es enseñar un número falso con
 * cara de exacto.
 */
const IncomeStatementTab = ({ storeUuid, from, to }: TabProps) => {
  const [compare, setCompare] = React.useState<boolean>(true);
  const [includeDrafts, setIncludeDrafts] = React.useState<boolean>(false);
  const [view, setView] = React.useState<IncomeStatement | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  // `isLoading` se deriva, no se escribe: ver la nota del balance de
  // comprobacion.
  const filterKey = [from, to, compare, includeDrafts].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchIncomeStatement({ storeUuid, from, to, compare, includeDrafts })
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
  }, [storeUuid, filterKey, from, to, compare, includeDrafts]);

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
            <b className="font-semibold">Este estado no está completo.</b> Hay{" "}
            {view.pendingCount}{" "}
            {view.pendingCount === 1 ? "operación" : "operaciones"} del rango sin
            contabilizar, así que las cifras de abajo se van a mover cuando se
            contabilicen. Andá al resumen y contabilizá antes de entregar esto.
          </span>
        </p>
      ) : null}

      {/* ─── Las cinco cifras ─────────────────────────────────────────────── */}

      {view ? (
        <Card className="p-4">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
            Del {formatDate(from)} al {formatDate(to)}
          </p>

          <ul className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              {
                label: "Venta neta",
                amount: view.netRevenue,
                hint:
                  view.returns > 0
                    ? `menos C$ ${formatMoney(view.returns)} de devoluciones`
                    : "sin devoluciones",
              },
              {
                label: "Costo de la mercadería",
                amount: view.costOfGoods,
                hint:
                  view.costOfGoods < 0
                    ? "en negativo: entró más inventario del que salió vendido"
                    : "lo que costó lo que se vendió",
                negative: true,
              },
              {
                label: "Margen bruto",
                amount: view.grossProfit,
                hint: `${formatPercent(view.grossMargin)} de la venta`,
                strong: true,
              },
              {
                label: "Gastos de operación",
                amount: view.operatingExpenses,
                hint: "lo que cuesta tener abierto, sin contar la mercadería",
                negative: true,
              },
              {
                label: "Utilidad",
                amount: view.netResult,
                hint: `${formatPercent(view.netMargin)} de la venta`,
                strong: true,
              },
            ].map((item) => (
              <li
                key={item.label}
                className={`rounded-campo border p-3 ${
                  item.strong
                    ? "border-violeta/40 bg-violeta-suave/40"
                    : "border-borde bg-superficie-2"
                }`}
              >
                <p className="text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                  {item.label}
                </p>
                <b
                  className={`cifra mt-1 block text-xl font-bold ${
                    item.amount < 0
                      ? "text-error"
                      : item.negative
                        ? "text-texto"
                        : "text-texto"
                  }`}
                >
                  <Money amount={item.amount} />
                </b>
                <span className="block text-[11px] text-tenue">{item.hint}</span>
              </li>
            ))}
          </ul>

          {/*
            Un margen por encima del 100 % no es un error de cálculo, pero
            impreso a secas parece uno. Pasa cuando los ajustes de inventario
            del rango entran por más de lo que salió vendido: el costo del
            período queda en negativo y el margen se dispara. Se dice, en vez
            de dejar al dueño mirando un 147 % sin explicación.
          */}
          {view.costOfGoods < 0 ? (
            <p className="mt-3 flex gap-2 rounded-campo bg-aviso/10 px-3 py-2.5 text-[12.5px] text-texto">
              <AlertTriangle
                size={15}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-aviso"
              />
              <span>
                <b className="font-semibold">
                  El costo del rango salió en negativo.
                </b>{" "}
                En este rango entró más mercadería por ajustes de inventario de
                la que salió vendida, así que el costo suma en vez de restar y
                el margen pasa del 100 %. No es un error de cuentas: es que un
                ajuste grande cae dentro del rango. Se ve cuál en{" "}
                <b className="font-semibold">Libro diario</b>, filtrando por{" "}
                <b className="font-semibold">Inventario</b>.
              </span>
            </p>
          ) : null}

          {compare && view.previousNetResult !== null ? (
            <p className="mt-3 border-t border-borde pt-3 text-xs text-tenue">
              En el rango anterior del mismo largo, la utilidad fue de{" "}
              <b className="cifra font-semibold text-texto">
                <Money amount={view.previousNetResult} />
              </b>
              {view.resultChange !== null ? (
                <>
                  {" "}
                  ·{" "}
                  <b
                    className={`cifra font-semibold ${
                      view.resultChange >= 0 ? "text-exito" : "text-error"
                    }`}
                  >
                    {formatPercent(view.resultChange, true)}
                  </b>
                </>
              ) : null}
            </p>
          ) : null}
        </Card>
      ) : null}

      {/* ─── El detalle por cuenta ────────────────────────────────────────── */}

      <Section
        title="Cuenta por cuenta"
        description="Cuánto pone o se lleva cada cuenta, y cuánto pesa sobre la venta neta."
        aside={
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                label: "Comparar",
                value: compare,
                set: setCompare,
                hint: "Contra el mismo largo de rango anterior",
              },
              {
                label: "Borradores",
                value: includeDrafts,
                set: setIncludeDrafts,
                hint: "Para ver qué pasaría al contabilizarlos",
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={item.value}
                title={item.hint}
                onClick={() => item.set(!item.value)}
                className={`h-10 rounded-campo border px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  item.value
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        }
        flush
      >
        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {view &&
          view.revenueLines.length === 0 &&
          view.costLines.length === 0 &&
          view.expenseLines.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No hay nada contabilizado en este rango"
              description="Contabilizá la operación desde el resumen y el estado se llena."
            />
          ) : view ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-sm">
                <caption className="sr-only">
                  Estado de resultados por cuenta
                </caption>
                <thead className="border-b border-borde">
                  <tr>
                    <th className="px-4 py-2 text-left text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      Cuenta
                    </th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      Importe
                    </th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      % venta
                    </th>
                    {compare ? (
                      <>
                        <th className="px-3 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                          Anterior
                        </th>
                        <th className="px-4 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                          Cambio
                        </th>
                      </>
                    ) : null}
                  </tr>
                </thead>

                {[
                  { title: "Ingresos", lines: view.revenueLines },
                  { title: "Costo de ventas", lines: view.costLines },
                  { title: "Gastos de operación", lines: view.expenseLines },
                ]
                  .filter((block) => block.lines.length > 0)
                  .map((block) => (
                    <tbody
                      key={block.title}
                      className="divide-y divide-borde border-b border-borde"
                    >
                      <tr className="bg-superficie-2">
                        <td
                          colSpan={compare ? 5 : 3}
                          className="px-4 py-1.5 text-[11px] font-bold tracking-[0.08em] text-tenue uppercase"
                        >
                          {block.title}
                        </td>
                      </tr>
                      {block.lines.map((line) => (
                        <Row
                          key={line.accountUuid ?? line.label}
                          line={line}
                          compare={compare}
                        />
                      ))}
                    </tbody>
                  ))}
              </table>
            </div>
          ) : null}
        </div>
      </Section>
    </div>
  );
};

export default IncomeStatementTab;
