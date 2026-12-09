"use client";

import React from "react";
import {
  activateAccounting,
  fetchAccountingOverview,
  type AccountingOverview,
} from "@nicore/data";
import { DateRangeField } from "@nicore/ui";
import {
  BookOpen,
  Building2,
  CalendarRange,
  FileSpreadsheet,
  Landmark,
  LayoutList,
  ListTree,
  Scale,
  TrendingUp,
} from "lucide-react";

import BalanceSheetTab from "@/components/accounting/balance-sheet-tab";
import BanksTab from "@/components/accounting/banks-tab";
import ChartTab from "@/components/accounting/chart-tab";
import IncomeStatementTab from "@/components/accounting/income-statement-tab";
import JournalTab from "@/components/accounting/journal-tab";
import LedgerTab from "@/components/accounting/ledger-tab";
import OverviewTab from "@/components/accounting/overview-tab";
import PeriodsTab from "@/components/accounting/periods-tab";
import RefreshAccountsButton from "@/components/accounting/refresh-accounts-button";
import TrialBalanceTab from "@/components/accounting/trial-balance-tab";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import { useStoreToday } from "@/hooks/use-store-today";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type TabKey =
  | "resumen"
  | "diario"
  | "mayor"
  | "comprobacion"
  | "resultados"
  | "balance"
  | "cuentas"
  | "bancos"
  | "periodos";

/**
 * Las nueve secciones, en el orden en que se usan.
 *
 * Primero el estado —¿está al día, cuadra?—, después los dos libros, después
 * los tres informes que se entregan, y al final lo que se configura y se
 * cierra. Es el recorrido de un contador: mirar, revisar, presentar, cerrar.
 */
/**
 * Las nueve secciones, **en tres grupos**.
 *
 * Nueve fichas iguales en fila no dicen nada: el dueño tiene que leerlas todas
 * para encontrar la que busca, y las últimas se salen de la pantalla sin que se
 * note que hay más. Agrupadas contestan solas a qué vino cada quien —«cómo voy»
 * casi siempre, «los libros» cuando hay que rastrear un número, «ajustes» una
 * vez al mes—, y el orden deja primero lo que más se abre.
 */
const GRUPOS: Array<{
  titulo: string;
  ayuda: string;
  tabs: Array<{
    key: TabKey;
    label: string;
    /** Qué contesta esta sección, en una línea. Se ve al pasar y en lectores. */
    ayuda: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }>;
}> = [
  {
    titulo: "Cómo va el negocio",
    ayuda: "Los números que se miran para decidir",
    tabs: [
      {
        key: "resumen",
        label: "Resumen",
        ayuda: "Todo de un vistazo: si cuadra, cuánto se ganó y dónde está la plata",
        icon: LayoutList,
      },
      {
        key: "resultados",
        label: "Resultados",
        ayuda: "Cuánto se vendió, cuánto costó y qué quedó, contra el rango anterior",
        icon: TrendingUp,
      },
      {
        key: "balance",
        label: "Balance general",
        ayuda: "Qué tiene el negocio y a quién se lo debe, a una fecha",
        icon: FileSpreadsheet,
      },
    ],
  },
  {
    titulo: "Los libros",
    ayuda: "Para rastrear de dónde salió un número",
    tabs: [
      {
        key: "diario",
        label: "Libro diario",
        ayuda: "Todos los asientos, del más nuevo al más viejo",
        icon: BookOpen,
      },
      {
        key: "mayor",
        label: "Libro mayor",
        ayuda: "El movimiento de una cuenta, con su saldo corriendo",
        icon: ListTree,
      },
      {
        key: "comprobacion",
        label: "Comprobación",
        ayuda: "Si el debe y el haber cuadran, cuenta por cuenta",
        icon: Scale,
      },
    ],
  },
  {
    titulo: "Ajustes",
    ayuda: "Se tocan poco, casi siempre al cerrar el mes",
    tabs: [
      {
        key: "cuentas",
        label: "Plan de cuentas",
        ayuda: "Las cuentas de la tienda y a cuál va cada cosa",
        icon: Building2,
      },
      {
        key: "bancos",
        label: "Bancos",
        ayuda: "Las cuentas bancarias y la conciliación con el papel del banco",
        icon: Landmark,
      },
      {
        key: "periodos",
        label: "Períodos",
        ayuda: "Los meses contables: cuál acepta asientos y cuál ya se declaró",
        icon: CalendarRange,
      },
    ],
  },
];

