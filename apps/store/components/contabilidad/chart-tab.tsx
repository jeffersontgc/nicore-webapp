"use client";

import React from "react";
import {
  fetchAccountingMappings,
  fetchChartOfAccounts,
  saveAccount,
  setAccountingMapping,
  type AccountMapping,
  type AccountType,
  type ChartAccount,
  type NormalBalance,
} from "@nicore/data";
import { Building2, Plus, Search } from "lucide-react";

import type { TabProps } from "@/components/contabilidad/tab-props";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import TextField from "@/components/ui/text-field";
import useDebounce from "@/hooks/useDebounce";
import {
  ACCOUNT_TYPE,
  formatMoney,
  indentFor,
  NORMAL_BALANCE,
} from "@/lib/accounting-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo guardar.";

/**
 * El plan de cuentas y los enlaces del motor.
 *
 * **Los enlaces son la pieza que hace configurable el motor de asientos.** El
 * motor nunca menciona un código de cuenta: pide `SALES_REVENUE` y esta tabla
 * dice a cuál va. Cambiar un enlace cambia dónde se contabiliza a partir del
 * próximo asiento, y **lo ya contabilizado no se mueve** —el libro dice lo que
 * pasó cuando pasó—. Eso se avisa en la pantalla porque es lo que un contador
 * pregunta antes de tocarlo.
 *
 * **Las cuentas del sistema no se pueden apagar ni renumerar.** Son las que el
 * motor busca; quitarlas dejaría la próxima venta sin dónde contabilizarse. El
 * nombre sí se cambia, porque cada contador les dice de una manera.
 */
