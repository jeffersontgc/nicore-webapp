"use client";

import React from "react";
import {
  deleteRate,
  fetchCurrencyOptions,
  fetchRatePairs,
  fetchRates,
  fetchRateSummary,
  registerRate,
  type CurrencyRow,
  type RateOrder,
  type RatePairRow,
  type RateRow,
  type RateScope,
  type RateSource,
  type RateSummary,
} from "@nicore/data";
import { DateRangeField } from "@nicore/ui";
import {
  ChevronDown,
  Plus,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Trash2,
} from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import ConverterCard from "@/components/exchange-rates/converter-card";
import RateChart from "@/components/exchange-rates/rate-chart";
import RateForm, {
  type RateValues,
} from "@/components/exchange-rates/rate-form";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  changeState,
  formatDate,
  formatDateTime,
  formatRate,
  freshnessState,
  RANGES,
  RATE_SOURCE,
  spreadState,
} from "@/lib/rate-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 30;

interface Pair {
  from: string;
  to: string;
}

const SOURCES: RateSource[] = ["OFFICIAL", "COMMERCIAL", "MANUAL", "API"];

const SCOPES: Array<{ id: RateScope; label: string; hint: string }> = [
  { id: "ALL", label: "Todas", hint: "Las globales y las de esta tienda" },
  {
    id: "GLOBAL",
    label: "Oficiales",
    hint: "La publicación que comparten todas las tiendas",
  },
  {
    id: "STORE",
    label: "De la tienda",
    hint: "Las que registró este negocio",
  },
];

/**
 * El par con el que abre la pantalla.
 *
 * El que más tasas tenga registradas, porque es el que el negocio usa de
 * verdad. Sin histórico todavía, córdoba–dólar: es el par de Nicaragua, y
 * arrancar en blanco obligaría a elegir dos monedas antes de ver nada.
 */
const openingPair = (
  pairs: RatePairRow[],
  currencies: CurrencyRow[],
): Pair => {
  const best = [...pairs].sort((a, b) => b.rateCount - a.rateCount)[0];
  if (best) return { from: best.from, to: best.to };
  const local = currencies.find((currency) => currency.isStoreCurrency);
  return { from: "USD", to: local?.code ?? "NIO" };
};

/**
 * Tipo de cambio.
 *
 * **Abre con el aviso, no con la lista.** Con el córdoba deslizándose todos los
 * días, el dato que cambia decisiones no es el histórico sino "¿está registrada
 * la de hoy?". Operar con la tasa de la semana pasada cuesta plata en cada
 * cambio, y esa pérdida no aparece en ningún informe: se diluye en el margen de
 * cada venta en dólares. Por eso el aviso va arriba y con su botón al lado.
 *
 * **La oficial y la del negocio van juntas.** La primera la publica el banco y
 * la comparten todas las tiendas; la segunda es a cómo cambia este mostrador.
 * La brecha entre las dos es el margen del negocio, y es la única de las cuatro
 * cifras que tiene un color con juicio: por debajo de la oficial se está
 * perdiendo en cada cambio.
 *
 * **La variación no se pinta de verde ni de rojo.** En una tasa, subir no es
 * bueno ni malo —para quien vende en dólares es a favor y para quien compra es
 * en contra—, así que la dirección la dice la flecha y no el color. Sería
 * afirmar algo que la pantalla no sabe.
 */
