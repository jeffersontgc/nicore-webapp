"use client";

import React from "react";
import {
  fetchChartOfAccounts,
  fetchJournal,
  fetchJournalEntry,
  postJournalEntry,
  reverseJournalEntry,
  voidJournalEntry,
  type ChartAccount,
  type EntryAction,
  type EntryStatus,
  type JournalEntry,
  type JournalOrder,
  type JournalView,
} from "@nicore/data";
import { BookOpen, ChevronDown, Plus, Search, SlidersHorizontal } from "lucide-react";

import EntryDetailDialog from "@/components/contabilidad/entry-detail-dialog";
import EntryForm from "@/components/contabilidad/entry-form";
import type { TabProps } from "@/components/contabilidad/tab-props";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import useDebounce from "@/hooks/useDebounce";
import {
  ENTRY_STATUS,
  formatDate,
  formatMoney,
  JOURNALS,
  SOURCE_TYPE,
} from "@/lib/accounting-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 25;

const STATUS_GROUPS: Array<{
  id: string;
  label: string;
  statuses: EntryStatus[];
}> = [
  { id: "todo", label: "Todos", statuses: [] },
  { id: "contabilizados", label: "Contabilizados", statuses: ["POSTED"] },
  { id: "borradores", label: "Borradores", statuses: ["DRAFT"] },
  { id: "anulados", label: "Anulados", statuses: ["VOIDED"] },
];

/**
 * El libro diario.
 *
 * **Abre con lo más reciente**, porque la pregunta con la que se entra es "¿qué
 * se asentó?", no "leeme el libro desde enero". Para leerlo en orden —que es
 * como se imprime y se entrega— está el orden cronológico entre los avanzados.
 *
 * **Cada asiento dice de qué documento salió.** Es la diferencia entre un libro
 * que se puede auditar y una lista de números: al ver un cargo de C$ 5 750 a
 * inventario hay que poder llegar a la factura del proveedor sin preguntarle a
 * nadie.
 *
 * **Los borradores se cuentan aparte.** No están en el balance, así que
 * mezclarlos en el total del filtro daría una suma que no coincide con ningún
 * informe. Van con su propio contador y su propio chip.
 */
