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

export type CommissionRuleType =
  | "SALE_PERCENTAGE"
  | "FIXED_PER_SALE"
  | "FIXED_PER_ITEM"
  | "PRODUCT_PERCENTAGE"
  | "CATEGORY_PERCENTAGE"
  | "TARGET_BONUS";

export type CommissionStatus =
  | "PENDING"
  | "APPROVED"
  | "PAID"
  | "REVERSED"
  | "CANCELLED";

export type SettlementStatus = "DRAFT" | "PAID" | "CANCELLED";
export type CommissionOrder = "RECENT" | "AMOUNT" | "EMPLOYEE";

export interface CommissionSummaryRow {
  employeeUuid: string;
  employeeName: string;
  employeeCode: string | null;
  planName: string | null;
  planUuid: string | null;
  pending: number;
  approved: number;
  paid: number;
  clawbacks: number;
  owed: number;
  entryCount: number;
  saleCount: number;
  collectedBase: number;
  effectiveRate: number | null;
  sellsWithoutPlan: boolean;
  unassignedSaleCount: number;
}

export interface CommissionOverview {
  from: string;
  to: string;
  pending: number;
  approved: number;
  paid: number;
  clawbacks: number;
  owed: number;
  employeeCount: number;
  planCount: number;
  unaccruedSaleCount: number;
  unaccruedCollected: number;
  sellersWithoutPlan: number;
  rows: CommissionSummaryRow[];
}

export interface CommissionEntry {
  uuid: string;
  employeeUuid: string;
  employeeName: string;
  saleUuid: string | null;
  saleNumber: string | null;
  saleDate: string | null;
  saleTotal: number | null;
  collectedRatio: number | null;
  ruleType: CommissionRuleType | null;
  planName: string | null;
  baseAmount: number;
  rate: number | null;
  commissionAmount: number;
  isClawback: boolean;
  isBonus: boolean;
  status: CommissionStatus;
  calculatedAt: string;
  paidAt: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  notes: string | null;
  reversalReason: string | null;
  settlementNumber: string | null;
  settlementUuid: string | null;
  allowedActions: string[];
}

