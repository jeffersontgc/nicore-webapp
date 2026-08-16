/**
 * Tipos del panel del console.
 *
 * Escritos a mano porque todavía no hay `graphql-codegen`. Cuando se monte,
 * estos se reemplazan por los generados: mantener una copia a mano de algo que
 * el esquema ya define se desincroniza en la primera migración.
 *
 * Espejo de `pos-be/src/dashboards/models/console-dashboard.ts`.
 */

/** Estado comercial de la suscripción. Espejo de `SubscriptionStatus`. */
export type SubscriptionStatus =
  | "TRIAL"
  | "ACTIVE"
  | "OVERDUE"
  | "SUSPENDED"
  | "CANCELLED";

/** Forma de cobro. El cobro es presencial: no hay pasarela. */
export type PlatformPaymentMethod = "CASH" | "TRANSFER" | "CHECK";

export interface PortfolioCounts {
  total: number;
  trial: number;
  active: number;
  overdue: number;
  suspended: number;
  cancelled: number;
  newThisMonth: number;
}

export interface CollectionsSummary {
  charged: number;
  collected: number;
  pending: number;
  chargeCount: number;
  paymentCount: number;
}

export interface OverdueSummary {
  storeCount: number;
  amount: number;
  oldestDays: number;
}

export interface TrialSummary {
  active: number;
  endingSoon: number;
  expired: number;
}

export interface ConsoleOverview {
  portfolio: PortfolioCounts;
  collections: CollectionsSummary;
  overdue: OverdueSummary;
  trials: TrialSummary;
  monthlyRecurring: number;
  generatedAt: string;
}

export interface PlanBreakdownRow {
  planCode: string;
  planName: string;
  storeCount: number;
  monthlyValue: number;
}

export interface StatusBreakdownRow {
  status: SubscriptionStatus;
  storeCount: number;
  monthlyValue: number;
}

export interface BusinessTypeBreakdownRow {
  code: string;
  name: string;
  storeCount: number;
}

export interface ConsolePortfolio {
  byPlan: PlanBreakdownRow[];
  byStatus: StatusBreakdownRow[];
  byBusinessType: BusinessTypeBreakdownRow[];
  total: number;
  monthlyRecurring: number;
}

export interface PaymentMethodRow {
  method: PlatformPaymentMethod;
  amount: number;
  count: number;
}

export interface ChargeStatusRow {
  status: string;
  count: number;
  amount: number;
}

export interface ConsoleCollections {
  summary: CollectionsSummary;
  byMethod: PaymentMethodRow[];
  byChargeStatus: ChargeStatusRow[];
  from: string;
  to: string;
}

export interface GrowthPoint {
  month: string;
  newStores: number;
  churnedStores: number;
  charged: number;
  collected: number;
}

export interface ConsoleGrowth {
  points: GrowthPoint[];
}

export interface TrialEndingRow {
  storeUuid: string;
  storeName: string;
  planName: string;
  trialEndsAt: string;
  daysLeft: number;
}

// ─── Respuestas de cada operación ───────────────────────────────────────────

export interface ConsoleOverviewData {
  consoleOverview: ConsoleOverview;
}

export interface ConsolePortfolioData {
  consolePortfolio: ConsolePortfolio;
}

export interface ConsoleGrowthData {
  consoleGrowth: ConsoleGrowth;
}

export interface ConsoleTrialsEndingData {
  consoleTrialsEnding: TrialEndingRow[];
}
