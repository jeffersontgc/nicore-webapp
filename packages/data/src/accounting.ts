import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

// ─── Transporte ──────────────────────────────────────────────────────────────

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

const request = async <T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> => {
  const token = getAccessToken();
  if (!token) throw new Error("Sin sesión");

  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = (await response.json()) as GraphQLResponse<T>;
  if (json.errors?.length) throw new Error(json.errors[0].message);
  if (!json.data) throw new Error("El servidor no devolvió una respuesta.");
  return json.data;
};

const clean = <T extends object>(input: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type AccountType =
  | "ASSET"
  | "LIABILITY"
  | "EQUITY"
  | "REVENUE"
  | "EXPENSE";
export type NormalBalance = "DEBIT" | "CREDIT";
export type EntryStatus = "DRAFT" | "POSTED" | "VOIDED" | "REVERSED";
export type PeriodStatus = "OPEN" | "CLOSED" | "LOCKED";
export type JournalOrder = "RECENT" | "CHRONOLOGICAL" | "AMOUNT";
export type FinancialAccountType = "BANK" | "CASH" | "OTHER";
export type BankMovementType =
  | "DEPOSIT"
  | "WITHDRAWAL"
  | "FEE"
  | "INTEREST"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"
  | "ADJUSTMENT"
  | "OTHER";
export type ReconciliationStatus =
  | "DRAFT"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";
export type EntryAction = "EDIT" | "POST" | "VOID" | "REVERSE";

export interface AccountingOverview {
  isActive: boolean;
  accountCount: number;
  periodUuid: string | null;
  periodName: string | null;
  periodStatus: PeriodStatus | null;
  periodStart: string | null;
  periodEnd: string | null;
  pendingCount: number;
  pendingAmount: number;
  draftCount: number;
  totalDebit: number;
  totalCredit: number;
  outOfBalance: number;
  unclassifiedAmount: number;
  unclassifiedCount: number;
  revenue: number;
  costOfGoods: number;
  expenses: number;
  result: number;
  cashBalance: number;
  bankBalance: number;
  receivable: number;
  payable: number;
  inventory: number;
  taxDue: number;
}

export interface PendingSource {
  sourceType: string;
  label: string;
  count: number;
  amount: number;
  oldestDate: string | null;
  newestDate: string | null;
}

export interface JournalLine {
  lineNumber: number;
  accountUuid: string;
  accountCode: string;
  accountName: string;
  description: string | null;
  debit: number;
  credit: number;
  reference: string | null;
  partyName: string | null;
  partyKind: string | null;
}

export interface JournalEntry {
  uuid: string;
  entryNumber: string;
  entryDate: string;
  description: string | null;
  status: EntryStatus;
  journalCode: string;
  journalName: string;
  periodName: string | null;
  periodStatus: PeriodStatus | null;
  amount: number;
  lineCount: number;
  sourceType: string | null;
  sourceId: string | null;
  isManual: boolean;
  createdByName: string | null;
  postedByName: string | null;
  createdAt: string;
  postedAt: string | null;
  reversalNumber: string | null;
  allowedActions: EntryAction[];
  lines: JournalLine[] | null;
}

export interface JournalView {
  data: JournalEntry[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  filteredDebit: number;
  filteredCredit: number;
  draftCount: number;
}

export interface LedgerMovement {
  entryUuid: string;
  entryNumber: string;
  entryDate: string;
  description: string | null;
  journalCode: string;
  status: EntryStatus;
  debit: number;
  credit: number;
  runningBalance: number;
  reference: string | null;
  partyName: string | null;
}

export interface LedgerView {
  accountUuid: string;
  accountCode: string;
  accountName: string;
  accountType: AccountType;
  normalBalance: NormalBalance;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  data: LedgerMovement[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

export interface TrialBalanceRow {
  accountUuid: string;
  accountCode: string;
  accountName: string;
  accountType: AccountType;
  normalBalance: NormalBalance;
  depth: number;
  isControl: boolean;
  openingBalance: number;
  debit: number;
  credit: number;
  balance: number;
}

export interface TrialBalance {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  difference: number;
  totalDebitBalance: number;
  totalCreditBalance: number;
  balanceDifference: number;
  isBalanced: boolean;
  accountCount: number;
}

export interface StatementLine {
  accountUuid: string | null;
  accountCode: string | null;
  label: string;
  amount: number;
  previousAmount: number | null;
  change: number | null;
  shareOfRevenue: number | null;
  isTotal: boolean;
}

export interface IncomeStatement {
  from: string;
  to: string;
  revenue: number;
  returns: number;
  netRevenue: number;
  costOfGoods: number;
  grossProfit: number;
  grossMargin: number | null;
  operatingExpenses: number;
  otherIncome: number;
  netResult: number;
  netMargin: number | null;
  previousNetResult: number | null;
  resultChange: number | null;
  revenueLines: StatementLine[];
  costLines: StatementLine[];
  expenseLines: StatementLine[];
  hasPending: boolean;
  pendingCount: number;
}

export interface BalanceSheet {
  asOf: string;
  assets: number;
  liabilities: number;
  equity: number;
  periodResult: number;
  difference: number;
  isBalanced: boolean;
  assetLines: StatementLine[];
  liabilityLines: StatementLine[];
  equityLines: StatementLine[];
  hasPending: boolean;
  pendingCount: number;
}

export interface ChartAccount {
  uuid: string;
  code: string;
  name: string;
  accountType: AccountType;
  normalBalance: NormalBalance;
  description: string | null;
  parentCode: string | null;
  depth: number;
  isSystem: boolean;
  isControl: boolean;
  allowManualEntries: boolean;
  isActive: boolean;
  balance: number;
  entryCount: number;
  mappingCodes: string[];
}

export interface AccountMapping {
  uuid: string;
  mappingCode: string;
  description: string | null;
  accountUuid: string;
  accountCode: string;
  accountName: string;
  isActive: boolean;
}

export interface AccountingPeriod {
  uuid: string;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  entryCount: number;
  draftCount: number;
  totalDebit: number;
  result: number;
  closedAt: string | null;
  closedByName: string | null;
  isCurrent: boolean;
  allowedActions: string[];
}

export interface FinancialAccount {
  uuid: string;
  name: string;
  type: FinancialAccountType;
  currencyCode: string;
  accountNumber: string | null;
  bankName: string | null;
  branchName: string | null;
  accountingAccountCode: string | null;
  openingBalance: number;
  currentBalance: number;
  isActive: boolean;
  pendingCount: number;
  pendingAmount: number;
  lastMovementDate: string | null;
  openReconciliationUuid: string | null;
  lastReconciledUntil: string | null;
}

export interface BankMovement {
  uuid: string;
  transactionDate: string;
  type: BankMovementType;
  amount: number;
  signedAmount: number;
  reference: string | null;
  description: string | null;
  reconciled: boolean;
  reconciledAt: string | null;
  accountName: string;
  createdByName: string | null;
  journalEntryNumber: string | null;
}

export interface BankMovementsView {
  data: BankMovement[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  filteredIn: number;
  filteredOut: number;
  pendingCount: number;
}

export interface Reconciliation {
  uuid: string;
  accountName: string;
  statementStartDate: string;
  statementEndDate: string;
  openingBalance: number;
  closingBalance: number;
  systemBalance: number;
  differenceAmount: number;
  status: ReconciliationStatus;
  pendingCount: number;
  reconciledCount: number;
  createdByName: string | null;
  completedByName: string | null;
  completedAt: string | null;
  allowedActions: string[];
}

export interface PostingOutcome {
  sourceType: string;
  label: string;
  posted: number;
  skipped: number;
  amount: number;
}

export interface AccountingResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const RESULT = `status uuid message`;

const ENTRY = `uuid entryNumber entryDate description status journalCode
  journalName periodName periodStatus amount lineCount sourceType sourceId
  isManual createdByName postedByName createdAt postedAt reversalNumber
  allowedActions`;

const LINE = `lineNumber accountUuid accountCode accountName description
  debit credit reference partyName partyKind`;

const STATEMENT_LINE = `accountUuid accountCode label amount previousAmount
  change shareOfRevenue isTotal`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

export const fetchAccountingOverview = (
  storeUuid: string,
): Promise<AccountingOverview> =>
  request<{ accountingOverview: AccountingOverview }>(
    `query AccountingOverview($storeUuid: String) {
      accountingOverview(storeUuid: $storeUuid) {
        isActive accountCount periodUuid periodName periodStatus
        periodStart periodEnd pendingCount pendingAmount draftCount
        totalDebit totalCredit outOfBalance unclassifiedAmount unclassifiedCount
        revenue costOfGoods expenses result
        cashBalance bankBalance receivable payable inventory taxDue
      }
    }`,
    { storeUuid },
  ).then((d) => d.accountingOverview);

export const fetchAccountingPending = (variables: {
  storeUuid: string;
  from?: string;
  to?: string;
}): Promise<PendingSource[]> =>
  request<{ accountingPending: PendingSource[] }>(
    `query AccountingPending($storeUuid: String, $from: String, $to: String) {
      accountingPending(storeUuid: $storeUuid, from: $from, to: $to) {
        sourceType label count amount oldestDate newestDate
      }
    }`,
    clean(variables),
  ).then((d) => d.accountingPending);

export interface JournalFilters {
  storeUuid: string;
  search?: string;
  statuses?: EntryStatus[];
  journalCodes?: string[];
  accountUuid?: string;
  periodUuid?: string;
  from?: string;
  to?: string;
  sourceTypes?: string[];
  manualOnly?: boolean;
  minimumAmount?: number;
  maximumAmount?: number;
  createdByUuid?: string;
  order?: JournalOrder;
  page?: number;
  take?: number;
}

export const fetchJournal = (filters: JournalFilters): Promise<JournalView> =>
  request<{ journalView: JournalView }>(
    `query JournalView(
      $storeUuid: String, $search: String, $statuses: [JournalEntryStatus!],
      $journalCodes: [String!], $accountUuid: String, $periodUuid: String,
      $from: String, $to: String, $sourceTypes: [String!], $manualOnly: Boolean,
      $minimumAmount: Float, $maximumAmount: Float, $createdByUuid: String,
      $order: JournalOrder, $page: Int!, $take: Int!
    ) {
      journalView(
        storeUuid: $storeUuid, search: $search, statuses: $statuses,
        journalCodes: $journalCodes, accountUuid: $accountUuid,
        periodUuid: $periodUuid, from: $from, to: $to,
        sourceTypes: $sourceTypes, manualOnly: $manualOnly,
        minimumAmount: $minimumAmount, maximumAmount: $maximumAmount,
        createdByUuid: $createdByUuid, order: $order, page: $page, take: $take
      ) {
        total currentPage lastPage filteredDebit filteredCredit draftCount
        data { ${ENTRY} }
      }
    }`,
    { page: 1, take: 25, ...clean(filters) },
  ).then((d) => d.journalView);

export const fetchJournalEntry = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<JournalEntry> =>
  request<{ journalEntryDetail: JournalEntry }>(
    `query JournalEntryDetail($storeUuid: String, $uuid: String!) {
      journalEntryDetail(storeUuid: $storeUuid, uuid: $uuid) {
        ${ENTRY}
        lines { ${LINE} }
      }
    }`,
    variables,
  ).then((d) => d.journalEntryDetail);

export const fetchGeneralLedger = (variables: {
  storeUuid: string;
  accountUuid: string;
  from: string;
  to: string;
  page?: number;
  take?: number;
  includeDrafts?: boolean;
}): Promise<LedgerView> =>
  request<{ ledgerView: LedgerView }>(
    `query LedgerView(
      $storeUuid: String, $accountUuid: String!, $from: String!, $to: String!,
      $page: Int!, $take: Int!, $includeDrafts: Boolean
    ) {
      ledgerView(
        storeUuid: $storeUuid, accountUuid: $accountUuid, from: $from, to: $to,
        page: $page, take: $take, includeDrafts: $includeDrafts
      ) {
        accountUuid accountCode accountName accountType normalBalance
        openingBalance totalDebit totalCredit closingBalance
        total currentPage lastPage
        data {
          entryUuid entryNumber entryDate description journalCode status
          debit credit runningBalance reference partyName
        }
      }
    }`,
    { page: 1, take: 100, ...clean(variables) },
  ).then((d) => d.ledgerView);

export interface StatementFilters {
  storeUuid: string;
  from: string;
  to: string;
  includeEmpty?: boolean;
  includeDrafts?: boolean;
  compare?: boolean;
}

export const fetchTrialBalance = (
  variables: StatementFilters,
): Promise<TrialBalance> =>
  request<{ trialBalance: TrialBalance }>(
    `query TrialBalanceView(
      $storeUuid: String, $from: String!, $to: String!,
      $includeEmpty: Boolean, $includeDrafts: Boolean
    ) {
      trialBalance(
        storeUuid: $storeUuid, from: $from, to: $to,
        includeEmpty: $includeEmpty, includeDrafts: $includeDrafts
      ) {
        totalDebit totalCredit difference
        totalDebitBalance totalCreditBalance balanceDifference
        isBalanced accountCount
        rows {
          accountUuid accountCode accountName accountType normalBalance
          depth isControl openingBalance debit credit balance
        }
      }
    }`,
    clean(variables),
  ).then((d) => d.trialBalance);

export const fetchIncomeStatement = (
  variables: StatementFilters,
): Promise<IncomeStatement> =>
  request<{ incomeStatement: IncomeStatement }>(
    `query IncomeStatementView(
      $storeUuid: String, $from: String!, $to: String!,
      $includeDrafts: Boolean, $compare: Boolean
    ) {
      incomeStatement(
        storeUuid: $storeUuid, from: $from, to: $to,
        includeDrafts: $includeDrafts, compare: $compare
      ) {
        from to revenue returns netRevenue costOfGoods grossProfit grossMargin
        operatingExpenses otherIncome netResult netMargin
        previousNetResult resultChange hasPending pendingCount
        revenueLines { ${STATEMENT_LINE} }
        costLines { ${STATEMENT_LINE} }
        expenseLines { ${STATEMENT_LINE} }
      }
    }`,
    clean(variables),
  ).then((d) => d.incomeStatement);

export const fetchBalanceSheet = (
  variables: StatementFilters,
): Promise<BalanceSheet> =>
  request<{ balanceSheet: BalanceSheet }>(
    `query BalanceSheetView(
      $storeUuid: String, $from: String!, $to: String!, $includeDrafts: Boolean
    ) {
      balanceSheet(
        storeUuid: $storeUuid, from: $from, to: $to,
        includeDrafts: $includeDrafts
      ) {
        asOf assets liabilities equity periodResult difference isBalanced
        hasPending pendingCount
        assetLines { ${STATEMENT_LINE} }
        liabilityLines { ${STATEMENT_LINE} }
        equityLines { ${STATEMENT_LINE} }
      }
    }`,
    clean(variables),
  ).then((d) => d.balanceSheet);

export const fetchChartOfAccounts = (variables: {
  storeUuid: string;
  search?: string;
  includeInactive?: boolean;
}): Promise<ChartAccount[]> =>
  request<{ chartOfAccounts: ChartAccount[] }>(
    `query ChartOfAccounts(
      $storeUuid: String, $search: String, $includeInactive: Boolean
    ) {
      chartOfAccounts(
        storeUuid: $storeUuid, search: $search, includeInactive: $includeInactive
      ) {
        uuid code name accountType normalBalance description parentCode depth
        isSystem isControl allowManualEntries isActive balance entryCount
        mappingCodes
      }
    }`,
    clean(variables),
  ).then((d) => d.chartOfAccounts);

export const fetchAccountingMappings = (
  storeUuid: string,
): Promise<AccountMapping[]> =>
  request<{ accountingMappings: AccountMapping[] }>(
    `query AccountingMappings($storeUuid: String) {
      accountingMappings(storeUuid: $storeUuid) {
        uuid mappingCode description accountUuid accountCode accountName isActive
      }
    }`,
    { storeUuid },
  ).then((d) => d.accountingMappings);

export const fetchAccountingPeriods = (
  storeUuid: string,
): Promise<AccountingPeriod[]> =>
  request<{ accountingPeriodsView: AccountingPeriod[] }>(
    `query AccountingPeriodsView($storeUuid: String) {
      accountingPeriodsView(storeUuid: $storeUuid) {
        uuid name startDate endDate status entryCount draftCount totalDebit
        result closedAt closedByName isCurrent allowedActions
      }
    }`,
    { storeUuid },
  ).then((d) => d.accountingPeriodsView);

export const fetchFinancialAccounts = (
  storeUuid: string,
): Promise<FinancialAccount[]> =>
  request<{ financialAccountsView: FinancialAccount[] }>(
    `query FinancialAccountsView($storeUuid: String) {
      financialAccountsView(storeUuid: $storeUuid) {
        uuid name type currencyCode accountNumber bankName branchName
        accountingAccountCode openingBalance currentBalance isActive
        pendingCount pendingAmount lastMovementDate openReconciliationUuid
        lastReconciledUntil
      }
    }`,
    { storeUuid },
  ).then((d) => d.financialAccountsView);

export const fetchBankMovements = (filters: {
  storeUuid: string;
  financialAccountUuid?: string;
  types?: string[];
  from?: string;
  to?: string;
  pendingOnly?: boolean;
  search?: string;
  minimumAmount?: number;
  page?: number;
  take?: number;
}): Promise<BankMovementsView> =>
  request<{ bankTransactionsView: BankMovementsView }>(
    `query BankTransactionsView(
      $storeUuid: String, $financialAccountUuid: String, $types: [String!],
      $from: String, $to: String, $pendingOnly: Boolean, $search: String,
      $minimumAmount: Float, $page: Int!, $take: Int!
    ) {
      bankTransactionsView(
        storeUuid: $storeUuid, financialAccountUuid: $financialAccountUuid,
        types: $types, from: $from, to: $to, pendingOnly: $pendingOnly,
        search: $search, minimumAmount: $minimumAmount, page: $page, take: $take
      ) {
        total currentPage lastPage filteredIn filteredOut pendingCount
        data {
          uuid transactionDate type amount signedAmount reference description
          reconciled reconciledAt accountName createdByName journalEntryNumber
        }
      }
    }`,
    { page: 1, take: 30, ...clean(filters) },
  ).then((d) => d.bankTransactionsView);

export const fetchReconciliations = (
  storeUuid: string,
): Promise<Reconciliation[]> =>
  request<{ bankReconciliationsView: Reconciliation[] }>(
    `query BankReconciliationsView($storeUuid: String) {
      bankReconciliationsView(storeUuid: $storeUuid) {
        uuid accountName statementStartDate statementEndDate
        openingBalance closingBalance systemBalance differenceAmount status
        pendingCount reconciledCount createdByName completedByName completedAt
        allowedActions
      }
    }`,
    { storeUuid },
  ).then((d) => d.bankReconciliationsView);

// ─── Escritura ───────────────────────────────────────────────────────────────

export const activateAccounting = (
  storeUuid: string,
): Promise<AccountingResult> =>
  request<{ activateAccounting: AccountingResult }>(
    `mutation ActivateAccounting($storeUuid: String!) {
      activateAccounting(storeUuid: $storeUuid) { ${RESULT} }
    }`,
    { storeUuid },
  ).then((d) => d.activateAccounting);

/** Contabiliza todo lo que falte en el rango. Devuelve el detalle por origen. */
export const postAccountingEntries = (variables: {
  storeUuid: string;
  from: string;
  to: string;
}): Promise<PostingOutcome[]> =>
  request<{ postAccountingEntries: PostingOutcome[] }>(
    `mutation PostAccountingEntries(
      $storeUuid: String!, $from: String!, $to: String!
    ) {
      postAccountingEntries(storeUuid: $storeUuid, from: $from, to: $to) {
        sourceType label posted skipped amount
      }
    }`,
    variables,
  ).then((d) => d.postAccountingEntries);

export interface JournalLineInput {
  accountUuid: string;
  debit: number;
  credit: number;
  description?: string;
  reference?: string;
}

export interface JournalEntryInput {
  storeUuid: string;
  entryDate: string;
  description: string;
  journalCode?: string;
  reference?: string;
  lines: JournalLineInput[];
}

export const createJournalEntry = (
  input: JournalEntryInput,
): Promise<AccountingResult> =>
  request<{ createJournalEntry: AccountingResult }>(
    `mutation CreateJournalEntry($input: JournalEntryInput!) {
      createJournalEntry(input: $input) { ${RESULT} }
    }`,
    { input },
  ).then((d) => d.createJournalEntry);

export const updateJournalEntry = (variables: {
  uuid: string;
  input: JournalEntryInput;
}): Promise<AccountingResult> =>
  request<{ updateJournalEntry: AccountingResult }>(
    `mutation UpdateJournalEntry($uuid: String!, $input: JournalEntryInput!) {
      updateJournalEntry(uuid: $uuid, input: $input) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.updateJournalEntry);

export const postJournalEntry = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<AccountingResult> =>
  request<{ postJournalEntry: AccountingResult }>(
    `mutation PostJournalEntry($storeUuid: String!, $uuid: String!) {
      postJournalEntry(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.postJournalEntry);

export const voidJournalEntry = (variables: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<AccountingResult> =>
  request<{ voidJournalEntry: AccountingResult }>(
    `mutation VoidJournalEntry(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      voidJournalEntry(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.voidJournalEntry);

export const reverseJournalEntry = (variables: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<AccountingResult> =>
  request<{ reverseJournalEntry: AccountingResult }>(
    `mutation ReverseJournalEntry(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      reverseJournalEntry(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.reverseJournalEntry);

export const closeAccountingPeriod = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<AccountingResult> =>
  request<{ closeAccountingPeriod: AccountingResult }>(
    `mutation CloseAccountingPeriod($storeUuid: String!, $uuid: String!) {
      closeAccountingPeriod(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.closeAccountingPeriod);

export const reopenAccountingPeriod = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<AccountingResult> =>
  request<{ reopenAccountingPeriod: AccountingResult }>(
    `mutation ReopenAccountingPeriod($storeUuid: String!, $uuid: String!) {
      reopenAccountingPeriod(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.reopenAccountingPeriod);

export const lockAccountingPeriod = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<AccountingResult> =>
  request<{ lockAccountingPeriod: AccountingResult }>(
    `mutation LockAccountingPeriod($storeUuid: String!, $uuid: String!) {
      lockAccountingPeriod(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.lockAccountingPeriod);

export interface SaveAccountInput {
  storeUuid: string;
  uuid?: string;
  code: string;
  name: string;
  accountType: AccountType;
  normalBalance: NormalBalance;
  parentUuid?: string;
  description?: string;
  allowManualEntries?: boolean;
  isActive?: boolean;
}

export const saveAccount = (
  input: SaveAccountInput,
): Promise<AccountingResult> =>
  request<{ saveAccount: AccountingResult }>(
    `mutation SaveAccount($input: SaveAccountInput!) {
      saveAccount(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveAccount);

export const setAccountingMapping = (variables: {
  storeUuid: string;
  mappingCode: string;
  accountUuid: string;
}): Promise<AccountingResult> =>
  request<{ setAccountingMapping: AccountingResult }>(
    `mutation SetAccountingMapping(
      $storeUuid: String!, $mappingCode: String!, $accountUuid: String!
    ) {
      setAccountingMapping(
        storeUuid: $storeUuid, mappingCode: $mappingCode,
        accountUuid: $accountUuid
      ) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.setAccountingMapping);

export interface FinancialAccountInput {
  storeUuid: string;
  uuid?: string;
  name: string;
  type: FinancialAccountType;
  currencyCode: string;
  accountNumber?: string;
  bankName?: string;
  branchUuid?: string;
  accountingAccountUuid?: string;
  openingBalance?: number;
  isActive?: boolean;
}

export const saveFinancialAccount = (
  input: FinancialAccountInput,
): Promise<AccountingResult> =>
  request<{ saveFinancialAccount: AccountingResult }>(
    `mutation SaveFinancialAccount($input: FinancialAccountInput!) {
      saveFinancialAccount(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveFinancialAccount);

export const registerBankTransaction = (variables: {
  storeUuid: string;
  input: {
    financialAccountUuid: string;
    transactionDate: string;
    type: BankMovementType;
    amount: number;
    increases?: boolean;
    reference?: string;
    description?: string;
  };
}): Promise<AccountingResult> =>
  request<{ registerBankTransaction: AccountingResult }>(
    `mutation RegisterBankTransaction(
      $storeUuid: String!, $input: BankTransactionInput!
    ) {
      registerBankTransaction(storeUuid: $storeUuid, input: $input) {
        ${RESULT}
      }
    }`,
    { storeUuid: variables.storeUuid, input: clean(variables.input) },
  ).then((d) => d.registerBankTransaction);

export const deleteBankTransaction = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<AccountingResult> =>
  request<{ deleteBankTransaction: AccountingResult }>(
    `mutation DeleteBankTransaction($storeUuid: String!, $uuid: String!) {
      deleteBankTransaction(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.deleteBankTransaction);

export const startBankReconciliation = (variables: {
  storeUuid: string;
  input: {
    financialAccountUuid: string;
    statementStartDate: string;
    statementEndDate: string;
    openingBalance: number;
    closingBalance: number;
  };
}): Promise<AccountingResult> =>
  request<{ startBankReconciliation: AccountingResult }>(
    `mutation StartBankReconciliation(
      $storeUuid: String!, $input: StartReconciliationInput!
    ) {
      startBankReconciliation(storeUuid: $storeUuid, input: $input) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.startBankReconciliation);

export const setBankTransactionReconciled = (variables: {
  storeUuid: string;
  uuid: string;
  reconciled: boolean;
}): Promise<AccountingResult> =>
  request<{ setBankTransactionReconciled: AccountingResult }>(
    `mutation SetBankTransactionReconciled(
      $storeUuid: String!, $uuid: String!, $reconciled: Boolean!
    ) {
      setBankTransactionReconciled(
        storeUuid: $storeUuid, uuid: $uuid, reconciled: $reconciled
      ) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.setBankTransactionReconciled);

export const completeBankReconciliation = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<AccountingResult> =>
  request<{ completeBankReconciliation: AccountingResult }>(
    `mutation CompleteBankReconciliation($storeUuid: String!, $uuid: String!) {
      completeBankReconciliation(storeUuid: $storeUuid, uuid: $uuid) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.completeBankReconciliation);

export const cancelBankReconciliation = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<AccountingResult> =>
  request<{ cancelBankReconciliation: AccountingResult }>(
    `mutation CancelBankReconciliation($storeUuid: String!, $uuid: String!) {
      cancelBankReconciliation(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.cancelBankReconciliation);
