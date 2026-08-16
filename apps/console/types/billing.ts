import type { PlatformPaymentMethod } from "@/types/dashboard";

/**
 * Tipos del módulo de cobranza.
 *
 * Escritos a mano hasta que se monte `graphql-codegen`. Espejo de
 * `pos-be/src/billing/models/billing.ts`.
 */

/** Estado de cobro de un cargo. Espejo de `ChargeStatus`. */
export type ChargeStatus =
  | "PENDING"
  | "PARTIAL"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";

export interface ChargeListRow {
  uuid: string;
  storeUuid: string;
  storeName: string;
  planName: string | null;
  amount: number;
  paidAmount: number;
  /** Lo que falta por cobrar. Lo calcula el backend. */
  pending: number;
  currencyCode: string;
  status: ChargeStatus;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  /** Días desde el vencimiento; 0 si todavía no venció. */
  daysOverdue: number;
  issuedAt: string | null;
}

export interface ChargeListPaginated {
  data: ChargeListRow[];
  total: number;
  /** Saldo pendiente de todo el filtro, no de la página visible. */
  totalPending: number;
  currentPage: number | null;
  lastPage: number | null;
}

export interface PlatformChargesData {
  platformCharges: ChargeListPaginated;
}

export interface ChargePayment {
  uuid: string;
  amount: number;
  method: PlatformPaymentMethod;
  paidAt: string;
  receiptNumber: string | null;
  notes: string | null;
}

/** El detalle sí devuelve la entidad, con sus pagos anidados. */
export interface PlatformChargeDetail {
  uuid: string;
  amount: number;
  paidAmount: number;
  currencyCode: string;
  status: ChargeStatus;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  issuedAt: string | null;
  notes: string | null;
  store: { uuid: string; name: string };
  payments: ChargePayment[];
}

export interface PlatformChargeData {
  platformCharge: PlatformChargeDetail;
}

export interface PaymentRow {
  uuid: string;
  storeUuid: string;
  storeName: string;
  chargeUuid: string;
  amount: number;
  currencyCode: string;
  method: PlatformPaymentMethod;
  paidAt: string;
  receiptNumber: string | null;
  notes: string | null;
  periodStart: string;
  periodEnd: string;
}

export interface PlatformPaymentsData {
  platformPayments: {
    data: PaymentRow[];
    total: number;
    /** Suma de todo el filtro. */
    totalAmount: number;
    currentPage: number | null;
    lastPage: number | null;
  };
}

export interface CollectionSummaryData {
  collectionSummary: {
    dateFrom: string;
    dateTo: string;
    totalCollected: number;
    paymentCount: number;
    byMethod: {
      method: PlatformPaymentMethod;
      total: number;
      paymentCount: number;
    }[];
  };
}

export interface OverdueStoreRow {
  storeUuid: string;
  storeName: string;
  plan: string;
  totalDue: number;
  daysOverdue: number;
  oldestDueDate: string;
}

export interface OverdueStoresData {
  overdueStores: {
    data: OverdueStoreRow[];
    total: number;
    currentPage: number | null;
    lastPage: number | null;
  };
}

export interface ChargeGenerationRow {
  storeUuid: string;
  storeName: string;
  amount: number;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
}

export interface GenerateChargesData {
  generatePlatformCharges: {
    dryRun: boolean;
    generated: number;
    totalAmount: number;
    /** Suscripciones sin precio: ni pactado ni de lista. */
    skippedWithoutPrice: number;
    trialsConverted: number;
    rows: ChargeGenerationRow[];
  };
}

export interface RegisterPaymentInput {
  chargeUuid: string;
  amount: number;
  method: PlatformPaymentMethod;
  paidAt?: string;
  receiptNumber?: string;
  notes?: string;
}

export interface RefreshOverdueData {
  refreshOverdueStatuses: {
    chargesMarkedOverdue: number;
    storesMarkedOverdue: number;
    /** Volvieron a `ACTIVE` porque ya no tienen cargos vencidos. */
    storesBackToActive: number;
  };
}