const JournalTab = ({ storeUuid, from, to, reload }: TabProps) => {
  // ─── Filtros ──────────────────────────────────────────────────────────────

  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [group, setGroup] = React.useState<string>("todo");
  const [journalCodes, setJournalCodes] = React.useState<string[]>([]);
  const [page, setPage] = React.useState<number>(1);

  const [showAdvanced, setShowAdvanced] = React.useState<boolean>(false);
  const [accountUuid, setAccountUuid] = React.useState<string>("");
  const [sourceType, setSourceType] = React.useState<string>("");
  const [manualOnly, setManualOnly] = React.useState<boolean>(false);
  const [minimumAmount, setMinimumAmount] = React.useState<string>("");
  const [maximumAmount, setMaximumAmount] = React.useState<string>("");
  const [order, setOrder] = React.useState<JournalOrder>("RECENT");

  const activeAdvanced =
    (accountUuid ? 1 : 0) +
    (sourceType ? 1 : 0) +
    (manualOnly ? 1 : 0) +
    (minimumAmount ? 1 : 0) +
    (maximumAmount ? 1 : 0) +
    (order !== "RECENT" ? 1 : 0);

  const clearAdvanced = (): void => {
    setAccountUuid("");
    setSourceType("");
    setManualOnly(false);
    setMinimumAmount("");
    setMaximumAmount("");
    setOrder("RECENT");
    setPage(1);
  };

  // ─── Datos ────────────────────────────────────────────────────────────────

  const [view, setView] = React.useState<JournalView | null>(null);
  const [accounts, setAccounts] = React.useState<ChartAccount[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<
    null | "create" | "edit" | "detail" | "void" | "reverse"
  >(null);
  const [active, setActive] = React.useState<JournalEntry | null>(null);
  const [detail, setDetail] = React.useState<JournalEntry | null>(null);
  const [reason, setReason] = React.useState<string>("");
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const statuses =
    STATUS_GROUPS.find((item) => item.id === group)?.statuses ?? [];

  const filterKey = [
    debouncedSearch,
    group,
    journalCodes.join(","),
    accountUuid,
    sourceType,
    manualOnly,
    minimumAmount,
    maximumAmount,
    order,
    from,
    to,
    page,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    let alive = true;

    void fetchJournal({
      storeUuid,
      ...(debouncedSearch && { search: debouncedSearch }),
      ...(statuses.length > 0 && { statuses }),
      ...(journalCodes.length > 0 && { journalCodes }),
      ...(accountUuid && { accountUuid }),
      ...(sourceType && { sourceTypes: [sourceType] }),
      ...(manualOnly && { manualOnly: true }),
      ...(minimumAmount && { minimumAmount: Number(minimumAmount) }),
      ...(maximumAmount && { maximumAmount: Number(maximumAmount) }),
      from,
      to,
      order,
      page,
      take: TAKE,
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
    // `statuses` sale de `group`, que ya está en la clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeUuid, filterKey, reloadToken]);

  React.useEffect((): (() => void) => {
    let alive = true;
    void fetchChartOfAccounts({ storeUuid })
      .then((loaded) => {
        if (alive) setAccounts(loaded);
      })
      .catch(() => undefined);
    return (): void => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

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
      setDetail(null);
      setReason("");
      notify(result.message);
      setReloadToken((token) => token + 1);
      reload();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const openDetail = async (entry: JournalEntry): Promise<void> => {
    setActive(entry);
    setDetail(null);
    setPanelError(null);
    setPanel("detail");
    setDetail(
      await fetchJournalEntry({ storeUuid, uuid: entry.uuid }).catch(() => null),
    );
  };

  const act = (entry: JournalEntry, action: EntryAction): void => {
    setActive(entry);
    setPanelError(null);
    setReason("");
    if (action === "POST") {
      void run(() => postJournalEntry({ storeUuid, uuid: entry.uuid }));
      return;
    }
    if (action === "VOID") {
      setPanel("void");
      return;
    }
    if (action === "REVERSE") {
      setPanel("reverse");
      return;
    }
    void (async () => {
      setDetail(
        await fetchJournalEntry({ storeUuid, uuid: entry.uuid }).catch(
          () => null,
        ),
      );
      setPanel("edit");
    })();
  };

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const columns: Column<JournalEntry>[] = [
    {
      key: "asiento",
      header: "Asiento",
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => void openDetail(row)}
            className="cifra truncate text-left font-medium text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {row.entryNumber}
          </button>
          <p className="cifra truncate text-xs text-tenue">
            {formatDate(row.entryDate)} · {row.lineCount} líneas
          </p>
        </div>
      ),
    },
    {
      key: "concepto",
      header: "Concepto",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-texto" title={row.description ?? undefined}>
            {row.description ?? "—"}
          </p>
          <p className="truncate text-xs text-tenue">
            {row.journalName}
            {row.sourceType
              ? ` · ${SOURCE_TYPE[row.sourceType] ?? row.sourceType}`
              : " · a mano"}
          </p>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Cómo va",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusChip
            tone={ENTRY_STATUS[row.status].tone}
            label={ENTRY_STATUS[row.status].label}
          />
          {row.reversalNumber ? (
            <span className="cifra truncate text-xs text-tenue">
              revertido por {row.reversalNumber}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "quien",
      header: "Quién",
      hideBelow: "lg",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-texto">
            {row.postedByName ?? row.createdByName ?? "—"}
          </p>
          {row.periodName ? (
            <p className="truncate text-xs text-tenue">{row.periodName}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "importe",
      header: "Importe",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.amount} />
        </b>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          {row.allowedActions.includes("POST") ? (
            <Button size="md" onClick={() => act(row, "POST")} disabled={isBusy}>
              Contabilizar
            </Button>
          ) : null}
          <Button size="md" variant="ghost" onClick={() => void openDetail(row)}>
            Ver
          </Button>
        </span>
      ),
    },
  ];

  // ─── Pintado ──────────────────────────────────────────────────────────────

  const detailAccounts = accounts.filter(
    (account) => account.allowManualEntries && account.isActive,
  );

  return (
    <div className="space-y-4">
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

      <Section
        title="Libro diario"
        description="Todos los asientos del rango, lo más reciente primero."
        aside={
          <Button
            size="md"
            onClick={() => {
              setActive(null);
              setDetail(null);
              setPanelError(null);
              setPanel("create");
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Asiento a mano
          </Button>
        }
        flush
      >
        {/* La barra de siempre */}
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto]">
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
              placeholder="Buscar por número, concepto o referencia…"
              aria-label="Buscar asientos"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>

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

        {/* Estado y diario: los dos ejes con los que se lee el libro */}
        <div className="flex flex-wrap gap-2.5 border-b border-borde px-3 py-2.5">
          <div
            role="group"
            aria-label="Filtrar por estado"
            className="flex flex-wrap gap-1.5"
          >
            {STATUS_GROUPS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={group === item.id}
                onClick={() => {
                  setGroup(item.id);
                  setPage(1);
                }}
                className={`h-10 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  group === item.id
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                }`}
              >
                {item.label}
                {item.id === "borradores" && (view?.draftCount ?? 0) > 0 ? (
                  <span className="cifra ml-1.5 rounded-full bg-aviso px-1.5 text-xs font-bold text-white">
                    {view?.draftCount}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Filtrar por diario"
            className="flex flex-wrap gap-1.5"
          >
            {JOURNALS.map((item) => {
              const isOn = journalCodes.includes(item.code);
              return (
                <button
                  key={item.code}
                  type="button"
                  aria-pressed={isOn}
                  title={item.label}
                  onClick={() => {
                    setJournalCodes((current) =>
                      isOn
                        ? current.filter((code) => code !== item.code)
                        : [...current, item.code],
                    );
                    setPage(1);
                  }}
                  className={`h-10 rounded-campo border px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    isOn
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                  }`}
                >
                  {/* El nombre, no la sigla. «VEN», «CIE» y «NOM» solo los
                      entiende quien ya sabe cuáles son los ocho diarios; el
                      nombre estaba puesto, pero escondido en un `title` que no
                      se ve al tocar ni lo lee nadie de paso. */}
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Los avanzados */}
        {showAdvanced ? (
          <div className="space-y-3 border-b border-borde bg-superficie-2 p-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={accountUuid}
                onChange={(e) => {
                  setAccountUuid(e.target.value);
                  setPage(1);
                }}
                aria-label="Solo los asientos que tocan esta cuenta"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Cualquier cuenta</option>
                {accounts
                  .filter((account) => !account.isControl)
                  .map((account) => (
                    <option key={account.uuid} value={account.uuid}>
                      {account.code} {account.name}
                    </option>
                  ))}
              </select>

              <select
                value={sourceType}
                onChange={(e) => {
                  setSourceType(e.target.value);
                  setPage(1);
                }}
                aria-label="De qué documento salió"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">De cualquier origen</option>
                {Object.entries(SOURCE_TYPE).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value as JournalOrder);
                  setPage(1);
                }}
                aria-label="Cómo se ordena"
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="RECENT">Lo más reciente primero</option>
                <option value="CHRONOLOGICAL">
                  En orden, como se imprime
                </option>
                <option value="AMOUNT">Los de más importe primero</option>
              </select>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={minimumAmount}
                  aria-label="Desde cuánto"
                  onChange={(e) => {
                    setMinimumAmount(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Desde C$"
                  className="cifra h-11 w-0 min-w-0 flex-1 rounded-campo border border-borde bg-superficie px-3 text-right text-sm text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={maximumAmount}
                  aria-label="Hasta cuánto"
                  onChange={(e) => {
                    setMaximumAmount(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Hasta C$"
                  className="cifra h-11 w-0 min-w-0 flex-1 rounded-campo border border-borde bg-superficie px-3 text-right text-sm text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={manualOnly}
                title="Los que escribió una persona, sin documento detrás"
                onClick={() => {
                  setManualOnly((value) => !value);
                  setPage(1);
                }}
                className={`h-10 rounded-campo border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  manualOnly
                    ? "border-violeta bg-violeta-suave text-violeta-texto"
                    : "border-borde bg-superficie text-texto hover:border-violeta"
                }`}
              >
                Solo los hechos a mano
              </button>

              {activeAdvanced > 0 ? (
                <Button size="md" variant="ghost" onClick={clearAdvanced}>
                  Quitar los filtros
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Los totales del filtro */}
        {view && view.data.length > 0 ? (
          <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
            <span className="text-tenue">
              {view.total} {view.total === 1 ? "asiento" : "asientos"}
            </span>
            <span className="text-tenue">
              Debe{" "}
              <b className="cifra font-bold text-texto">
                <Money amount={view.filteredDebit} />
              </b>
            </span>
            <span className="text-tenue">
              Haber{" "}
              <b className="cifra font-bold text-texto">
                <Money amount={view.filteredCredit} />
              </b>
            </span>
            {view.draftCount > 0 ? (
              <span className="text-tenue">
                En borrador{" "}
                <b className="cifra font-semibold text-aviso">
                  {view.draftCount}
                </b>
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {view && view.data.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={
                debouncedSearch || activeAdvanced > 0 || group !== "todo"
                  ? "Nada con esos filtros"
                  : "No hay asientos en este rango"
              }
              description={
                debouncedSearch || activeAdvanced > 0 || group !== "todo"
                  ? "Probá con otro rango o quitá los filtros."
                  : "Contabilizá la operación desde el resumen y los asientos aparecen acá."
              }
            />
          ) : view ? (
            <>
              <Table
                columns={columns}
                rows={view.data}
                rowKey={(row) => row.uuid}
                caption="Asientos del libro diario con su origen, su estado y su importe"
                minWidth="60rem"
              />
              <Pagination
                page={page}
                lastPage={view.lastPage}
                total={view.total}
                take={TAKE}
                onChange={setPage}
              />
            </>
          ) : null}
        </div>
      </Section>

      {/* ─── Diálogos ─────────────────────────────────────────────────────── */}

      {panel === "create" || panel === "edit" ? (
        <EntryForm
          storeUuid={storeUuid}
          accounts={detailAccounts}
          detail={panel === "edit" ? detail : null}
          onClose={() => {
            setPanel(null);
            setDetail(null);
          }}
          onSaved={(message) => {
            setPanel(null);
            setDetail(null);
            notify(message);
            setReloadToken((token) => token + 1);
            reload();
          }}
        />
      ) : null}

      {panel === "detail" && active ? (
        <EntryDetailDialog
          detail={detail}
          onClose={() => {
            setPanel(null);
            setActive(null);
            setDetail(null);
          }}
          onAction={(action) => act(active, action)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {(panel === "void" || panel === "reverse") && active ? (
        <Modal
          title={
            panel === "void"
              ? `Anular ${active.entryNumber}`
              : `Revertir ${active.entryNumber}`
          }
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
                variant={panel === "void" ? "danger" : "primary"}
                onClick={() =>
                  void run(() =>
                    panel === "void"
                      ? voidJournalEntry({
                          storeUuid,
                          uuid: active.uuid,
                          reason: reason.trim(),
                        })
                      : reverseJournalEntry({
                          storeUuid,
                          uuid: active.uuid,
                          reason: reason.trim(),
                        }),
                  )
                }
                disabled={isBusy || reason.trim().length < 4}
                loading={isBusy}
                loadingText="Guardando…"
              >
                {panel === "void" ? "Anularlo" : "Revertirlo"}
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            {panel === "void"
              ? "Un borrador anulado se queda en el libro con su número, marcado como anulado. Nunca entró al balance, así que no cambia ninguna cifra."
              : `Se va a escribir el asiento contrario, por los mismos C$ ${formatMoney(active.amount)} y con los lados cambiados. Los dos asientos se quedan en el libro y la suma de ambos es cero: es la única forma de deshacer algo que ya está en el balance.`}
          </p>

          {panel === "reverse" ? (
            <p className="mt-2 text-sm text-tenue">
              La reversión se asienta con la fecha de hoy y no con la del
              original: si el período del original ya se declaró, meter el
              contrario ahí cambiaría un mes cerrado.
            </p>
          ) : null}

          <div className="mt-3 space-y-1.5">
            <label
              htmlFor="entry-reason"
              className="block text-sm font-semibold text-texto"
            >
              Por qué
            </label>
            <textarea
              id="entry-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              autoFocus
              placeholder="Queda escrito en el libro."
              className="w-full rounded-campo border border-borde bg-superficie px-3.5 py-2.5 text-base text-texto placeholder:text-tenue/70 focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
            {reason.trim().length > 0 && reason.trim().length < 4 ? (
              <p className="text-sm text-error">
                Escribí un motivo de al menos cuatro letras.
              </p>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default JournalTab;
