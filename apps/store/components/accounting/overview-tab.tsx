"use client";

import React from "react";
import {
  fetchAccountingPending,
  type PendingSource,
} from "@nicore/data";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  HandCoins,
  Landmark,
  Package,
  Receipt,
  Scale,
} from "lucide-react";

import PostingDialog from "@/components/accounting/posting-dialog";
import type { TabProps } from "@/components/accounting/tab-props";
import Button from "@/components/ui/button";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import StatusChip from "@/components/ui/status-chip";
import {
  balanceState,
  formatMoney,
  formatShortDate,
  PERIOD_STATUS,
  SOURCE_TYPE,
} from "@/lib/accounting-labels";

/**
 * El resumen: si el libro está al día y si cuadra.
 *
 * **Las dos preguntas van juntas y en ese orden.** Un balance cuadrado con
 * doscientas ventas sin contabilizar cuadra por casualidad —los asientos que
 * hay están bien, pero faltan—, así que enseñar "cuadra" sin enseñar "faltan
 * doscientas" es tranquilizar sin motivo. Por eso el aviso de pendientes va
 * arriba del cuadre y con su botón al lado.
 *
 * **Las cifras de abajo son las del período, no del rango.** El estado de
 * resultados y el balance general aceptan el rango que se elija; el resumen
 * habla siempre del período contable en curso, que es lo que se cierra y lo que
 * se declara.
 */