const TABS = GRUPOS.flatMap((g) => g.tabs);

/**
 * Contabilidad.
 *
 * **Se activa a mano.** La mayoría de las pulperías no lleva libros, y
 * sembrarle treinta y seis cuentas a quien nunca las va a mirar añade una
 * pantalla y ninguna respuesta. Mientras no se active, esta ruta explica qué
 * hace y ofrece el botón; después aparecen las nueve secciones.
 *
 * **El rango vive en el armazón y no en cada pestaña.** Es la misma pregunta
 * para todas —"¿de qué mes hablamos?"— y tenerlo por pestaña obligaría a
 * volver a elegirlo cada vez que se cambia de informe, con el riesgo de
 * comparar un estado de resultados de agosto contra un balance de julio sin
 * darse cuenta.
 *
 * **El aviso de lo que falta contabilizar es global.** Va sobre las pestañas
 * porque afecta a todas: mientras haya operaciones fuera del libro, ningún
 * informe está completo, y eso hay que decirlo en cualquier sección donde se
 * esté mirando una cifra.
 */
const AccountingView = () => {
  const { today, monthStart } = useStoreToday();
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? null;

  const [tab, setTab] = React.useState<TabKey>("resumen");
  const [from, setFrom] = React.useState<string>(() => monthStart());
  const [to, setTo] = React.useState<string>(() => today());

  const [overview, setOverview] = React.useState<AccountingOverview | null>(
    null,
  );
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchAccountingOverview(storeUuid)
      .then((loaded) => {
        if (!alive) return;
        setOverview(loaded);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (alive) setIsResolved(true);
      });

    return (): void => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  const reload = (): void => setReloadToken((token) => token + 1);

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando la contabilidad…</span>
      </div>
    );
  }

  if (!store || !storeUuid) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  // ─── Sin activar ──────────────────────────────────────────────────────────

  if (overview && !overview.isActive) {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Contabilidad
          </h1>
          <p className="text-sm text-tenue">
            Los libros del negocio: el diario, el mayor y los estados
            financieros.
          </p>
        </header>

        {loadError ? <ErrorNote message={loadError} /> : null}

        <Card className="p-6">
          <h2 className="text-lg font-semibold tracking-tight text-texto">
            Esta tienda todavía no lleva libros
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-tenue">
            Al activar, se siembra un plan de cuentas de comercio pequeño —caja,
            bancos, fiado, inventario, impuestos, ventas, costo y gastos— con la
            codificación que cualquier contador de Nicaragua lee sin preguntar.
            Desde ahí, <b className="text-texto">lo que la tienda ya registra
            se contabiliza solo</b>: cada venta, compra, gasto, abono, arqueo y
            ajuste de inventario pasa a ser un asiento de partida doble.
          </p>

          <ul className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "El libro diario y el mayor",
                body: "Todo asiento dice de qué documento salió, y se puede ir hasta él.",
              },
              {
                title: "Balance de comprobación",
                body: "La respuesta a “¿cuadra?”, con las dos parejas de columnas.",
              },
              {
                title: "Estado de resultados",
                body: "Venta neta, costo, margen bruto y utilidad, contra el mes anterior.",
              },
              {
                title: "Balance general",
                body: "Activo, pasivo y patrimonio, con el resultado sin cerrar incluido.",
              },
              {
                title: "Asientos a mano",
                body: "Para lo que el motor no sabe: depreciación, capital, reclasificaciones.",
              },
              {
                title: "Conciliación bancaria",
                body: "El estado del banco contra el sistema, y no cierra con diferencia.",
              },
            ].map((item) => (
              <li
                key={item.title}
                className="rounded-campo border border-borde bg-superficie-2 p-3"
              >
                <b className="block text-sm font-semibold text-texto">
                  {item.title}
                </b>
                <span className="mt-0.5 block text-xs text-tenue">
                  {item.body}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-4 rounded-campo bg-violeta-suave px-3 py-2.5 text-xs text-violeta-texto">
            No cambia nada de lo que ya está registrado: la contabilidad lee las
            operaciones, no las modifica. Y se puede volver a activar cuantas
            veces haga falta —no duplica nada— para traer cuentas nuevas.
          </p>

          <div className="mt-5">
            <Button
              onClick={() => {
                setIsBusy(true);
                setLoadError(null);
                void activateAccounting(storeUuid)
                  .then(() => reload())
                  .catch((error: unknown) => setLoadError(errorText(error)))
                  .finally(() => setIsBusy(false));
              }}
              disabled={isBusy}
              loading={isBusy}
              loadingText="Sembrando el plan de cuentas…"
            >
              Activar la contabilidad
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // ─── Activa ───────────────────────────────────────────────────────────────

  const shared = { storeUuid, from, to, overview, reload };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Contabilidad
          </h1>
          <p className="text-sm text-tenue">
            {overview?.periodName
              ? `Período ${overview.periodName}. Los libros y los estados del negocio.`
              : "Los libros y los estados del negocio."}
          </p>
        </div>

        {context?.isOwner ? (
          <RefreshAccountsButton storeUuid={storeUuid} onDone={reload} />
        ) : null}

        {/* El rango, arriba y una sola vez: es la misma pregunta para las nueve
            secciones. El balance general usa solo la fecha de corte. */}
        <div className="flex flex-wrap items-end gap-2">
          <DateRangeField
            label="El período"
            clearable={false}
            from={from}
            to={to}
            onChange={(range) => {
              setFrom(range.from);
              setTo(range.to);
            }}
          />
        </div>
      </header>

      {loadError ? <ErrorNote message={loadError} /> : null}

      {/* Las pestañas. `role="tablist"` con las flechas del teclado: nueve
          pestañas son demasiadas para recorrerlas con el tabulador. */}
      <div
        role="tablist"
        aria-label="Secciones de contabilidad"
        className="-mx-1 flex flex-wrap items-end gap-x-4 gap-y-3 px-1 pb-1"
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
        {/* Se envuelve en vez de desplazarse de lado: con `overflow-x-auto`
            las últimas secciones quedaban cortadas contra el borde y nada
            indicaba que hubiera más. */}
        {GRUPOS.map((grupo) => (
          <div key={grupo.titulo} className="min-w-0">
            <p
              className="mb-1.5 px-0.5 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase"
              title={grupo.ayuda}
            >
              {grupo.titulo}
            </p>
            <div className="flex flex-wrap gap-1">
              {grupo.tabs.map((item) => {
                const isActive = tab === item.key;
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`${item.label}. ${item.ayuda}`}
                    title={item.ayuda}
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
                    {item.key === "diario" && (overview?.draftCount ?? 0) > 0 ? (
                      <span
                        className="cifra rounded-full bg-aviso px-1.5 text-xs font-bold text-white"
                        title={`${overview?.draftCount} en borrador, sin contabilizar`}
                      >
                        {overview?.draftCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "resumen" ? <OverviewTab {...shared} /> : null}
        {tab === "diario" ? <JournalTab {...shared} /> : null}
        {tab === "mayor" ? <LedgerTab {...shared} /> : null}
        {tab === "comprobacion" ? <TrialBalanceTab {...shared} /> : null}
        {tab === "resultados" ? <IncomeStatementTab {...shared} /> : null}
        {tab === "balance" ? <BalanceSheetTab {...shared} /> : null}
        {tab === "cuentas" ? <ChartTab {...shared} /> : null}
        {tab === "bancos" ? <BanksTab {...shared} /> : null}
        {tab === "periodos" ? <PeriodsTab {...shared} /> : null}
      </div>
    </div>
  );
};

export default AccountingView;