const ChartTab = ({ storeUuid, reload }: TabProps) => {
  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);
  const [includeInactive, setIncludeInactive] = React.useState<boolean>(false);

  const [accounts, setAccounts] = React.useState<ChartAccount[]>([]);
  const [mappings, setMappings] = React.useState<AccountMapping[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const filterKey = [debouncedSearch, includeInactive, reloadToken].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  const [panel, setPanel] = React.useState<null | "account">(null);
  const [editing, setEditing] = React.useState<ChartAccount | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  // El formulario de cuenta
  const [code, setCode] = React.useState<string>("");
  const [name, setName] = React.useState<string>("");
  const [accountType, setAccountType] = React.useState<AccountType>("EXPENSE");
  const [normalBalance, setNormalBalance] =
    React.useState<NormalBalance>("DEBIT");
  const [parentUuid, setParentUuid] = React.useState<string>("");
  const [isActive, setIsActive] = React.useState<boolean>(true);

  React.useEffect((): (() => void) => {
    let alive = true;

    void Promise.all([
      fetchChartOfAccounts({
        storeUuid,
        ...(debouncedSearch && { search: debouncedSearch }),
        includeInactive,
      }),
      fetchAccountingMappings(storeUuid),
    ])
      .then(([loadedAccounts, loadedMappings]) => {
        if (!alive) return;
        setAccounts(loadedAccounts);
        setMappings(loadedMappings);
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
  }, [storeUuid, filterKey, debouncedSearch, includeInactive, reloadToken]);

  const toastTimer = React.useRef<number | null>(null);
  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  const openAccount = (account: ChartAccount | null): void => {
    setEditing(account);
    setPanelError(null);
    setCode(account?.code ?? "");
    setName(account?.name ?? "");
    setAccountType(account?.accountType ?? "EXPENSE");
    setNormalBalance(account?.normalBalance ?? "DEBIT");
    setParentUuid(
      account?.parentCode
        ? (accounts.find((item) => item.code === account.parentCode)?.uuid ?? "")
        : "",
    );
    setIsActive(account?.isActive ?? true);
    setPanel("account");
  };

  const submitAccount = (): void => {
    setIsBusy(true);
    setPanelError(null);
    void saveAccount({
      storeUuid,
      ...(editing && { uuid: editing.uuid }),
      code: code.trim(),
      name: name.trim(),
      accountType,
      normalBalance,
      ...(parentUuid && { parentUuid }),
      isActive,
    })
      .then((result) => {
        setPanel(null);
        setEditing(null);
        notify(result.message);
        setReloadToken((token) => token + 1);
        reload();
      })
      .catch((error: unknown) => setPanelError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  const moveMapping = (mappingCode: string, accountUuid: string): void => {
    setIsBusy(true);
    void setAccountingMapping({ storeUuid, mappingCode, accountUuid })
      .then((result) => {
        notify(result.message);
        setReloadToken((token) => token + 1);
      })
      .catch((error: unknown) => setLoadError(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  const movable = accounts.filter(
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

      {/* ─── El plan ──────────────────────────────────────────────────────── */}

      <Section
        title="Plan de cuentas"
        description="La codificación es la de siempre: 1 activo, 2 pasivo, 3 patrimonio, 4 ingresos, 5 costos y gastos."
        aside={
          <Button size="md" onClick={() => openAccount(null)}>
            <Plus size={16} aria-hidden="true" />
            Nueva cuenta
          </Button>
        }
        flush
      >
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
              onChange={(e) => setSearch(e.target.value)}
              autoComplete="off"
              placeholder="Buscar por código o nombre…"
              aria-label="Buscar cuentas"
              className="h-12 w-full rounded-campo border border-borde bg-superficie-2 pr-3 pl-11 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>
          <button
            type="button"
            aria-pressed={includeInactive}
            onClick={() => setIncludeInactive((value) => !value)}
            className={`h-12 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              includeInactive
                ? "border-violeta bg-violeta-suave text-violeta-texto"
                : "border-borde bg-superficie-2 text-texto hover:border-violeta"
            }`}
          >
            Ver las apagadas
          </button>
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {accounts.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Nada con esa búsqueda"
              description="Probá con otro código o nombre."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {accounts.map((account) => (
                <li
                  key={account.uuid}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 ${
                    account.isControl ? "bg-superficie-2" : ""
                  }`}
                >
                  <span
                    className="flex min-w-0 flex-1 items-baseline gap-2"
                    style={{ paddingLeft: indentFor(account.depth) }}
                  >
                    <span className="cifra shrink-0 text-xs text-tenue">
                      {account.code}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block truncate ${
                          account.isControl
                            ? "text-sm font-semibold text-texto"
                            : "text-sm text-texto"
                        }`}
                      >
                        {account.name}
                        {!account.isActive ? (
                          <span className="text-tenue"> (apagada)</span>
                        ) : null}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-tenue">
                        {ACCOUNT_TYPE[account.accountType].short} ·{" "}
                        {NORMAL_BALANCE[account.normalBalance].toLowerCase()}
                        {account.isControl ? " · totalizadora" : ""}
                        {account.entryCount > 0
                          ? ` · ${account.entryCount} movimientos`
                          : ""}
                      </span>
                      {account.mappingCodes.length > 0 ? (
                        <span className="mt-0.5 flex flex-wrap gap-1">
                          {account.mappingCodes.map((mapping) => (
                            <span
                              key={mapping}
                              className="cifra rounded-full bg-violeta-suave px-1.5 text-[10px] font-semibold text-violeta-texto"
                            >
                              {mapping}
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-3">
                    <b
                      className={`cifra text-sm font-semibold ${
                        account.balance < 0 ? "text-error" : "text-texto"
                      }`}
                    >
                      {account.balance === 0 ? (
                        <span className="text-tenue">—</span>
                      ) : (
                        <Money amount={account.balance} />
                      )}
                    </b>
                    {account.isSystem ? (
                      <StatusChip tone="info" label="del sistema" />
                    ) : null}
                    <Button
                      size="md"
                      variant="ghost"
                      onClick={() => openAccount(account)}
                    >
                      Editar
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      {/* ─── Los enlaces ──────────────────────────────────────────────────── */}

      <Section
        title="A dónde contabiliza cada cosa"
        description="El motor pide un enlace, no una cuenta. Cambiarlo cambia dónde se asienta a partir del próximo asiento."
      >
        <p className="mb-3 rounded-campo bg-violeta-suave px-3 py-2.5 text-xs text-violeta-texto">
          Lo que ya está contabilizado <b>no se mueve</b> al cambiar un enlace: el
          libro dice lo que pasó cuando pasó. Si hace falta reclasificar el
          histórico, se hace con un asiento manual.
        </p>

        <ul className="divide-y divide-borde">
          {mappings.map((mapping) => (
            <li
              key={mapping.uuid}
              className="grid gap-2 py-2.5 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center"
            >
              <span className="min-w-0">
                <b className="cifra block text-xs font-semibold text-violeta-texto">
                  {mapping.mappingCode}
                </b>
                <span className="block text-sm text-tenue">
                  {mapping.description ?? "—"}
                </span>
              </span>

              <select
                value={mapping.accountUuid}
                onChange={(e) => moveMapping(mapping.mappingCode, e.target.value)}
                disabled={isBusy}
                aria-label={`Cuenta de ${mapping.mappingCode}`}
                className="h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-sm text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta disabled:opacity-50"
              >
                {movable.map((account) => (
                  <option key={account.uuid} value={account.uuid}>
                    {account.code} {account.name}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </Section>

      {/* ─── El diálogo de cuenta ─────────────────────────────────────────── */}

      {panel === "account" ? (
        <Modal
          title={editing ? `Cuenta ${editing.code}` : "Nueva cuenta"}
          subtitle={
            editing?.isSystem
              ? "Es una cuenta del sistema: el código no se puede cambiar y no se puede apagar."
              : undefined
          }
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
                onClick={submitAccount}
                disabled={
                  isBusy || code.trim().length === 0 || name.trim().length < 2
                }
                loading={isBusy}
                loadingText="Guardando…"
              >
                Guardar
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[140px_minmax(0,1fr)]">
              <TextField
                label="Código"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={editing?.isSystem}
                className="cifra"
                placeholder="5210"
              />
              <TextField
                label="Nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alquiler del local"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="acc-type"
                  className="block text-sm font-semibold text-texto"
                >
                  Grupo
                </label>
                <select
                  id="acc-type"
                  value={accountType}
                  onChange={(e) => {
                    const next = e.target.value as AccountType;
                    setAccountType(next);
                    // El lado natural se propone según el grupo: activo y gasto
                    // son deudoras, el resto acreedoras. Se puede cambiar —una
                    // depreciación acumulada es activo acreedor— pero acertar
                    // en el noventa por ciento de los casos ahorra un error.
                    setNormalBalance(
                      next === "ASSET" || next === "EXPENSE" ? "DEBIT" : "CREDIT",
                    );
                  }}
                  disabled={editing?.isSystem}
                  className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta disabled:opacity-50"
                >
                  {(
                    ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"] as const
                  ).map((type) => (
                    <option key={type} value={type}>
                      {ACCOUNT_TYPE[type].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="acc-balance"
                  className="block text-sm font-semibold text-texto"
                >
                  Lado natural
                </label>
                <select
                  id="acc-balance"
                  value={normalBalance}
                  onChange={(e) =>
                    setNormalBalance(e.target.value as NormalBalance)
                  }
                  disabled={editing?.isSystem}
                  className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta disabled:opacity-50"
                >
                  <option value="DEBIT">Deudora — el debe le suma</option>
                  <option value="CREDIT">Acreedora — el haber le suma</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="acc-parent"
                className="block text-sm font-semibold text-texto"
              >
                Dentro de
              </label>
              <select
                id="acc-parent"
                value={parentUuid}
                onChange={(e) => setParentUuid(e.target.value)}
                className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              >
                <option value="">Sin cuenta madre</option>
                {accounts
                  .filter(
                    (account) =>
                      account.isControl && account.uuid !== editing?.uuid,
                  )
                  .map((account) => (
                    <option key={account.uuid} value={account.uuid}>
                      {account.code} {account.name}
                    </option>
                  ))}
              </select>
              <p className="text-sm text-tenue">
                La cuenta madre suma los saldos de sus hijas en la balanza.
              </p>
            </div>

            {!editing?.isSystem ? (
              <label className="flex cursor-pointer items-start gap-3 rounded-campo border border-borde bg-superficie-2 p-3">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-violeta"
                />
                <span>
                  <b className="block text-sm font-semibold text-texto">
                    Encendida
                  </b>
                  <span className="block text-xs text-tenue">
                    Una cuenta apagada no aparece para elegir en un asiento
                    nuevo, pero su histórico se conserva. Las cuentas no se
                    borran: el mayor de los meses anteriores se quedaría sin
                    nombre.
                  </span>
                </span>
              </label>
            ) : null}

            {editing && editing.entryCount > 0 ? (
              <p className="text-xs text-tenue">
                Esta cuenta tiene {editing.entryCount} movimientos y un saldo de{" "}
                <b className="cifra font-semibold text-texto">
                  C$ {formatMoney(editing.balance)}
                </b>
                . Cambiar su grupo o su lado natural cambia cómo se presenta todo
                ese histórico.
              </p>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default ChartTab;