const OverviewTab = ({ storeUuid, from, to, overview, reload }: TabProps) => {
  const [pending, setPending] = React.useState<PendingSource[]>([]);
  const [isPosting, setIsPosting] = React.useState<boolean>(false);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  React.useEffect((): (() => void) => {
    let alive = true;
    // Sin rango: el aviso tiene que contar **todo** lo que falta, no solo lo
    // del mes que se está mirando. Una venta de marzo sin contabilizar
    // descuadra el balance de hoy igual que una de ayer.
    void fetchAccountingPending({ storeUuid })
      .then((loaded) => {
        if (alive) setPending(loaded);
      })
      .catch(() => undefined);

    return (): void => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  if (!overview) return null;

  const cuadre = balanceState(overview.outOfBalance);
  const pendingCount = pending.reduce((sum, item) => sum + item.count, 0);
  const pendingAmount = pending.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-4">
      {/* ─── El aviso ─────────────────────────────────────────────────────── */}

      {pendingCount > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-aviso/40 bg-aviso-suave px-4 py-3.5"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-texto">
              <AlertTriangle size={16} aria-hidden="true" className="text-aviso-texto" />
              Faltan {pendingCount}{" "}
              {pendingCount === 1 ? "operación" : "operaciones"} por contabilizar
            </p>
            <p className="mt-0.5 text-xs text-tenue">
              Son C$ {formatMoney(pendingAmount)} que todavía no están en el
              libro. Mientras falten, ningún estado financiero está completo.
            </p>
          </div>
          <Button size="md" onClick={() => setIsPosting(true)}>
            Contabilizar
          </Button>
        </div>
      ) : (
        <p className="flex items-center gap-2 rounded-tarjeta border border-exito/30 bg-exito-suave px-4 py-3 text-sm font-medium text-exito-texto">
          <CheckCircle2 size={16} aria-hidden="true" />
          El libro está al día: no hay ninguna operación sin contabilizar.
        </p>
      )}

      {overview.draftCount > 0 ? (
        <p className="rounded-tarjeta border border-aviso/40 bg-aviso-suave px-4 py-3 text-sm text-texto">
          Hay{" "}
          <b className="cifra font-semibold">{overview.draftCount}</b>{" "}
          {overview.draftCount === 1 ? "asiento" : "asientos"} en borrador.
          Todavía no están en el balance, y un período no se cierra con
          borradores dentro.
        </p>
      ) : null}

      {overview.unclassifiedCount > 0 ? (
        <p className="rounded-tarjeta border border-borde bg-superficie-2 px-4 py-3 text-sm text-texto">
          Quedaron{" "}
          <b className="cifra font-semibold">
            C$ {formatMoney(Math.abs(overview.unclassifiedAmount))}
          </b>{" "}
          en <b>partidas por clasificar</b>: entradas y salidas de gaveta sin
          motivo registrado. El sistema no puede saber si fue el dueño
          llevándose plata o un depósito al banco, así que las dejó en una
          cuenta de paso. Reclasificalas con un asiento manual.
        </p>
      ) : null}

      {/* ─── El período y el cuadre ───────────────────────────────────────── */}

      <StatGrid columns={4}>
        <StatCard
          bare
          label="Período en curso"
          isText
          value={overview.periodName ?? "—"}
          hint={
            overview.periodStatus
              ? PERIOD_STATUS[overview.periodStatus].hint
              : undefined
          }
          tone={overview.periodStatus === "OPEN" ? "success" : "neutral"}
        />
        <StatCard
          bare
          label="El libro cuadra"
          value={
            <span className={cuadre.tone === "exito" ? "text-exito-texto" : "text-error-texto"}>
              {cuadre.tone === "exito" ? "Sí" : "No"}
            </span>
          }
          tone={cuadre.tone === "exito" ? "success" : "danger"}
          hint={
            cuadre.tone === "exito"
              ? `C$ ${formatMoney(overview.totalDebit)} de cargos y otro tanto de abonos`
              : cuadre.label
          }
          icon={Scale}
        />
        <StatCard
          bare
          label="Utilidad del período"
          value={<Money amount={overview.result} compact />}
          tone={overview.result >= 0 ? "success" : "danger"}
          hint={`Vendido C$ ${formatMoney(overview.revenue)}`}
        />
        <StatCard
          bare
          label="Impuesto neto"
          value={<Money amount={overview.taxDue} compact />}
          tone={overview.taxDue > 0 ? "warning" : "neutral"}
          hint={
            overview.taxDue > 0
              ? "Es lo que se le debe al fisco"
              : "Hay más impuesto pagado que cobrado"
          }
          icon={Receipt}
        />
      </StatGrid>

      {/* ─── Los saldos que importan ──────────────────────────────────────── */}

      <Section
        title="Dónde está la plata"
        description="Los saldos acumulados hasta la fecha de corte del rango."
      >
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              label: "Caja",
              amount: overview.cashBalance,
              icon: Banknote,
              hint: "El efectivo de la gaveta",
            },
            {
              label: "Bancos",
              amount: overview.bankBalance,
              icon: Landmark,
              hint: "Tarjetas y transferencias",
            },
            {
              label: "Fiado por cobrar",
              amount: overview.receivable,
              icon: HandCoins,
              hint: "Debe cuadrar con la cartera",
            },
            {
              label: "Inventario",
              amount: overview.inventory,
              icon: Package,
              hint: "La mercadería al costo",
            },
            {
              label: "Deuda a proveedores",
              amount: overview.payable,
              icon: Receipt,
              hint: "Facturas sin pagar",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.label}
                className="rounded-campo border border-borde bg-superficie-2 p-3"
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-tenue uppercase">
                  <Icon size={13} aria-hidden="true" />
                  {item.label}
                </span>
                <b
                  className={`cifra mt-1 block text-lg font-bold ${
                    item.amount < 0 ? "text-error-texto" : "text-texto"
                  }`}
                >
                  <Money amount={item.amount} />
                </b>
                <span className="block text-[11px] text-tenue">{item.hint}</span>
              </li>
            );
          })}
        </ul>

        {overview.cashBalance < 0 ? (
          <p className="mt-3 rounded-campo bg-aviso-suave px-3 py-2.5 text-xs text-aviso-texto">
            La caja tiene saldo negativo, que en contabilidad no debería pasar:
            significa que salió más plata de la que entró según el libro. Casi
            siempre es que falta contabilizar entradas, o que un retiro se
            registró dos veces.
          </p>
        ) : null}
      </Section>

      {/* ─── El resultado, desglosado ─────────────────────────────────────── */}

      <Section
        title="Cómo se llegó a la utilidad"
        description={`Del ${formatShortDate(from)} al ${formatShortDate(to)}, con lo contabilizado.`}
      >
        {(() => {
          /*
           * Cada línea muestra **lo que aporta al resultado, con su signo**, y
           * no su importe a secas.
           *
           * Antes se enseñaba «Ventas 165,657 · Costo 79,206 · Gastos −5,859 ·
           * Utilidad 239,003» y no había forma de llegar del uno al otro
           * sumando: el costo se pintaba en rojo con su valor absoluto, y el
           * lector restaba lo que en realidad se estaba sumando. Pasa cuando
           * los ajustes de inventario superan a lo vendido y el costo del
           * período sale **negativo**, que es raro pero legítimo.
           *
           * Con el aporte firmado, la columna se suma a ojo y da la utilidad.
           */
          const aportes = [
            {
              label: "Ventas",
              hint: "Lo facturado, sin impuesto",
              value: overview.revenue,
            },
            {
              label: "Costo de la mercadería",
              hint:
                overview.costOfGoods < 0
                  ? "Suma en vez de restar: los ajustes de inventario entraron por más de lo que salió vendido"
                  : "Lo que costó lo que se vendió",
              value: -overview.costOfGoods,
            },
            {
              label: "Gastos de operación",
              hint: "Lo que cuesta tener abierto",
              value: -overview.expenses,
            },
          ];
          const suma = aportes.reduce((a, r) => a + r.value, 0);
          /* Si la suma no da el resultado, hay un término que no se está
             enseñando —otros ingresos, por ejemplo—: se dice, en vez de
             presentar una columna que no cuadra. */
          const resto = overview.result - suma;

          return (
            <ul className="space-y-2">
              {aportes.map((row) => (
                <li
                  key={row.label}
                  className="flex items-baseline justify-between gap-3 border-b border-borde pb-2 last:border-0"
                >
                  <span className="min-w-0">
                    <span className="block text-sm text-texto">{row.label}</span>
                    <span className="block text-[12px] text-tenue">{row.hint}</span>
                  </span>
                  <b
                    className={`cifra shrink-0 font-semibold tabular-nums ${
                      row.value < 0 ? "text-error-texto" : "text-texto"
                    }`}
                  >
                    {row.value < 0 ? "−" : "+"} <Money amount={Math.abs(row.value)} />
                  </b>
                </li>
              ))}

              {Math.abs(resto) > 0.005 ? (
                <li className="flex items-baseline justify-between gap-3 border-b border-borde pb-2">
                  <span className="min-w-0">
                    <span className="block text-sm text-texto">Otros ingresos</span>
                    <span className="block text-[12px] text-tenue">
                      Lo que entró sin ser una venta: sobrantes de caja y
                      similares
                    </span>
                  </span>
                  <b className="cifra shrink-0 font-semibold tabular-nums text-texto">
                    {resto < 0 ? "−" : "+"} <Money amount={Math.abs(resto)} />
                  </b>
                </li>
              ) : null}

              <li className="flex items-baseline justify-between gap-3 rounded-campo bg-superficie-2 px-3 py-2.5">
                <b className="text-sm font-semibold text-texto">Utilidad</b>
                <b
                  className={`cifra text-lg font-bold tabular-nums ${
                    overview.result >= 0 ? "text-exito-texto" : "text-error-texto"
                  }`}
                >
                  <Money amount={overview.result} />
                </b>
              </li>
            </ul>
          );
        })()}
      </Section>

      {/* ─── Lo que falta, por origen ─────────────────────────────────────── */}

      {pending.length > 0 ? (
        <Section
          title="Qué falta contabilizar"
          description="Todo el histórico, no solo el rango: una venta vieja sin asentar descuadra el balance de hoy igual."
          aside={
            <Button size="md" variant="secondary" onClick={() => setIsPosting(true)}>
              Contabilizar
            </Button>
          }
        >
          <ul className="divide-y divide-borde">
            {pending.map((item) => (
              <li
                key={item.sourceType}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <span className="min-w-0">
                  <b className="block text-sm font-medium text-texto">
                    {SOURCE_TYPE[item.sourceType] ?? item.label}
                  </b>
                  {item.oldestDate ? (
                    <span className="block text-xs text-tenue">
                      la más vieja, del {formatShortDate(item.oldestDate)}
                    </span>
                  ) : null}
                </span>
                <span className="flex shrink-0 items-baseline gap-3">
                  <StatusChip tone="aviso" label={`${item.count}`} />
                  <b className="cifra text-sm font-semibold text-texto">
                    <Money amount={item.amount} />
                  </b>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {isPosting ? (
        <PostingDialog
          storeUuid={storeUuid}
          // El barrido va sobre el histórico entero, igual que el aviso: es la
          // única forma de que el balance quede completo de una vez.
          from="2000-01-01"
          to={to}
          pending={pending}
          onClose={() => setIsPosting(false)}
          onDone={() => {
            setReloadToken((token) => token + 1);
            reload();
          }}
        />
      ) : null}
    </div>
  );
};

export default OverviewTab;
