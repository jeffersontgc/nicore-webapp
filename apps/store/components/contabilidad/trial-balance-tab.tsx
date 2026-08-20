"use client";

import React from "react";
import { fetchTrialBalance, type TrialBalance } from "@nicore/data";
import { Scale } from "lucide-react";

import type { TabProps } from "@/components/contabilidad/tab-props";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import {
  ACCOUNT_TYPE,
  formatColumn,
  formatDate,
  formatMoney,
  indentFor,
} from "@/lib/accounting-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el balance.";

/**
 * El balance de comprobación.
 *
 * **Tiene una sola pregunta: ¿cuadra?** Todo lo demás es el detalle para
 * encontrar dónde se rompió. Por eso la respuesta va arriba, grande, y en el
 * único sitio de esta pantalla donde el rojo significa "algo está roto" y no
 * "revisá esto".
 *
 * **Dos parejas de columnas, y las dos tienen que cuadrar.** Los movimientos del
 * rango por un lado y los saldos finales por otro: los movimientos pueden
 * cuadrar y los saldos no, si el saldo de apertura venía torcido. Enseñar solo
 * una pareja es dar por buena la mitad de la comprobación.
 *
 * **Una cuenta de activo con saldo acreedor se presenta en el haber.** No se
 * netea contra el debe: es la anomalía que un contador viene a buscar aquí —una
 * caja en descubierto, un proveedor con saldo a favor— y netearla la esconde.
 */