const RatesView = () => {
  const { today } = useStoreToday();
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const isOwner = context?.isOwner ?? false;
  const meUuid = context?.user.uuid ?? null;

  // ─── Catálogos ────────────────────────────────────────────────────────────

  const [currencies, setCurrencies] = React.useState<CurrencyRow[]>([]);
  const [pairs, setPairs] = React.useState<RatePairRow[]>([]);
  const [isCatalogReady, setIsCatalogReady] = React.useState<boolean>(false);

  // ─── Filtros ──────────────────────────────────────────────────────────────

  const [chosenPair, setChosenPair] = React.useState<Pair | null>(null);
  const [days, setDays] = React.useState<number>(30);

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [sources, setSources] = React.useState<RateSource[]>([]);
  const [scope, setScope] = React.useState<RateScope>("ALL");
  const [fromDate, setFromDate] = React.useState<string>("");
  const [toDate, setToDate] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [order, setOrder] = React.useState<RateOrder>("RECENT");
  const [createdBy, setCreatedBy] = React.useState<{
    uuid: string;
    name: string;
  } | null>(null);
  /** Ignora el par elegido y trae todos: para revisar todo lo registrado. */
  const [allPairs, setAllPairs] = React.useState<boolean>(false);

  const activeAdvanced =
    (order !== "RECENT" ? 1 : 0) + (createdBy ? 1 : 0) + (allPairs ? 1 : 0);

  const clearAdvanced = (): void => {
    setOrder("RECENT");
    setCreatedBy(null);
    setAllPairs(false);
    setPage(1);
  };

  // ─── Datos ────────────────────────────────────────────────────────────────

  const [rows, setRows] = React.useState<RateRow[]>([]);
  const [totals, setTotals] = React.useState<{
    total: number;
    lastPage: number | null;
    minimum: number | null;
    maximum: number | null;
    average: number | null;
  }>({ total: 0, lastPage: 1, minimum: null, maximum: null, average: null });
  const [summary, setSummary] = React.useState<RateSummary | null>(null);

  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<null | "create" | "delete">(null);
  const [active, setActive] = React.useState<RateRow | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const storeUuid = store?.uuid ?? null;

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void Promise.all([
      fetchCurrencyOptions(storeUuid),
      fetchRatePairs(storeUuid),
    ])
      .then(([loadedCurrencies, loadedPairs]) => {
        if (!alive) return;
        setCurrencies(loadedCurrencies);
        setPairs(loadedPairs);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (alive) setIsCatalogReady(true);
      });

    return (): void => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  // El par se deriva, no se guarda: fijarlo con un efecto en cuanto llegan los
  // catálogos sería escribir estado durante el render, y React 19 lo señala.
  const pair: Pair | null = !isCatalogReady
    ? null
    : (chosenPair ?? openingPair(pairs, currencies));

  const filterKey = [
    pair?.from ?? "",
    pair?.to ?? "",
    days,
    debouncedSearch,
    sources.join(","),
    scope,
    fromDate,
    toDate,
    order,
    createdBy?.uuid ?? "",
    allPairs,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;
  // `isLoading` también es cierto en la primera carga, cuando todavía no se puede
  // decir "no hay nada". Este distingue las dos cosas, y hace falta: con solo
  // `!isLoading`, al cambiar un filtro desde una lista vacía la vista soltaba el
  // aviso de vacío y pintaba una tabla sin filas —más baja— hasta que llegaban
  // los datos. La página encogía y volvía a crecer en dos fotogramas, y como el
  // navegador recorta el scroll cuando la página se acorta por debajo de donde
  // estabas, se veía un tirón hacia abajo y otro hacia arriba.
  const hasLoadedOnce = loadedKey !== null;

  React.useEffect((): (() => void) => {
    if (!storeUuid || !pair) return () => undefined;
    let alive = true;

    void Promise.all([
      fetchRates({
        storeUuid,
        ...(allPairs ? {} : { from: pair.from, to: pair.to }),
        ...(sources.length > 0 && { sources }),
        scope,
        ...(fromDate && { fromDate }),
        ...(toDate && { toDate }),
        ...(createdBy && { createdByUuid: createdBy.uuid }),
        ...(debouncedSearch && { search: debouncedSearch }),
        order,
        page,
        take: TAKE,
      }),
      fetchRateSummary({ storeUuid, from: pair.from, to: pair.to, days }),
    ])
      .then(([list, loadedSummary]) => {
        if (!alive) return;
        setRows(list.data);
        setTotals({
          total: list.total,
          lastPage: list.lastPage,
          minimum: list.minimumRate,
          maximum: list.maximumRate,
          average: list.averageRate,
        });
        setSummary(loadedSummary);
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
    // Todo lo que se lee está dentro de `filterKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeUuid, filterKey, reloadToken]);

  /**
   * Enseña un aviso cinco segundos.
   *
   * El temporizador se guarda y se cancela antes de poner el siguiente: sin
   * eso, dos acciones seguidas dejan dos relojes corriendo y el del primer
   * aviso borra el segundo a mitad de camino. Se vio registrando una tasa y
   * borrándola tres segundos después: la confirmación del borrado aparecía y
   * desaparecía sola.
   */
  const toastTimer = React.useRef<number | null>(null);

  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  const run = async (
    action: () => Promise<{ message: string | null }>,
  ): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const result = await action();
      setPanel(null);
      setActive(null);
      notify(result.message);
      setReloadToken((token) => token + 1);
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  if (isShellLoading || !isCatalogReady) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el tipo de cambio…</span>
      </div>
    );
  }

  if (!store || !storeUuid || !pair) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const fresh = freshnessState(
    summary?.missingToday ?? false,
    summary?.daysSinceLast ?? null,
  );
  const spread = spreadState(summary?.spread ?? null);
  const range = changeState(summary?.changeInRange ?? null);
  const pairLabel = `${pair.from} → ${pair.to}`;

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const columns: Column<RateRow>[] = [
    {
      key: "fecha",
      header: "De qué día",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap font-medium text-texto">
            {formatDate(row.rateDate)}
          </p>
          <p className="truncate text-xs text-tenue">
            {row.daysSincePrevious !== null && row.daysSincePrevious > 1
              ? `${row.daysSincePrevious} días sin registrar antes`
              : formatDateTime(row.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "par",
      header: "Par",
      hideBelow: "md",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap text-texto">
            {row.fromCurrencyCode} → {row.toCurrencyCode}
          </p>
          <p className="truncate text-xs text-tenue">
            {row.fromCurrencyName ?? row.fromCurrencyCode}
          </p>
        </div>
      ),
    },
    {
      key: "tasa",
      header: "A cómo",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          {formatRate(row.rate)}
        </b>
      ),
    },
    {
      key: "variacion",
      header: "Cambió",
      align: "right",
      render: (row) => {
        const state = changeState(row.change);
        if (!state) {
          return <span className="text-xs text-tenue">la primera</span>;
        }
        return (
          <div className="min-w-0">
            <p className="cifra whitespace-nowrap text-sm font-medium text-texto">
              {state.label}
            </p>
            {row.previousRate !== null ? (
              <p className="cifra truncate text-xs text-tenue">
                antes {formatRate(row.previousRate)}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "fuente",
      header: "De dónde",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusChip
            tone={RATE_SOURCE[row.source].tone}
            label={RATE_SOURCE[row.source].short}
          />
          <span className="truncate text-xs text-tenue">
            {row.isStoreRate ? (row.storeName ?? "esta tienda") : "todas las tiendas"}
          </span>
        </div>
      ),
    },
    {
      key: "quien",
      header: "Quién",
      hideBelow: "lg",
      render: (row) =>
        row.createdByName ? (
          // El nombre filtra: "¿qué más registró esta persona?" es la pregunta
          // que sigue a encontrar una tasa rara, y así no hay que teclear nada.
          <button
            type="button"
            onClick={() => {
              setCreatedBy(
                row.createdByUuid
                  ? { uuid: row.createdByUuid, name: row.createdByName ?? "" }
                  : null,
              );
              setShowAdvanced(true);
              setPage(1);
            }}
            disabled={!row.createdByUuid}
            className="max-w-[10rem] truncate text-left text-sm text-texto transition-colors enabled:hover:text-violeta-texto disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.createdByName}
          </button>
        ) : (
          <span className="text-xs text-tenue">—</span>
        ),
    },
    {
      key: "nota",
      header: "Nota",
      hideBelow: "lg",
      render: (row) =>
        row.notes ? (
          <span
            title={row.notes}
            className="block max-w-[14rem] truncate text-sm text-tenue"
          >
            {row.notes}
          </span>
        ) : (
          <span className="text-xs text-tenue">—</span>
        ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) =>
        isOwner && row.isStoreRate ? (
          <Button
            size="md"
            variant="ghost"
            aria-label={`Borrar la tasa del ${formatDate(row.rateDate)}`}
            onClick={() => {
              setActive(row);
              setPanelError(null);
              setPanel("delete");
            }}
          >
            <Trash2 size={15} aria-hidden="true" />
          </Button>
        ) : (
          // La oficial no se borra: la comparten todas las tiendas, y quitarla
          // desde acá la quitaría de las demás. Se corrige registrándola otra
          // vez, que el alta sobrescribe.
          <span className="text-xs text-tenue">
            {row.isStoreRate ? "" : "oficial"}
          </span>
        ),
    },
  ];

  // ─── Pintado ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Tipo de cambio
          </h1>
          <p className="text-sm text-tenue">
            A cómo está el dólar, con qué margen cambiás y cuánto se movió.
          </p>
        </div>

        <Button
          size="md"
          onClick={() => {
            setPanelError(null);
            setPanel("create");
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Registrar tasa
        </Button>
      </header>

      {/* ─── El aviso ──────────────────────────────────────────────────────
          Va antes que cualquier cifra: es lo único de esta pantalla que pide
          hacer algo hoy. */}

      {summary?.missingToday ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-aviso/40 bg-aviso/10 px-4 py-3.5"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-texto">
              Falta la tasa de hoy para {pairLabel}
            </p>
            <p className="text-xs text-tenue">
              {summary.daysSinceLast === null
                ? "No hay ninguna tasa registrada de este par."
                : `La última es del ${formatDate(
                    summary.commercialDate ?? summary.officialDate ?? today(),
                  )}. Mientras no se actualice, cada cambio se hace con la de ese día.`}
            </p>
          </div>
          <Button
            size="md"
            onClick={() => {
              setPanelError(null);
              setPanel("create");
            }}
          >
            Registrar la de hoy
          </Button>
        </div>
      ) : null}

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

      {/* ─── Las cuatro cifras ─────────────────────────────────────────── */}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={`Oficial · ${pairLabel}`}
          value={
            <span className="cifra">
              {summary?.officialRate !== null && summary?.officialRate !== undefined
                ? formatRate(summary.officialRate)
                : "—"}
            </span>
          }
          tone={fresh.tone === "exito" ? "success" : "warning"}
          hint={
            summary?.officialDate
              ? `del ${formatDate(summary.officialDate)} · ${fresh.label}`
              : "Nadie la ha registrado"
          }
        />
        <StatCard
          label="Del negocio"
          value={
            <span className="cifra">
              {summary?.commercialRate !== null &&
              summary?.commercialRate !== undefined
                ? formatRate(summary.commercialRate)
                : "—"}
            </span>
          }
          hint={
            summary?.commercialDate
              ? `del ${formatDate(summary.commercialDate)}`
              : "A cómo cambiás en el mostrador"
          }
        />
        <StatCard
          label="Brecha"
          value={
            <span className="cifra">
              {summary?.spread !== null && summary?.spread !== undefined
                ? `${summary.spread > 0 ? "+" : ""}${summary.spread.toFixed(2)} %`
                : "—"}
            </span>
          }
          tone={
            spread?.tone === "error"
              ? "danger"
              : spread?.tone === "aviso"
                ? "warning"
                : spread?.tone === "exito"
                  ? "success"
                  : "neutral"
          }
          hint={spread?.label ?? "Hace falta la oficial y la del negocio"}
        />
        <StatCard
          label={`Se movió en ${days} días`}
          value={<span className="cifra">{range?.label ?? "—"}</span>}
          hint={
            summary?.minimumRate !== null && summary?.minimumRate !== undefined
              ? `entre ${formatRate(summary.minimumRate)} y ${formatRate(
                  summary.maximumRate ?? summary.minimumRate,
                )}`
              : "Sin serie todavía"
          }
          icon={TrendingUp}
        />
      </div>

      {/* ─── La serie y el convertidor ─────────────────────────────────── */}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde px-4 py-3">
            <h3 className="text-[15px] font-semibold tracking-tight text-texto">
              Cómo se movió {pairLabel}
            </h3>
            <div
              role="group"
              aria-label="Cuántos días muestra el gráfico"
              className="flex flex-wrap gap-1"
            >
              {RANGES.map((item) => (
                <button
                  key={item.days}
                  type="button"
                  aria-pressed={days === item.days}
                  onClick={() => setDays(item.days)}
                  className={`h-9 rounded-campo border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    days === item.days
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4">
            {summary && summary.series.length > 1 ? (
              <RateChart
                points={summary.series}
                title={`Tasa ${pairLabel} de los últimos ${days} días`}
              />
            ) : (
              <EmptyState
                icon={TrendingUp}
                title="Todavía no hay serie"
                description="Con una sola tasa no hay nada que dibujar. Registrá la de cada día y el gráfico empieza a contar la tendencia."
              />
            )}

            {summary?.averageRate !== null &&
            summary?.averageRate !== undefined ? (
              <p className="mt-3 border-t border-borde pt-3 text-xs text-tenue">
                El promedio del rango es{" "}
                <b className="cifra font-semibold text-texto">
                  {formatRate(summary.averageRate)}
                </b>
                . La escala del gráfico arranca en el piso de la serie y no en
                cero: entre dos tasas de un mismo mes hay centavos, y desde cero
                no se verían.
              </p>
            ) : null}
          </div>
        </Card>

        <ConverterCard
          storeUuid={storeUuid}
          currencies={currencies}
          from={pair.from}
          to={pair.to}
        />
      </div>

      {/* ─── Los pares ─────────────────────────────────────────────────── */}

      {pairs.length > 1 ? (
        <Section
          title="Los pares registrados"
          description="Pulsá uno para ver su resumen, su serie y su histórico."
        >
          <ul className="flex flex-wrap gap-2">
            {pairs.map((item) => {
              const isActive =
                item.from === pair.from && item.to === pair.to;
              return (
                <li key={`${item.from}-${item.to}`}>
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setChosenPair({ from: item.from, to: item.to });
                      setPage(1);
                    }}
                    className={`rounded-campo border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                      isActive
                        ? "border-violeta bg-violeta-suave"
                        : "border-borde bg-superficie-2 hover:border-violeta"
                    }`}
                  >
                    <span className="cifra block text-sm font-semibold text-texto">
                      {item.from} → {item.to}
                    </span>
                    <span className="block text-xs text-tenue">
                      {item.latestRate !== null
                        ? `${formatRate(item.latestRate)} · ${item.rateCount} ${
                            item.rateCount === 1 ? "tasa" : "tasas"
                          }`
                        : "sin tasa"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null}

      {/* ─── El histórico ──────────────────────────────────────────────── */}

      <Section
        title="El histórico"
        description="Cada fila con lo que cambió respecto de la anterior de la misma fuente."
        flush
      >
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_190px_auto]">
          <div className="relative min-w-0">
            <Search
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              autoComplete="off"
              placeholder="Buscar en las notas…"
              aria-label="Buscar en las notas de las tasas"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

          <DateRangeField
            label="Cuándo"
            hideLabel
            from={fromDate}
            to={toDate}
            onChange={(range) => {
              setFromDate(range.from);
              setToDate(range.to);
              setPage(1);
            }}
          />

          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((value) => !value)}
            className={`flex h-12 items-center justify-center gap-2 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              activeAdvanced > 0
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta"
            }`}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Más filtros
            {activeAdvanced > 0 ? (
              <span className="cifra rounded-full bg-violeta px-1.5 text-xs font-bold text-sobre-violeta">
                {activeAdvanced}
              </span>
            ) : (
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={showAdvanced ? "rotate-180" : ""}
              />
            )}
          </button>
        </div>

        {/* Alcance y fuente son los dos ejes con los que se lee esta tabla, así
            que van a la vista y no escondidos entre los avanzados. */}
        <div className="flex flex-wrap gap-2.5 border-b border-borde px-3 py-2.5">
          <div
            role="group"
            aria-label="De quién es la tasa"
            className="flex flex-wrap gap-1.5"
          >
            {SCOPES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={scope === item.id}
                title={item.hint}
                onClick={() => {
                  setScope(item.id);
                  setPage(1);
                }}
                className={`h-10 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  scope === item.id
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="De dónde sale la tasa"
            className="flex flex-wrap gap-1.5"
          >
            {SOURCES.map((item) => {
              const isOn = sources.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() => {
                    setSources((current) =>
                      isOn
                        ? current.filter((value) => value !== item)
                        : [...current, item],
                    );
                    setPage(1);
                  }}
                  className={`h-10 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    isOn
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                  }`}
                >
                  {RATE_SOURCE[item].short}
                </button>
              );
            })}
          </div>
        </div>

        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <select
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as RateOrder);
                  setPage(1);
                }}
                aria-label="Cómo se ordena"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="RECENT">Lo más reciente primero</option>
                <option value="OLDEST">De la más vieja a la más nueva</option>
                <option value="RATE">De la más alta a la más baja</option>
              </select>

              <button
                type="button"
                aria-pressed={allPairs}
                onClick={() => {
                  setAllPairs((value) => !value);
                  setPage(1);
                }}
                className={`h-11 rounded-campo border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  allPairs
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie text-texto hover:border-violeta"
                }`}
              >
                {allPairs
                  ? "Viendo todos los pares"
                  : `Solo ${pairLabel} · ver todos`}
              </button>

              {meUuid ? (
                <button
                  type="button"
                  aria-pressed={createdBy?.uuid === meUuid}
                  onClick={() => {
                    setCreatedBy(
                      createdBy?.uuid === meUuid
                        ? null
                        : { uuid: meUuid, name: "yo" },
                    );
                    setPage(1);
                  }}
                  className={`h-11 rounded-campo border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    createdBy?.uuid === meUuid
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie text-texto hover:border-violeta"
                  }`}
                >
                  Solo las que registré yo
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {createdBy && createdBy.uuid !== meUuid ? (
                <span className="flex h-10 items-center gap-2 rounded-campo border border-violeta bg-violeta-suave px-3 text-sm font-semibold text-violeta-texto">
                  Registradas por {createdBy.name}
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedBy(null);
                      setPage(1);
                    }}
                    aria-label={`Dejar de filtrar por ${createdBy.name}`}
                    className="text-violeta-texto/70 hover:text-violeta-texto"
                  >
                    ✕
                  </button>
                </span>
              ) : null}

              {activeAdvanced > 0 ? (
                <Button size="md" variant="ghost" onClick={clearAdvanced}>
                  Quitar los filtros
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {rows.length > 0 ? (
          <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
            <span className="text-tenue">
              {totals.total} {totals.total === 1 ? "tasa" : "tasas"}
            </span>
            {totals.minimum !== null ? (
              <span className="text-tenue">
                Piso{" "}
                <b className="cifra font-semibold text-texto">
                  {formatRate(totals.minimum)}
                </b>
              </span>
            ) : null}
            {totals.maximum !== null ? (
              <span className="text-tenue">
                Techo{" "}
                <b className="cifra font-semibold text-texto">
                  {formatRate(totals.maximum)}
                </b>
              </span>
            ) : null}
            {totals.average !== null ? (
              <span className="text-tenue">
                Promedio{" "}
                <b className="cifra font-semibold text-texto">
                  {formatRate(totals.average)}
                </b>
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={TrendingUp}
              title={
                debouncedSearch ||
                activeAdvanced > 0 ||
                sources.length > 0 ||
                scope !== "ALL" ||
                fromDate
                  ? "Nada con esos filtros"
                  : `Sin tasas de ${pairLabel}`
              }
              description={
                debouncedSearch ||
                activeAdvanced > 0 ||
                sources.length > 0 ||
                scope !== "ALL" ||
                fromDate
                  ? "Probá con otro rango, otra fuente o quitá los filtros."
                  : "Registrá la del día y desde mañana esta pantalla empieza a decir cuánto se movió."
              }
            />
          ) : (
            <>
              <Table
                columns={columns}
                rows={rows}
                rowKey={(row) => row.uuid}
                caption="Tasas de cambio con su fuente, su variación y quién las registró"
                minWidth="68rem"
              />
              <Pagination
                page={page}
                lastPage={totals.lastPage}
                total={totals.total}
                take={TAKE}
                onChange={setPage}
              />
            </>
          )}
        </div>
      </Section>

      {/* ─── Diálogos ──────────────────────────────────────────────────── */}

      {panel === "create" ? (
        <RateForm
          currencies={currencies}
          from={pair.from}
          to={pair.to}
          reference={summary?.commercialRate ?? summary?.officialRate ?? null}
          canRegisterGlobal={isOwner}
          onClose={() => setPanel(null)}
          onSave={(values: RateValues) =>
            void run(() =>
              registerRate({
                ...(values.isStoreRate && { storeUuid }),
                fromCurrencyCode: values.fromCurrencyCode,
                toCurrencyCode: values.toCurrencyCode,
                rate: values.rate,
                rateDate: values.rateDate,
                source: values.source,
                ...(values.notes && { notes: values.notes }),
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "delete" && active ? (
        <Modal
          title="Borrar esta tasa"
          subtitle={`${active.fromCurrencyCode} → ${active.toCurrencyCode} del ${formatDate(active.rateDate)}`}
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
                  void run(() => deleteRate({ storeUuid, uuid: active.uuid }))
                }
                disabled={isBusy}
                loading={isBusy}
                loadingText="Borrando…"
              >
                Borrarla
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}
          <p className="text-sm text-texto">
            Se va a borrar la tasa de{" "}
            <b className="cifra font-semibold">{formatRate(active.rate)}</b>,{" "}
            {RATE_SOURCE[active.source].label.toLowerCase()}.
          </p>
          <p className="mt-2 text-sm text-tenue">
            Los documentos que ya se emitieron con ella no cambian: cada venta y
            cada compra guarda la tasa que aplicó en su momento. Lo que se pierde
            es la referencia para las conversiones nuevas de ese día.
          </p>
        </Modal>
      ) : null}
    </div>
  );
};

export default RatesView;
