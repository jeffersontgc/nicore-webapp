"use client";

import React from "react";
import {
  cancelBankReconciliation,
  completeBankReconciliation,
  deleteBankTransaction,
  fetchBankMovements,
  fetchChartOfAccounts,
  fetchFinancialAccounts,
  fetchReconciliations,
  registerBankTransaction,
  saveFinancialAccount,
  setBankTransactionReconciled,
  startBankReconciliation,
  type BankMovement,
  type BankMovementsView,
  type BankMovementType,
  type ChartAccount,
  type FinancialAccount,
  type FinancialAccountType,
  type Reconciliation,
} from "@nicore/data";
import { DateRangeField } from "@nicore/ui";
import { Check, Landmark, Plus, Trash2 } from "lucide-react";

import type { TabProps } from "@/components/accounting/tab-props";
import Button from "@/components/ui/button";
import { Chip } from "@/components/ui/chip-group";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Pagination from "@/components/ui/pagination";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import TextField from "@/components/ui/text-field";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  BANK_MOVEMENT,
  FINANCIAL_ACCOUNT_TYPE,
  formatDate,
  formatMoney,
  RECONCILIATION_STATUS,
  toNumber,
} from "@/lib/accounting-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

const TAKE = 30;

/**
 * Bancos y conciliación.
 *
 * **Los movimientos se teclean del papel del banco.** No los genera el sistema,
 * y ahí está el punto: es justo lo que el sistema **no** sabe, y por eso hay algo
 * que conciliar. El saldo de la cuenta se recalcula con cada movimiento, así que
 * el número que se compara contra el estado nunca lo escribe una persona.
 *
 * **Una conciliación no cierra con diferencia.** Es toda su razón de ser: darla
 * por terminada sabiendo que sobran cuatrocientos córdobas es guardar el
 * problema en un cajón, y el cajón se abre en la auditoría. Si la diferencia es
 * real —una comisión que el banco cobró y nadie registró— se registra el
 * movimiento que falta y entonces cuadra.
 */
