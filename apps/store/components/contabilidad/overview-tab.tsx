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

import PostingDialog from "@/components/contabilidad/posting-dialog";
import type { TabProps } from "@/components/contabilidad/tab-props";
import Button from "@/components/ui/button";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-aviso/40 bg-aviso/10 px-4 py-3.5"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-texto">
              <AlertTriangle size={16} aria-hidden="true" className="text-aviso" />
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
        <p className="flex items-center gap-2 rounded-tarjeta border border-exito/30 bg-exito/10 px-4 py-3 text-sm font-medium text-exito">
          <CheckCircle2 size={16} aria-hidden="true" />
          El libro está al día: no hay ninguna operación sin contabilizar.
        </p>
      )}

      {overview.draftCount > 0 ? (
        <p className="rounded-tarjeta border border-aviso/40 bg-aviso/10 px-4 py-3 text-sm text-texto">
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Período en curso"
          value={
            <span className="text-lg">{overview.periodName ?? "—"}</span>
          }
          hint={
            overview.periodStatus
              ? PERIOD_STATUS[overview.periodStatus].hint
              : undefined
          }
          tone={overview.periodStatus === "OPEN" ? "success" : "neutral"}
        />
        <StatCard
          label="El libro cuadra"
          value={
            <span className={cuadre.tone === "exito" ? "text-exito" : "text-error"}>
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
          label="Utilidad del período"
          value={<Money amount={overview.result} compact />}
          tone={overview.result >= 0 ? "success" : "danger"}
          hint={`Vendido C$ ${formatMoney(overview.revenue)}`}
        />
        <StatCard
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
      </div>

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
                    item.amount < 0 ? "text-error" : "text-texto"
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
          <p className="mt-3 rounded-campo bg-aviso/10 px-3 py-2.5 text-xs text-aviso">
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
        <ul className="space-y-2">
          {[
            { label: "Ventas", amount: overview.revenue, sign: 1 },
            { label: "Costo de la mercadería", amount: -overview.costOfGoods, sign: -1 },
            { label: "Gastos de operación", amount: -overview.expenses, sign: -1 },
          ].map((row) => (
            <li
              key={row.label}
              className="flex items-baseline justify-between gap-3 border-b border-borde pb-2 text-sm last:border-0"
            >
              <span className="text-tenue">{row.label}</span>
              <b
                className={`cifra font-semibold ${
                  row.sign < 0 ? "text-error" : "text-texto"
                }`}
              >
                <Money amount={row.amount} />
              </b>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 rounded-campo bg-superficie-2 px-3 py-2.5">
            <b className="text-sm font-semibold text-texto">Utilidad</b>
            <b
              className={`cifra text-lg font-bold ${
                overview.result >= 0 ? "text-exito" : "text-error"
              }`}
            >
              <Money amount={overview.result} />
            </b>
          </li>
        </ul>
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