export interface CommissionEntriesView {
  data: CommissionEntry[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  filteredAmount: number;
  filteredEarned: number;
  filteredClawbacks: number;
}

export interface CommissionRule {
  uuid: string;
  ruleType: CommissionRuleType;
  percentage: number | null;
  fixedAmount: number | null;
  minimumAmount: number | null;
  targetAmount: number | null;
  productName: string | null;
  productVariantUuid: string | null;
  categoryName: string | null;
  categoryUuid: string | null;
  priority: number;
  isActive: boolean;
  entryCount: number;
  accruedAmount: number;
}

export interface CommissionPlan {
  uuid: string;
  name: string;
  code: string | null;
  description: string | null;
  isActive: boolean;
  ruleCount: number;
  employeeCount: number;
  accruedAmount: number;
  rules: CommissionRule[];
  employeeNames: string[];
}

export interface PlanAssignment {
  employeeUuid: string;
  employeeName: string;
  planUuid: string;
  planName: string;
  validFrom: string;
  validTo: string | null;
  isActive: boolean;
  isCurrent: boolean;
}

export interface CommissionSettlement {
  uuid: string;
  settlementNumber: string;
  employeeUuid: string;
  employeeName: string;
  periodStart: string;
  periodEnd: string;
  entryCount: number;
  totalAmount: number;
  status: SettlementStatus;
  paymentMethodName: string | null;
  reference: string | null;
  notes: string | null;
  paidAt: string | null;
  createdByName: string | null;
  paidByName: string | null;
  journalEntryNumber: string | null;
  allowedActions: string[];
}

export interface AccrualOutcome {
  employeeUuid: string;
  employeeName: string;
  created: number;
  clawbacks: number;
  unchanged: number;
  amount: number;
}

export interface CommissionResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const RESULT = `status uuid message`;

const ENTRY = `uuid employeeUuid employeeName saleUuid saleNumber saleDate
  saleTotal collectedRatio ruleType planName baseAmount rate commissionAmount
  isClawback isBonus status calculatedAt paidAt periodStart periodEnd notes
  reversalReason settlementNumber settlementUuid allowedActions`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

export const fetchCommissionOverview = (variables: {
  storeUuid: string;
  from: string;
  to: string;
  includeInactive?: boolean;
}): Promise<CommissionOverview> =>
  request<{ commissionOverview: CommissionOverview }>(
    `query CommissionOverview(
      $storeUuid: String, $from: String!, $to: String!,
      $includeInactive: Boolean
    ) {
      commissionOverview(
        storeUuid: $storeUuid, from: $from, to: $to,
        includeInactive: $includeInactive
      ) {
        from to pending approved paid clawbacks owed employeeCount planCount
        unaccruedSaleCount unaccruedCollected sellersWithoutPlan
        rows {
          employeeUuid employeeName employeeCode planName planUuid
          pending approved paid clawbacks owed entryCount saleCount
          collectedBase effectiveRate sellsWithoutPlan unassignedSaleCount
        }
      }
    }`,
    clean(variables),
  ).then((d) => d.commissionOverview);

export interface CommissionFilters {
  storeUuid: string;
  employeeUuid?: string;
  statuses?: CommissionStatus[];
  ruleTypes?: string[];
  planUuid?: string;
  from?: string;
  to?: string;
  minimumAmount?: number;
  maximumAmount?: number;
  clawbacksOnly?: boolean;
  bonusesOnly?: boolean;
  settledOnly?: boolean;
  search?: string;
  order?: CommissionOrder;
  page?: number;
  take?: number;
}

export const fetchCommissionEntries = (
  filters: CommissionFilters,
): Promise<CommissionEntriesView> =>
  request<{ commissionEntriesView: CommissionEntriesView }>(
    `query CommissionEntriesView(
      $storeUuid: String, $employeeUuid: String,
      $statuses: [CommissionStatus!], $ruleTypes: [String!], $planUuid: String,
      $from: String, $to: String, $minimumAmount: Float, $maximumAmount: Float,
      $clawbacksOnly: Boolean, $bonusesOnly: Boolean, $settledOnly: Boolean,
      $search: String, $order: CommissionOrder, $page: Int!, $take: Int!
    ) {
      commissionEntriesView(
        storeUuid: $storeUuid, employeeUuid: $employeeUuid,
        statuses: $statuses, ruleTypes: $ruleTypes, planUuid: $planUuid,
        from: $from, to: $to, minimumAmount: $minimumAmount,
        maximumAmount: $maximumAmount, clawbacksOnly: $clawbacksOnly,
        bonusesOnly: $bonusesOnly, settledOnly: $settledOnly, search: $search,
        order: $order, page: $page, take: $take
      ) {
        total currentPage lastPage filteredAmount filteredEarned
        filteredClawbacks
        data { ${ENTRY} }
      }
    }`,
    { page: 1, take: 25, ...clean(filters) },
  ).then((d) => d.commissionEntriesView);

export const fetchCommissionPlans = (variables: {
  storeUuid: string;
  includeInactive?: boolean;
}): Promise<CommissionPlan[]> =>
  request<{ commissionPlansView: CommissionPlan[] }>(
    `query CommissionPlansView($storeUuid: String, $includeInactive: Boolean) {
      commissionPlansView(
        storeUuid: $storeUuid, includeInactive: $includeInactive
      ) {
        uuid name code description isActive ruleCount employeeCount
        accruedAmount employeeNames
        rules {
          uuid ruleType percentage fixedAmount minimumAmount targetAmount
          productName productVariantUuid categoryName categoryUuid priority
          isActive entryCount accruedAmount
        }
      }
    }`,
    clean(variables),
  ).then((d) => d.commissionPlansView);

export const fetchPlanAssignments = (
  storeUuid: string,
): Promise<PlanAssignment[]> =>
  request<{ commissionAssignments: PlanAssignment[] }>(
    `query CommissionAssignments($storeUuid: String) {
      commissionAssignments(storeUuid: $storeUuid) {
        employeeUuid employeeName planUuid planName validFrom validTo isActive
        isCurrent
      }
    }`,
    { storeUuid },
  ).then((d) => d.commissionAssignments);

export const fetchSettlements = (variables: {
  storeUuid: string;
  employeeUuid?: string;
}): Promise<CommissionSettlement[]> =>
  request<{ commissionSettlements: CommissionSettlement[] }>(
    `query CommissionSettlements($storeUuid: String, $employeeUuid: String) {
      commissionSettlements(storeUuid: $storeUuid, employeeUuid: $employeeUuid) {
        uuid settlementNumber employeeUuid employeeName periodStart periodEnd
        entryCount totalAmount status paymentMethodName reference notes paidAt
        createdByName paidByName journalEntryNumber allowedActions
      }
    }`,
    clean(variables),
  ).then((d) => d.commissionSettlements);

// ─── Escritura ───────────────────────────────────────────────────────────────

/** Calcula lo devengado del rango. Devuelve el detalle por persona. */
export const accrueCommissions = (variables: {
  storeUuid: string;
  from: string;
  to: string;
}): Promise<AccrualOutcome[]> =>
  request<{ accrueCommissions: AccrualOutcome[] }>(
    `mutation AccrueCommissions(
      $storeUuid: String!, $from: String!, $to: String!
    ) {
      accrueCommissions(storeUuid: $storeUuid, from: $from, to: $to) {
        employeeUuid employeeName created clawbacks unchanged amount
      }
    }`,
    variables,
  ).then((d) => d.accrueCommissions);

export const saveCommissionPlan = (input: {
  storeUuid: string;
  uuid?: string;
  name: string;
  code?: string;
  description?: string;
  isActive?: boolean;
}): Promise<CommissionResult> =>
  request<{ saveCommissionPlan: CommissionResult }>(
    `mutation SaveCommissionPlan($input: CommissionPlanInput!) {
      saveCommissionPlan(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveCommissionPlan);

export const saveCommissionRule = (input: {
  storeUuid: string;
  planUuid: string;
  uuid?: string;
  ruleType: CommissionRuleType;
  percentage?: number;
  fixedAmount?: number;
  minimumAmount?: number;
  targetAmount?: number;
  productVariantUuid?: string;
  categoryUuid?: string;
  priority?: number;
  isActive?: boolean;
}): Promise<CommissionResult> =>
  request<{ saveCommissionRule: CommissionResult }>(
    `mutation SaveCommissionRule($input: CommissionRuleInput!) {
      saveCommissionRule(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveCommissionRule);

export const deactivateCommissionRule = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<CommissionResult> =>
  request<{ deactivateCommissionRule: CommissionResult }>(
    `mutation DeactivateCommissionRule($storeUuid: String!, $uuid: String!) {
      deactivateCommissionRule(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.deactivateCommissionRule);

export const assignCommissionPlan = (input: {
  storeUuid: string;
  employeeUuid: string;
  planUuid: string;
  validFrom: string;
  validTo?: string;
}): Promise<CommissionResult> =>
  request<{ assignCommissionPlan: CommissionResult }>(
    `mutation AssignCommissionPlan($input: AssignPlanInput!) {
      assignCommissionPlan(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.assignCommissionPlan);

export const endCommissionAssignment = (variables: {
  storeUuid: string;
  employeeUuid: string;
  planUuid: string;
  validTo: string;
}): Promise<CommissionResult> =>
  request<{ endCommissionAssignment: CommissionResult }>(
    `mutation EndCommissionAssignment(
      $storeUuid: String!, $employeeUuid: String!, $planUuid: String!,
      $validTo: String!
    ) {
      endCommissionAssignment(
        storeUuid: $storeUuid, employeeUuid: $employeeUuid,
        planUuid: $planUuid, validTo: $validTo
      ) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.endCommissionAssignment);

export interface SettlementRange {
  storeUuid: string;
  employeeUuid: string;
  from: string;
  to: string;
  notes?: string;
}

export const approveCommissions = (
  input: SettlementRange,
): Promise<CommissionResult> =>
  request<{ approveCommissions: CommissionResult }>(
    `mutation ApproveCommissions($input: SettlementInput!) {
      approveCommissions(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.approveCommissions);

export const unapproveCommissions = (
  input: SettlementRange,
): Promise<CommissionResult> =>
  request<{ unapproveCommissions: CommissionResult }>(
    `mutation UnapproveCommissions($input: SettlementInput!) {
      unapproveCommissions(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.unapproveCommissions);

export const cancelCommissionEntry = (variables: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<CommissionResult> =>
  request<{ cancelCommissionEntry: CommissionResult }>(
    `mutation CancelCommissionEntry(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      cancelCommissionEntry(
        storeUuid: $storeUuid, uuid: $uuid, reason: $reason
      ) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.cancelCommissionEntry);

export const createSettlement = (
  input: SettlementRange,
): Promise<CommissionResult> =>
  request<{ createCommissionSettlement: CommissionResult }>(
    `mutation CreateCommissionSettlement($input: SettlementInput!) {
      createCommissionSettlement(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createCommissionSettlement);

export const paySettlement = (variables: {
  storeUuid: string;
  uuid: string;
  paymentMethodUuid?: string;
  reference?: string;
}): Promise<CommissionResult> =>
  request<{ payCommissionSettlement: CommissionResult }>(
    `mutation PayCommissionSettlement(
      $storeUuid: String!, $uuid: String!, $paymentMethodUuid: String,
      $reference: String
    ) {
      payCommissionSettlement(
        storeUuid: $storeUuid, uuid: $uuid,
        paymentMethodUuid: $paymentMethodUuid, reference: $reference
      ) { ${RESULT} }
    }`,
    clean(variables),
  ).then((d) => d.payCommissionSettlement);

export const cancelSettlement = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<CommissionResult> =>
  request<{ cancelCommissionSettlement: CommissionResult }>(
    `mutation CancelCommissionSettlement($storeUuid: String!, $uuid: String!) {
      cancelCommissionSettlement(storeUuid: $storeUuid, uuid: $uuid) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.cancelCommissionSettlement);