const TrialBalanceTab = ({ storeUuid, from, to }: TabProps) => {
  const [includeEmpty, setIncludeEmpty] = React.useState<boolean>(false);
  const [includeDrafts, setIncludeDrafts] = React.useState<boolean>(false);
  const [view, setView] = React.useState<TrialBalance | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  // `isLoading` se deriva de comparar la clave del filtro con la de lo ultimo
  // que llego. Encenderlo con `setState` desde el cuerpo del efecto encadena un
  // render de mas por cada cambio de filtro, y React 19 lo senala.
  const filterKey = [from, to, includeEmpty, includeDrafts].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchTrialBalance({
      storeUuid,
      from,
      to,
      includeEmpty,
      includeDrafts,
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
  }, [storeUuid, filterKey, from, to, includeEmpty, includeDrafts]);

  return (
    <div className="space-y-4">
      {loadError ? <ErrorNote message={loadError} /> : null}

      {/* ─── La respuesta ─────────────────────────────────────────────────── */}

      {view ? (
        <Card
          className={`px-4 py-4 ${
            view.isBalanced ? "border-exito/40 bg-exito/5" : "border-error bg-error/5"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                <Scale size={14} aria-hidden="true" />
                El libro
              </p>
              <b
                className={`block text-2xl font-bold tracking-tight ${
                  view.isBalanced ? "text-exito" : "text-error"
                }`}
              >
                {view.isBalanced ? "Cuadra" : "No cuadra"}
              </b>
              <p className="mt-0.5 text-xs text-tenue">
                {view.isBalanced
                  ? `${view.accountCount} cuentas con movimiento, del ${formatDate(from)} al ${formatDate(to)}.`
                  : "Un balance descuadrado no es un dato: es algo roto. Revisá los asientos del rango."}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
              <dt className="text-tenue">Movimientos, debe</dt>
              <dd className="cifra text-right font-semibold text-texto">
                {formatMoney(view.totalDebit)}
              </dd>
              <dt className="text-tenue">Movimientos, haber</dt>
              <dd className="cifra text-right font-semibold text-texto">
                {formatMoney(view.totalCredit)}
              </dd>
              <dt
                className={
                  Math.abs(view.difference) < 0.005 ? "text-tenue" : "text-error"
                }
              >
                Diferencia
              </dt>
              <dd
                className={`cifra text-right font-semibold ${
                  Math.abs(view.difference) < 0.005
                    ? "text-texto"
                    : "text-error"
                }`}
              >
                {formatMoney(view.difference)}
              </dd>

              <dt className="mt-1 text-tenue">Saldos, debe</dt>
              <dd className="cifra mt-1 text-right font-semibold text-texto">
                {formatMoney(view.totalDebitBalance)}
              </dd>
              <dt className="text-tenue">Saldos, haber</dt>
              <dd className="cifra text-right font-semibold text-texto">
                {formatMoney(view.totalCreditBalance)}
              </dd>
              <dt
                className={
                  Math.abs(view.balanceDifference) < 0.005
                    ? "text-tenue"
                    : "text-error"
                }
              >
                Diferencia
              </dt>
              <dd
                className={`cifra text-right font-semibold ${
                  Math.abs(view.balanceDifference) < 0.005
                    ? "text-texto"
                    : "text-error"
                }`}
              >
                {formatMoney(view.balanceDifference)}
              </dd>
            </dl>
          </div>
        </Card>
      ) : null}

      <Section
        title="Balanza de sumas y saldos"
        description="Lo que se movió en el rango y con qué saldo quedó cada cuenta."
        aside={
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                label: "Cuentas en cero",
                value: includeEmpty,
                set: setIncludeEmpty,
                hint: "Para entregar el plan completo",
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
          {view && view.rows.length === 0 ? (
            <EmptyState
              icon={Scale}
              title="No hay movimientos en este rango"
              description="Contabilizá la operación y la balanza se llena."
            />
          ) : view ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] text-sm">
                <caption className="sr-only">
                  Balanza de comprobación: apertura, movimientos y saldo por
                  cuenta
                </caption>
                <thead className="border-b border-borde">
                  <tr>
                    <th className="px-4 py-2 text-left text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      Cuenta
                    </th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      Apertura
                    </th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      Debe
                    </th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      Haber
                    </th>
                    <th className="px-4 py-2 text-right text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                      Saldo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde">
                  {view.rows.map((row) => (
                    <tr
                      key={row.accountUuid}
                      className={row.isControl ? "bg-superficie-2" : ""}
                    >
                      <td className="px-4 py-2">
                        <span
                          className="flex items-baseline gap-2"
                          style={{ paddingLeft: indentFor(row.depth) }}
                        >
                          <span className="cifra shrink-0 text-xs text-tenue">
                            {row.accountCode}
                          </span>
                          <span
                            className={`truncate ${
                              row.isControl
                                ? "font-semibold text-texto"
                                : "text-texto"
                            }`}
                          >
                            {row.accountName}
                          </span>
                          {row.depth === 0 ? (
                            <span className="shrink-0 text-[10px] text-tenue">
                              {ACCOUNT_TYPE[row.accountType].short}
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td className="cifra px-3 py-2 text-right text-tenue">
                        {formatColumn(row.openingBalance)}
                      </td>
                      <td className="cifra px-3 py-2 text-right text-texto">
                        {formatColumn(row.debit)}
                      </td>
                      <td className="cifra px-3 py-2 text-right text-texto">
                        {formatColumn(row.credit)}
                      </td>
                      <td
                        className={`cifra px-4 py-2 text-right font-semibold ${
                          row.balance < 0 ? "text-error" : "text-texto"
                        }`}
                      >
                        {formatMoney(row.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-borde bg-superficie-2">
                    <td className="px-4 py-2.5 text-xs font-semibold text-tenue uppercase">
                      Totales de las cuentas de detalle
                    </td>
                    <td />
                    <td className="cifra px-3 py-2.5 text-right font-bold text-texto">
                      {formatMoney(view.totalDebit)}
                    </td>
                    <td className="cifra px-3 py-2.5 text-right font-bold text-texto">
                      {formatMoney(view.totalCredit)}
                    </td>
                    <td className="cifra px-4 py-2.5 text-right text-xs text-tenue">
                      {formatMoney(view.totalDebitBalance)} /{" "}
                      {formatMoney(view.totalCreditBalance)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : null}
        </div>

        <p className="border-t border-borde px-4 py-2.5 text-xs text-tenue">
          Los totales suman <b className="font-semibold text-texto">solo las
          cuentas de detalle</b>. Sumar también las de control —las que están en
          gris— contaría cada importe dos veces y la balanza diría que no cuadra
          aunque estuviera perfecta.
        </p>
      </Section>
    </div>
  );
};

export default TrialBalanceTab;