const BanksTab = ({ storeUuid, from, to, reload }: TabProps) => {
  const { today, monthStart } = useStoreToday();
  const [accounts, setAccounts] = React.useState<FinancialAccount[]>([]);
  const [chart, setChart] = React.useState<ChartAccount[]>([]);
  const [recs, setRecs] = React.useState<Reconciliation[]>([]);
  const [chosen, setChosen] = React.useState<string>("");
  const [pendingOnly, setPendingOnly] = React.useState<boolean>(false);
  const [page, setPage] = React.useState<number>(1);
  const [movements, setMovements] = React.useState<BankMovementsView | null>(
    null,
  );

  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const [loadedToken, setLoadedToken] = React.useState<number>(-1);
  const isLoading = loadedToken !== reloadToken;

  const [panel, setPanel] = React.useState<
    null | "account" | "movement" | "reconcile"
  >(null);
  const [editing, setEditing] = React.useState<FinancialAccount | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  // La cuenta
  const [name, setName] = React.useState<string>("");
  const [accountKind, setAccountKind] =
    React.useState<FinancialAccountType>("BANK");
  const [bankName, setBankName] = React.useState<string>("");
  const [accountNumber, setAccountNumber] = React.useState<string>("");
  const [accountingUuid, setAccountingUuid] = React.useState<string>("");
  const [openingBalance, setOpeningBalance] = React.useState<string>("0");

  // El movimiento
  const [movementDate, setMovementDate] = React.useState<string>(() => today());
  const [movementType, setMovementType] =
    React.useState<BankMovementType>("DEPOSIT");
  const [amount, setAmount] = React.useState<string>("");
  const [increases, setIncreases] = React.useState<boolean>(true);
  const [reference, setReference] = React.useState<string>("");
  const [movementNote, setMovementNote] = React.useState<string>("");

  // La conciliación
  const [statementFrom, setStatementFrom] = React.useState<string>(() => monthStart());
  const [statementTo, setStatementTo] = React.useState<string>(() => today());
  const [openingStatement, setOpeningStatement] = React.useState<string>("");
  const [closingStatement, setClosingStatement] = React.useState<string>("");

  React.useEffect((): (() => void) => {
    let alive = true;

    void Promise.all([
      fetchFinancialAccounts(storeUuid),
      fetchReconciliations(storeUuid),
      fetchChartOfAccounts({ storeUuid }),
    ])
      .then(([loadedAccounts, loadedRecs, loadedChart]) => {
        if (!alive) return;
        setAccounts(loadedAccounts);
        setRecs(loadedRecs);
        setChart(loadedChart.filter((item) => item.allowManualEntries));
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (alive) setLoadedToken(reloadToken);
      });

    return (): void => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  // La cuenta activa se deriva: la primera con movimientos pendientes, o la
  // primera. Fijarla con un efecto sería escribir estado durante el render.
  const activeAccount =
    accounts.find((item) => item.uuid === chosen) ??
    accounts.find((item) => item.pendingCount > 0) ??
    accounts[0] ??
    null;

  React.useEffect((): (() => void) => {
    if (!activeAccount) return () => undefined;
    let alive = true;

    void fetchBankMovements({
      storeUuid,
      financialAccountUuid: activeAccount.uuid,
      pendingOnly,
      page,
      take: TAKE,
    })
      .then((loaded) => {
        if (alive) setMovements(loaded);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      });

    return (): void => {
      alive = false;
    };
    // `activeAccount` se deriva de `accounts`; lo que importa para recargar es
    // su uuid, que si esta en la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeUuid, activeAccount?.uuid, pendingOnly, page, reloadToken]);

  const toastTimer = React.useRef<number | null>(null);
  const notify = (message: string | null): void => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  };

  const refresh = (message: string | null): void => {
    setPanel(null);
    setEditing(null);
    notify(message);
    setReloadToken((token) => token + 1);
    reload();
  };

  const run = (
    action: () => Promise<{ message: string | null }>,
    inPanel = true,
  ): void => {
    setIsBusy(true);
    setPanelError(null);
    void action()
      .then((result) => refresh(result.message))
      .catch((error: unknown) => {
        const message = errorText(error);
        if (inPanel) setPanelError(message);
        else setLoadError(message);
      })
      .finally(() => setIsBusy(false));
  };

  const openAccount = (account: FinancialAccount | null): void => {
    setEditing(account);
    setPanelError(null);
    setName(account?.name ?? "");
    setAccountKind(account?.type ?? "BANK");
    setBankName(account?.bankName ?? "");
    setAccountNumber(account?.accountNumber ?? "");
    setAccountingUuid(
      account?.accountingAccountCode
        ? (chart.find((item) => item.code === account.accountingAccountCode)
            ?.uuid ?? "")
        : (chart.find((item) => item.code === "1102")?.uuid ?? ""),
    );
    setOpeningBalance(String(account?.openingBalance ?? 0));
    setPanel("account");
  };

  const openRec = (): void => {
    setPanelError(null);
    setStatementFrom(from);
    setStatementTo(to);
    setOpeningStatement("");
    setClosingStatement("");
    setPanel("reconcile");
  };

  const openRecOfAccount = activeAccount
    ? recs.find(
        (item) =>
          item.uuid === activeAccount.openReconciliationUuid &&
          item.status !== "COMPLETED",
      )
    : undefined;

  return (
    <div className="space-y-4">
      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-tarjeta border border-exito/30 bg-exito-suave px-4 py-3 text-sm font-medium text-exito-texto"
        >
          {toast}
        </p>
      ) : null}

      {loadError ? <ErrorNote message={loadError} /> : null}

      {/* ─── Las cuentas ──────────────────────────────────────────────────── */}

      <Section
        title="Cuentas bancarias y caja fuerte"
        description="El saldo lo mueven los movimientos, no se escribe a mano: si no, no serviría para conciliar."
        aside={
          <Button size="md" onClick={() => openAccount(null)}>
            <Plus size={16} aria-hidden="true" />
            Nueva cuenta
          </Button>
        }
      >
        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {accounts.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title="Todavía no hay cuentas"
              description="Añadí la cuenta del banco para poder conciliar su estado contra el sistema."
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {accounts.map((account) => {
                const isActive = activeAccount?.uuid === account.uuid;
                return (
                  <li key={account.uuid}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setChosen(account.uuid);
                        setPage(1);
                      }}
                      className={`w-full rounded-campo border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                        isActive
                          ? "border-violeta bg-violeta-suave"
                          : "border-borde bg-superficie-2 hover:border-violeta"
                      }`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0">
                          <TruncatedText className="text-sm font-semibold text-texto">
                            {account.name}
                          </TruncatedText>
                          <TruncatedText className="text-[11px] text-tenue">
                            {FINANCIAL_ACCOUNT_TYPE[account.type]}
                            {account.bankName ? ` · ${account.bankName}` : ""}
                            {account.accountNumber
                              ? ` · ${account.accountNumber}`
                              : ""}
                          </TruncatedText>
                        </span>
                        {account.pendingCount > 0 ? (
                          <StatusChip
                            tone="aviso"
                            label={`${account.pendingCount} sin marcar`}
                          />
                        ) : null}
                      </span>

                      <b className="cifra mt-2 block text-lg font-bold text-texto">
                        {account.currencyCode} {formatMoney(account.currentBalance)}
                      </b>
                      <span className="block text-[11px] text-tenue">
                        {account.lastReconciledUntil
                          ? `conciliada hasta el ${formatDate(account.lastReconciledUntil)}`
                          : "nunca conciliada"}
                        {account.accountingAccountCode
                          ? ` · cuenta ${account.accountingAccountCode}`
                          : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Section>

      {/* ─── Los movimientos ──────────────────────────────────────────────── */}

      {activeAccount ? (
        <Section
          title={`Movimientos de ${activeAccount.name}`}
          description="Tecleados del estado de cuenta del banco. Marcá los que aparecen en el papel."
          aside={
            <div className="flex flex-wrap gap-1.5">
              <Chip
                label="Solo sin marcar"
                isActive={pendingOnly}
                onClick={() => {
                  setPendingOnly((value) => !value);
                  setPage(1);
                }}
              />
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  setPanelError(null);
                  setMovementDate(today());
                  setMovementType("DEPOSIT");
                  setAmount("");
                  setIncreases(true);
                  setReference("");
                  setMovementNote("");
                  setPanel("movement");
                }}
              >
                <Plus size={15} aria-hidden="true" />
                Movimiento
              </Button>
              <Button size="md" variant="secondary" onClick={openAccount.bind(null, activeAccount)}>
                Editar cuenta
              </Button>
            </div>
          }
          flush
        >
          {movements && movements.data.length > 0 ? (
            <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
              <span className="text-tenue">
                {movements.total} movimientos
              </span>
              <span className="text-tenue">
                Entró{" "}
                <b className="cifra font-semibold text-exito-texto">
                  <Money amount={movements.filteredIn} />
                </b>
              </span>
              <span className="text-tenue">
                Salió{" "}
                <b className="cifra font-semibold text-error-texto">
                  <Money amount={movements.filteredOut} />
                </b>
              </span>
              {movements.pendingCount > 0 ? (
                <span className="text-tenue">
                  Sin marcar{" "}
                  <b className="cifra font-semibold text-aviso-texto">
                    {movements.pendingCount}
                  </b>
                </span>
              ) : null}
            </div>
          ) : null}

          {movements && movements.data.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title={pendingOnly ? "Todo está marcado" : "Sin movimientos"}
              description={
                pendingOnly
                  ? "No queda nada por conciliar en esta cuenta."
                  : "Tecleá los movimientos del estado de cuenta para poder conciliar."
              }
            />
          ) : movements ? (
            <>
              <ul className="divide-y divide-borde">
                {movements.data.map((movement: BankMovement) => (
                  <li
                    key={movement.uuid}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={movement.reconciled}
                        aria-label={`${movement.reconciled ? "Desmarcar" : "Marcar"} el movimiento del ${formatDate(movement.transactionDate)}`}
                        disabled={isBusy}
                        onClick={() =>
                          run(
                            () =>
                              setBankTransactionReconciled({
                                storeUuid,
                                uuid: movement.uuid,
                                reconciled: !movement.reconciled,
                              }),
                            false,
                          )
                        }
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-campo border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                          movement.reconciled
                            ? "border-exito bg-exito-suave text-exito-texto"
                            : "border-borde bg-superficie-2 text-tenue hover:border-violeta"
                        }`}
                      >
                        <Check size={15} aria-hidden="true" />
                      </button>

                      <span className="min-w-0">
                        <TruncatedText className="text-sm font-medium text-texto">
                          {BANK_MOVEMENT[movement.type].label}
                        </TruncatedText>
                        <span className="cifra block truncate text-xs text-tenue">
                          {formatDate(movement.transactionDate)}
                          {movement.reference ? ` · ${movement.reference}` : ""}
                          {movement.description
                            ? ` · ${movement.description}`
                            : ""}
                        </span>
                      </span>
                    </span>

                    <span className="flex shrink-0 items-center gap-3">
                      <b
                        className={`cifra text-sm font-semibold ${
                          movement.signedAmount < 0 ? "text-error-texto" : "text-exito-texto"
                        }`}
                      >
                        {movement.signedAmount < 0 ? "−" : "+"}
                        {formatMoney(movement.amount)}
                      </b>
                      <button
                        type="button"
                        aria-label="Borrar el movimiento"
                        disabled={isBusy || movement.reconciled}
                        title={
                          movement.reconciled
                            ? "Está conciliado: desmarcalo antes de borrarlo"
                            : "Borrar el movimiento"
                        }
                        onClick={() =>
                          run(
                            () =>
                              deleteBankTransaction({
                                storeUuid,
                                uuid: movement.uuid,
                              }),
                            false,
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-campo text-tenue transition-colors enabled:hover:bg-error-suave enabled:hover:text-error-texto disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <Pagination
                page={page}
                lastPage={movements.lastPage}
                total={movements.total}
                take={TAKE}
                onChange={setPage}
              />
            </>
          ) : null}
        </Section>
      ) : null}

      {/* ─── Las conciliaciones ───────────────────────────────────────────── */}

      {activeAccount ? (
        <Section
          title="Conciliaciones"
          description="El estado del banco contra el sistema. No cierra con diferencia."
          aside={
            openRecOfAccount ? (
              <div className="flex gap-1">
                <Button
                  size="md"
                  onClick={() =>
                    run(
                      () =>
                        completeBankReconciliation({
                          storeUuid,
                          uuid: openRecOfAccount.uuid,
                        }),
                      false,
                    )
                  }
                  disabled={isBusy}
                >
                  Terminar
                </Button>
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() =>
                    run(
                      () =>
                        cancelBankReconciliation({
                          storeUuid,
                          uuid: openRecOfAccount.uuid,
                        }),
                      false,
                    )
                  }
                  disabled={isBusy}
                >
                  Cancelar
                </Button>
              </div>
            ) : (
              <Button size="md" variant="secondary" onClick={openRec}>
                Conciliar
              </Button>
            )
          }
        >
          {recs.filter((item) => item.accountName === activeAccount.name)
            .length === 0 ? (
            <EmptyState
              icon={Landmark}
              title="Nunca se conció esta cuenta"
              description="Abrí una conciliación con el saldo inicial y final del estado de cuenta del banco."
            />
          ) : (
            <ul className="divide-y divide-borde">
              {recs
                .filter((item) => item.accountName === activeAccount.name)
                .map((rec) => (
                  <li
                    key={rec.uuid}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <b className="cifra text-sm font-medium text-texto">
                          {formatDate(rec.statementStartDate)} –{" "}
                          {formatDate(rec.statementEndDate)}
                        </b>
                        <StatusChip
                          tone={RECONCILIATION_STATUS[rec.status].tone}
                          label={RECONCILIATION_STATUS[rec.status].label}
                        />
                      </span>
                      <span className="block text-xs text-tenue">
                        Banco C$ {formatMoney(rec.closingBalance)} · sistema C${" "}
                        {formatMoney(rec.systemBalance)}
                        {rec.pendingCount > 0
                          ? ` · ${rec.pendingCount} sin marcar`
                          : ""}
                        {rec.completedByName
                          ? ` · cerrada por ${rec.completedByName}`
                          : ""}
                      </span>
                    </span>

                    <b
                      className={`cifra shrink-0 text-sm font-semibold ${
                        Math.abs(rec.differenceAmount) < 0.005
                          ? "text-exito-texto"
                          : "text-error-texto"
                      }`}
                    >
                      {Math.abs(rec.differenceAmount) < 0.005
                        ? "cuadra"
                        : `dif. ${formatMoney(rec.differenceAmount)}`}
                    </b>
                  </li>
                ))}
            </ul>
          )}
        </Section>
      ) : null}

      {/* ─── Diálogos ─────────────────────────────────────────────────────── */}

      {panel === "account" ? (
        <Modal
          title={editing ? editing.name : "Nueva cuenta"}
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
                onClick={() =>
                  run(() =>
                    saveFinancialAccount({
                      storeUuid,
                      ...(editing && { uuid: editing.uuid }),
                      name: name.trim(),
                      type: accountKind,
                      currencyCode: editing?.currencyCode ?? "NIO",
                      ...(bankName.trim() && { bankName: bankName.trim() }),
                      ...(accountNumber.trim() && {
                        accountNumber: accountNumber.trim(),
                      }),
                      ...(accountingUuid && {
                        accountingAccountUuid: accountingUuid,
                      }),
                      ...(!editing && {
                        openingBalance: toNumber(openingBalance),
                      }),
                    }),
                  )
                }
                disabled={isBusy || name.trim().length < 2}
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
            <TextField
              label="Nombre"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cuenta corriente BAC"
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="fa-type"
                  className="block text-xs font-semibold text-texto"
                >
                  Qué es
                </label>
                <select
                  id="fa-type"
                  value={accountKind}
                  onChange={(e) =>
                    setAccountKind(e.target.value as FinancialAccountType)
                  }
                  className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                >
                  {(["BANK", "CASH", "OTHER"] as const).map((kind) => (
                    <option key={kind} value={kind}>
                      {FINANCIAL_ACCOUNT_TYPE[kind]}
                    </option>
                  ))}
                </select>
              </div>

              <TextField
                label="Banco"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="BAC, Lafise, BANPRO…"
              />
            </div>

            <TextField
              label="Número de cuenta"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="cifra"
            />

            <div className="space-y-1.5">
              <label
                htmlFor="fa-account"
                className="block text-xs font-semibold text-texto"
              >
                Cuenta contable
              </label>
              <select
                id="fa-account"
                value={accountingUuid}
                onChange={(e) => setAccountingUuid(e.target.value)}
                className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
              >
                <option value="">Sin enlazar</option>
                {chart.map((account) => (
                  <option key={account.uuid} value={account.uuid}>
                    {account.code} {account.name}
                  </option>
                ))}
              </select>
              <p className="text-sm text-tenue">
                Contra qué cuenta del plan se lee esta cuenta en el balance.
              </p>
            </div>

            {!editing ? (
              <TextField
                label="Saldo inicial"
                type="text"
                inputMode="decimal"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="cifra"
                helper="Solo se pide en el alta. Después lo mueven los movimientos: dejarlo editable lo convertiría en un número que alguien escribe, y no serviría para conciliar."
              />
            ) : null}
          </div>
        </Modal>
      ) : null}

      {panel === "movement" && activeAccount ? (
        <Modal
          title="Movimiento del banco"
          subtitle={`En ${activeAccount.name}. Tecleado del estado de cuenta.`}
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
                onClick={() =>
                  run(() =>
                    registerBankTransaction({
                      storeUuid,
                      input: {
                        financialAccountUuid: activeAccount.uuid,
                        transactionDate: movementDate,
                        type: movementType,
                        amount: toNumber(amount),
                        ...(BANK_MOVEMENT[movementType].increases === null && {
                          increases,
                        }),
                        ...(reference.trim() && { reference: reference.trim() }),
                        ...(movementNote.trim() && {
                          description: movementNote.trim(),
                        }),
                      },
                    }),
                  )
                }
                disabled={isBusy || toNumber(amount) <= 0}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Registrar
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Fecha"
                type="date"
                value={movementDate}
                max={today()}
                onChange={(e) => setMovementDate(e.target.value)}
                className="cifra"
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="bt-type"
                  className="block text-xs font-semibold text-texto"
                >
                  Qué fue
                </label>
                <select
                  id="bt-type"
                  value={movementType}
                  onChange={(e) =>
                    setMovementType(e.target.value as BankMovementType)
                  }
                  className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                >
                  {(
                    Object.keys(BANK_MOVEMENT) as Array<BankMovementType>
                  ).map((type) => (
                    <option key={type} value={type}>
                      {BANK_MOVEMENT[type].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <TextField
              label="Monto"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="cifra"
              helper="Siempre en positivo: el tipo de movimiento dice si entra o sale."
            />

            {/* Solo el ajuste y "otro" pueden ir en las dos direcciones; el
                resto ya llevan la suya, y preguntarla sería invitar a
                contradecirla. */}
            {BANK_MOVEMENT[movementType].increases === null ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold text-texto">
                  De qué lado
                </legend>
                {[
                  { value: true, label: "Entra a la cuenta" },
                  { value: false, label: "Sale de la cuenta" },
                ].map((option) => (
                  <label
                    key={String(option.value)}
                    className={`flex cursor-pointer items-center gap-3 rounded-campo border p-3 text-sm transition-colors ${
                      increases === option.value
                        ? "border-violeta bg-violeta-suave text-violeta-texto"
                        : "border-borde bg-superficie-2 text-texto"
                    }`}
                  >
                    <input
                      type="radio"
                      name="direccion"
                      checked={increases === option.value}
                      onChange={() => setIncreases(option.value)}
                      className="size-4 accent-violeta"
                    />
                    {option.label}
                  </label>
                ))}
              </fieldset>
            ) : (
              <p className="rounded-campo bg-superficie-2 px-3 py-2 text-xs text-tenue">
                {BANK_MOVEMENT[movementType].increases
                  ? "Este movimiento suma al saldo."
                  : "Este movimiento resta del saldo."}
              </p>
            )}

            <TextField
              label="Referencia"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Nº de transacción del banco"
            />

            <TextField
              label="Nota"
              value={movementNote}
              onChange={(e) => setMovementNote(e.target.value)}
              placeholder="Comisión por manejo de cuenta"
            />
          </div>
        </Modal>
      ) : null}

      {panel === "reconcile" && activeAccount ? (
        <Modal
          title="Conciliar con el banco"
          subtitle={activeAccount.name}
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
                onClick={() =>
                  run(() =>
                    startBankReconciliation({
                      storeUuid,
                      input: {
                        financialAccountUuid: activeAccount.uuid,
                        statementStartDate: statementFrom,
                        statementEndDate: statementTo,
                        openingBalance: toNumber(openingStatement),
                        closingBalance: toNumber(closingStatement),
                      },
                    }),
                  )
                }
                disabled={
                  isBusy ||
                  closingStatement.trim() === "" ||
                  statementFrom === "" ||
                  statementTo === ""
                }
                loading={isBusy}
                loadingText="Abriendo…"
              >
                Abrir la conciliación
              </Button>
            </>
          }
        >
          {panelError ? <ErrorNote message={panelError} /> : null}

          <p className="text-sm text-tenue">
            Copiá del estado de cuenta del banco el período y los dos saldos. El
            sistema calcula el suyo con los movimientos registrados y enseña la
            diferencia; mientras haya diferencia, la conciliación no cierra.
          </p>

          <div className="mt-4 space-y-4">
            <DateRangeField
              size="form"
              label="El período del estado"
              from={statementFrom}
              to={statementTo}
              onChange={(range) => {
                setStatementFrom(range.from);
                setStatementTo(range.to);
              }}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Saldo inicial del estado"
                type="text"
                inputMode="decimal"
                value={openingStatement}
                onChange={(e) => setOpeningStatement(e.target.value)}
                className="cifra"
              />
              <TextField
                label="Saldo final del estado"
                type="text"
                inputMode="decimal"
                value={closingStatement}
                onChange={(e) => setClosingStatement(e.target.value)}
                className="cifra"
                helper={`El sistema dice C$ ${formatMoney(activeAccount.currentBalance)}`}
              />
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
};

export default BanksTab;
