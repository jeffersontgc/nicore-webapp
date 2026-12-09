import type { VatCreditStatus } from "./fiscal-profile";
import { request } from "./graphql-client";
import {
  IR_WITHHOLDING_SUMMARY_SELECTION,
  type IrWithholdingInput,
  type IrWithholdingSummary,
} from "./ir-withholdings";

// ─── Transporte ──────────────────────────────────────────────────────────────

const clean = <T extends object>(input: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type ExpenseStatus =
  | "DRAFT"
  | "APPROVED"
  | "POSTED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "CANCELLED";

export type ExpenseDateField = "EXPENSE" | "DUE" | "CREATED";
export type ExpenseOrder = "RECENT" | "DUE" | "AMOUNT" | "CATEGORY";
export type ExpenseGrouping =
  | "CATEGORY"
  | "MONTH"
  | "BRANCH"
  | "SUPPLIER"
  | "PAYMENT_METHOD";

/** Lo que se puede hacer con un gasto. Lo decide el servidor. */
export type ExpenseAction = "EDIT" | "APPROVE" | "PAY" | "CANCEL";

export interface ExpenseRow {
  uuid: string;
  expenseNumber: string;
  status: ExpenseStatus;
  expenseDate: string;
  dueDate: string | null;
  branchName: string | null;
  supplierUuid: string | null;
  supplierName: string | null;
  employeeName: string | null;
  vendorReference: string | null;
  /** Fecha del papel del emisor. */
  vendorDocumentDate: string;
  vendorTaxId: string | null;
  vendorName: string | null;
  vatCreditStatus: VatCreditStatus;
  /** Ajuste por redondeo ya incluido en `taxTotal`. */
  taxAdjustment: number;
  description: string | null;
  categories: string | null;
  lineCount: number;
  subtotal: number;
  taxTotal: number;
  total: number;
  paidTotal: number;
  /** Ya neto de la retención IR: total − pagado − retenido. */
  outstanding: number;
  /** 0 sin retención activa. */
  withheldAmount: number;
  /** La retención activa; nulo si no hay. */
  irWithholding: IrWithholdingSummary | null;
  daysOverdue: number | null;
  createdByName: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  createdAt: string;
  paymentMethods: string | null;
  withoutReceipt: boolean;
}

export interface ExpensesView {
  data: ExpenseRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  /** Totales de todo el filtro, no de la página. */
  filteredTotal: number;
  filteredPaid: number;
  filteredOutstanding: number;
  filteredOverdue: number;
  pendingApprovalCount: number;
}

export interface ExpenseLineRow {
  categoryUuid: string;
  categoryName: string;
  description: string | null;
  quantity: number;
  unitAmount: number;
  taxAmount: number;
  /** Impuestos del catálogo de la línea; `[]` si no lleva. */
  taxUuids: string[];
  subtotal: number;
  total: number;
}

export interface ExpensePaymentRow {
  uuid: string;
  paidAt: string | null;
  amount: number;
  methodName: string | null;
  reference: string | null;
  status: string;
  createdByName: string | null;
  fromCashRegister: boolean;
}

export interface ExpenseDetail {
  expense: ExpenseRow;
  lines: ExpenseLineRow[];
  payments: ExpensePaymentRow[];
  allowedActions: ExpenseAction[];
}

export interface ExpenseGroupRow {
  uuid: string | null;
  label: string;
  count: number;
  total: number;
  outstanding: number;
  share: number;
}

export interface ExpenseCategoryRow {
  uuid: string;
  name: string;
  code: string | null;
  description: string | null;
  isActive: boolean;
  expenseCount: number;
  total: number;
  lastYear: number;
  lastUsedAt: string | null;
}

export interface ExpenseSummary {
  total: number;
  paid: number;
  outstanding: number;
  overdue: number;
  count: number;
  pendingApprovalCount: number;
  pendingApprovalTotal: number;
  reimbursementsOwed: number;
  withoutReceiptCount: number;
  averageAmount: number;
  previousTotal: number;
  change: number | null;
  paidFromCashRegister: number;
  groups: ExpenseGroupRow[];
}

export interface ExpenseResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const RESULT = `status uuid message`;

const EXPENSE_ROW = `uuid expenseNumber status expenseDate dueDate branchName
  supplierUuid supplierName employeeName vendorReference vendorDocumentDate
  vendorTaxId vendorName vatCreditStatus taxAdjustment description
  categories lineCount subtotal taxTotal total paidTotal outstanding
  daysOverdue createdByName approvedByName approvedAt createdAt
  paymentMethods withoutReceipt ${IR_WITHHOLDING_SUMMARY_SELECTION}`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

/** Todos los filtros de la lista. */
export interface ExpenseFilters {
  storeUuid: string;
  search?: string;
  statuses?: ExpenseStatus[];
  categoryUuids?: string[];
  branchUuid?: string;
  supplierUuid?: string;
  employeeUuid?: string;
  paymentMethodUuid?: string;
  createdByUuid?: string;
  dateField?: ExpenseDateField;
  from?: string;
  to?: string;
  minimumAmount?: number;
  maximumAmount?: number;
  unpaidOnly?: boolean;
  overdueOnly?: boolean;
  pendingApprovalOnly?: boolean;
  undatedOnly?: boolean;
  reimbursementsOnly?: boolean;
  withoutReceiptOnly?: boolean;
  order?: ExpenseOrder;
  page?: number;
  take?: number;
}

export const fetchExpenses = (
  filters: ExpenseFilters,
): Promise<ExpensesView> =>
  request<{ expensesView: ExpensesView }>(
    `query ExpensesView(
      $storeUuid: String, $search: String, $statuses: [String!],
      $categoryUuids: [String!], $branchUuid: String, $supplierUuid: String,
      $employeeUuid: String, $paymentMethodUuid: String, $createdByUuid: String,
      $dateField: ExpenseDateField, $from: String, $to: String,
      $minimumAmount: Float, $maximumAmount: Float,
      $unpaidOnly: Boolean, $overdueOnly: Boolean,
      $pendingApprovalOnly: Boolean, $undatedOnly: Boolean,
      $reimbursementsOnly: Boolean, $withoutReceiptOnly: Boolean,
      $order: ExpenseOrder, $page: Int!, $take: Int!
    ) {
      expensesView(
        storeUuid: $storeUuid, search: $search, statuses: $statuses,
        categoryUuids: $categoryUuids, branchUuid: $branchUuid,
        supplierUuid: $supplierUuid, employeeUuid: $employeeUuid,
        paymentMethodUuid: $paymentMethodUuid, createdByUuid: $createdByUuid,
        dateField: $dateField, from: $from, to: $to,
        minimumAmount: $minimumAmount, maximumAmount: $maximumAmount,
        unpaidOnly: $unpaidOnly, overdueOnly: $overdueOnly,
        pendingApprovalOnly: $pendingApprovalOnly, undatedOnly: $undatedOnly,
        reimbursementsOnly: $reimbursementsOnly,
        withoutReceiptOnly: $withoutReceiptOnly,
        order: $order, page: $page, take: $take
      ) {
        total currentPage lastPage
        filteredTotal filteredPaid filteredOutstanding filteredOverdue
        pendingApprovalCount
        data { ${EXPENSE_ROW} }
      }
    }`,
    { page: 1, take: 20, ...clean(filters) },
  ).then((d) => d.expensesView);

export const fetchExpenseDetail = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<ExpenseDetail> =>
  request<{ expenseDetail: ExpenseDetail }>(
    `query ExpenseDetail($storeUuid: String!, $uuid: String!) {
      expenseDetail(storeUuid: $storeUuid, uuid: $uuid) {
        allowedActions
        expense { ${EXPENSE_ROW} }
        lines {
          categoryUuid categoryName description quantity unitAmount
          taxAmount taxUuids subtotal total
        }
        payments {
          uuid paidAt amount methodName reference status createdByName
          fromCashRegister
        }
      }
    }`,
    variables,
  ).then((d) => d.expenseDetail);

export const fetchExpenseSummary = (filters: {
  storeUuid: string;
  branchUuid?: string;
  from?: string;
  to?: string;
  groupBy?: ExpenseGrouping;
}): Promise<ExpenseSummary> =>
  request<{ expenseSummary: ExpenseSummary }>(
    `query ExpenseSummary(
      $storeUuid: String, $branchUuid: String, $from: String, $to: String,
      $groupBy: ExpenseGrouping
    ) {
      expenseSummary(
        storeUuid: $storeUuid, branchUuid: $branchUuid,
        from: $from, to: $to, groupBy: $groupBy
      ) {
        total paid outstanding overdue count
        pendingApprovalCount pendingApprovalTotal reimbursementsOwed
        withoutReceiptCount averageAmount previousTotal change
        paidFromCashRegister
        groups { uuid label count total outstanding share }
      }
    }`,
    clean(filters),
  ).then((d) => d.expenseSummary);

export const fetchExpenseCategories = (variables: {
  storeUuid: string;
  includeInactive?: boolean;
}): Promise<ExpenseCategoryRow[]> =>
  request<{ expenseCategoriesView: ExpenseCategoryRow[] }>(
    `query ExpenseCategoriesView($storeUuid: String!, $includeInactive: Boolean) {
      expenseCategoriesView(
        storeUuid: $storeUuid, includeInactive: $includeInactive
      ) {
        uuid name code description isActive expenseCount total lastYear lastUsedAt
      }
    }`,
    variables,
  ).then((d) => d.expenseCategoriesView);

// ─── Escritura ───────────────────────────────────────────────────────────────

export interface ExpenseLineValues {
  categoryUuid: string;
  description?: string;
  quantity?: number;
  unitAmount: number;
  /** Impuestos del catálogo; omitido o `[]` es sin IVA. */
  taxUuids?: string[];
}

export const createExpense = (input: {
  storeUuid: string;
  branchUuid?: string;
  supplierUuid?: string;
  employeeUuid?: string;
  expenseDate: string;
  dueDate?: string;
  vendorReference?: string;
  /** Fecha del papel, `YYYY-MM-DD`; omitida = fecha del gasto. */
  vendorDocumentDate?: string;
  vendorTaxId?: string;
  vendorName?: string;
  /** Ajuste por redondeo, entre -1.00 y 1.00. */
  taxAdjustment?: number;
  description?: string;
  lines: ExpenseLineValues[];
  paidNow?: number;
  paymentMethodUuid?: string;
  /** Solo con `paidNow > 0`. */
  irWithholding?: IrWithholdingInput;
}): Promise<ExpenseResult> =>
  request<{ createExpense: ExpenseResult }>(
    `mutation CreateExpense($input: CreateExpenseInput!) {
      createExpense(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createExpense);

export const updateExpense = (input: {
  storeUuid: string;
  uuid: string;
  branchUuid?: string;
  supplierUuid?: string;
  employeeUuid?: string;
  expenseDate?: string;
  dueDate?: string;
  vendorReference?: string;
  /** `""` vuelve a la fecha del gasto. */
  vendorDocumentDate?: string;
  /** `""` lo borra (se vuelve a copiar de la ficha si hay proveedor). */
  vendorTaxId?: string;
  vendorName?: string;
  /** Solo junto con `lines`. */
  taxAdjustment?: number;
  description?: string;
  lines?: ExpenseLineValues[];
}): Promise<ExpenseResult> =>
  request<{ updateExpense: ExpenseResult }>(
    `mutation UpdateExpense($input: UpdateExpenseInput!) {
      updateExpense(input: $input) { ${RESULT} }
    }`,
    // Los textos se mandan aunque vayan vacíos: mandar `""` es cómo se borra
    // una referencia, y filtrarlo dejaría el dato viejo en su sitio.
    {
      input: Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      ),
    },
  ).then((d) => d.updateExpense);

export const approveExpense = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<ExpenseResult> =>
  request<{ approveExpense: ExpenseResult }>(
    `mutation ApproveExpense($storeUuid: String!, $uuid: String!) {
      approveExpense(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.approveExpense);

export const payExpense = (input: {
  storeUuid: string;
  uuid: string;
  amount: number;
  paymentMethodUuid?: string;
  reference?: string;
  /** Omitido = no retener (o ya hay una activa). */
  irWithholding?: IrWithholdingInput;
}): Promise<ExpenseResult> =>
  request<{ payExpense: ExpenseResult }>(
    `mutation PayExpense($input: PayExpenseInput!) {
      payExpense(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.payExpense);

export const cancelExpense = (variables: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<ExpenseResult> =>
  request<{ cancelExpense: ExpenseResult }>(
    `mutation CancelExpense(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      cancelExpense(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.cancelExpense);

export const saveExpenseCategory = (input: {
  storeUuid: string;
  uuid?: string;
  name: string;
  code?: string;
  description?: string;
  isActive?: boolean;
}): Promise<ExpenseResult> =>
  request<{ saveExpenseCategory: ExpenseResult }>(
    `mutation SaveExpenseCategory($input: ExpenseCategoryInput!) {
      saveExpenseCategory(input: $input) { ${RESULT} }
    }`,
    // `isActive` es booleano y `false` es válido, así que este input no pasa
    // por `clean`: lo filtraría justo cuando se apaga la categoría.
    {
      input: Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      ),
    },
  ).then((d) => d.saveExpenseCategory);
