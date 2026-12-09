import type { VatCreditStatus } from "./fiscal-profile";
import { request } from "./graphql-client";
import {
  IR_WITHHOLDING_SUMMARY_SELECTION,
  type IrWithholdingInput,
  type IrWithholdingSummary,
} from "./ir-withholdings";

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type PurchaseOrderStatus =
  | "DRAFT"
  | "SENT"
  | "CONFIRMED"
  | "PARTIALLY_RECEIVED"
  | "RECEIVED"
  | "CANCELLED"
  | "CLOSED";

export type PurchaseInvoiceStatus =
  | "DRAFT"
  | "RECEIVED"
  | "POSTED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "CREDIT"
  | "CANCELLED";

export interface PurchaseOrderRow {
  uuid: string;
  orderNumber: string;
  status: PurchaseOrderStatus;
  supplierUuid: string;
  supplierName: string;
  branchName: string;
  supplierReference: string | null;
  orderDate: string;
  expectedDate: string | null;
  lineCount: number;
  orderedTotal: number;
  receivedTotal: number;
  total: number;
  notes: string | null;
  createdAt: string;
}

export interface PurchaseReceiptRow {
  uuid: string;
  receiptNumber: string;
  status: string;
  supplierUuid: string;
  supplierName: string;
  branchName: string;
  orderNumber: string | null;
  deliveryReference: string | null;
  userName: string | null;
  lineCount: number;
  receivedQuantity: number;
  costTotal: number;
  /** `false` es lo que hay que reclamarle al proveedor. */
  isInvoiced: boolean;
  receivedAt: string | null;
  createdAt: string;
}

export interface PurchaseInvoiceRow {
  uuid: string;
  purchaseNumber: string;
  supplierInvoiceNumber: string | null;
  status: PurchaseInvoiceStatus;
  supplierUuid: string;
  supplierName: string;
  branchName: string;
  purchaseDate: string;
  /** Fecha del papel del proveedor. */
  supplierInvoiceDate: string;
  supplierTaxId: string | null;
  vatCreditStatus: VatCreditStatus;
  /** Ajuste por redondeo ya incluido en `taxTotal`. */
  taxAdjustment: number;
  dueDate: string | null;
  /** Días de atraso. Negativo si todavía no vence. Lo calcula el servidor. */
  daysOverdue: number | null;
  lineCount: number;
  subtotal: number;
  taxTotal: number;
  total: number;
  paidTotal: number;
  /** Ya neto de la retención IR: total − pagado − retenido. */
  pending: number;
  /** 0 sin retención activa. */
  withheldAmount: number;
  /** La retención activa; nulo si no hay. */
  irWithholding: IrWithholdingSummary | null;
  createdAt: string;
}

export interface PurchaseReturnRow {
  uuid: string;
  returnNumber: string;
  status: string;
  supplierName: string;
  branchName: string;
  purchaseNumber: string | null;
  reason: string | null;
  lineCount: number;
  subtotal: number;
  taxTotal: number;
  total: number;
  createdAt: string;
}

export interface PurchaseLine {
  variantUuid: string;
  productName: string;
  sku: string | null;
  unit: string;
  quantity: number;
  receivedQuantity: number;
  unitCost: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  batchNumber: string | null;
  expirationDate: string | null;
  notes: string | null;
}

export interface PurchasePaymentRow {
  uuid: string;
  amount: number;
  methodName: string | null;
  reference: string | null;
  userName: string | null;
  /** `true` si salió de la gaveta. Es lo que explica un arqueo corto. */
  fromCashDrawer: boolean;
  paidAt: string | null;
}

/** Lo que hay que pagar, agrupado por proveedor. */
export interface PayableRow {
  supplierUuid: string;
  supplierName: string;
  invoiceCount: number;
  pending: number;
  overdue: number;
  nextDueDate: string | null;
  worstDaysOverdue: number | null;
}

interface Page<T> {
  data: T[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

export type PurchaseOrderPage = Page<PurchaseOrderRow>;
export type PurchaseReceiptPage = Page<PurchaseReceiptRow>;
export type PurchaseReturnPage = Page<PurchaseReturnRow>;
export interface PurchaseInvoicePage extends Page<PurchaseInvoiceRow> {
  /** Lo que se debe con estos filtros, no solo en la página. */
  pendingTotal: number;
  overdueTotal: number;
}

// ─── Transporte ──────────────────────────────────────────────────────────────

const clean = <T extends object>(input: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

/** Como `clean` pero conserva los booleanos en `false`. */
const cleanWithFlags = <T extends object>(
  input: T,
  flags: string[],
): Record<string, unknown> => {
  const base = clean(input);
  for (const flag of flags) {
    const value = (input as Record<string, unknown>)[flag];
    if (typeof value === "boolean") base[flag] = value;
  }
  return base;
};

interface Success {
  status: string;
  uuid: string | null;
  message: string | null;
}

const SUCCESS = "status uuid message";
const LINE_FIELDS = `variantUuid productName sku unit quantity receivedQuantity
  unitCost discountAmount taxAmount total batchNumber expirationDate notes`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

export const fetchPurchaseOrders = (filters: {
  storeUuid: string;
  branchUuid?: string;
  supplierUuid?: string;
  search?: string;
  status?: PurchaseOrderStatus;
  pendingOnly?: boolean;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<PurchaseOrderPage> =>
  request<{ purchaseOrdersView: PurchaseOrderPage }>(
    `query PurchaseOrdersView(
      $storeUuid: String!, $branchUuid: String, $supplierUuid: String,
      $search: String, $status: PurchaseOrderStatus, $pendingOnly: Boolean,
      $from: String, $to: String, $page: Int, $take: Int
    ) {
      purchaseOrdersView(
        storeUuid: $storeUuid, branchUuid: $branchUuid, supplierUuid: $supplierUuid,
        search: $search, status: $status, pendingOnly: $pendingOnly,
        from: $from, to: $to, page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          uuid orderNumber status supplierUuid supplierName branchName
          supplierReference orderDate expectedDate
          lineCount orderedTotal receivedTotal total notes createdAt
        }
      }
    }`,
    cleanWithFlags(filters, ["pendingOnly"]),
  ).then((d) => d.purchaseOrdersView);

export const fetchPurchaseReceipts = (filters: {
  storeUuid: string;
  branchUuid?: string;
  supplierUuid?: string;
  search?: string;
  uninvoicedOnly?: boolean;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<PurchaseReceiptPage> =>
  request<{ purchaseReceipts: PurchaseReceiptPage }>(
    `query PurchaseReceipts(
      $storeUuid: String!, $branchUuid: String, $supplierUuid: String,
      $search: String, $uninvoicedOnly: Boolean, $from: String, $to: String,
      $page: Int, $take: Int
    ) {
      purchaseReceipts(
        storeUuid: $storeUuid, branchUuid: $branchUuid, supplierUuid: $supplierUuid,
        search: $search, uninvoicedOnly: $uninvoicedOnly, from: $from, to: $to,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          uuid receiptNumber status supplierUuid supplierName branchName
          orderNumber deliveryReference userName
          lineCount receivedQuantity costTotal isInvoiced receivedAt createdAt
        }
      }
    }`,
    cleanWithFlags(filters, ["uninvoicedOnly"]),
  ).then((d) => d.purchaseReceipts);

export const fetchPurchaseInvoices = (filters: {
  storeUuid: string;
  branchUuid?: string;
  supplierUuid?: string;
  search?: string;
  status?: PurchaseInvoiceStatus;
  unpaidOnly?: boolean;
  overdueOnly?: boolean;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<PurchaseInvoicePage> =>
  request<{ purchaseInvoices: PurchaseInvoicePage }>(
    `query PurchaseInvoices(
      $storeUuid: String!, $branchUuid: String, $supplierUuid: String,
      $search: String, $status: PurchaseStatus, $unpaidOnly: Boolean,
      $overdueOnly: Boolean, $from: String, $to: String, $page: Int, $take: Int
    ) {
      purchaseInvoices(
        storeUuid: $storeUuid, branchUuid: $branchUuid, supplierUuid: $supplierUuid,
        search: $search, status: $status, unpaidOnly: $unpaidOnly,
        overdueOnly: $overdueOnly, from: $from, to: $to, page: $page, take: $take
      ) {
        total currentPage lastPage pendingTotal overdueTotal
        data {
          uuid purchaseNumber supplierInvoiceNumber status
          supplierUuid supplierName branchName
          purchaseDate supplierInvoiceDate supplierTaxId vatCreditStatus
          taxAdjustment dueDate daysOverdue
          lineCount subtotal taxTotal total paidTotal pending createdAt
          ${IR_WITHHOLDING_SUMMARY_SELECTION}
        }
      }
    }`,
    cleanWithFlags(filters, ["unpaidOnly", "overdueOnly"]),
  ).then((d) => d.purchaseInvoices);

export const fetchPurchaseReturns = (filters: {
  storeUuid: string;
  supplierUuid?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<PurchaseReturnPage> =>
  request<{ purchaseReturns: PurchaseReturnPage }>(
    `query PurchaseReturns(
      $storeUuid: String!, $supplierUuid: String, $search: String,
      $from: String, $to: String, $page: Int, $take: Int
    ) {
      purchaseReturns(
        storeUuid: $storeUuid, supplierUuid: $supplierUuid, search: $search,
        from: $from, to: $to, page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          uuid returnNumber status supplierName branchName purchaseNumber
          reason lineCount subtotal taxTotal total createdAt
        }
      }
    }`,
    clean(filters),
  ).then((d) => d.purchaseReturns);

export const fetchPayables = (storeUuid: string): Promise<PayableRow[]> =>
  request<{ purchasePayables: PayableRow[] }>(
    `query PurchasePayables($storeUuid: String!) {
      purchasePayables(storeUuid: $storeUuid) {
        supplierUuid supplierName invoiceCount pending overdue
        nextDueDate worstDaysOverdue
      }
    }`,
    { storeUuid },
  ).then((d) => d.purchasePayables);

const lineQuery = (name: string) =>
  `query ${name}Lines($storeUuid: String!, $uuid: String!) {
    ${name}Lines(storeUuid: $storeUuid, uuid: $uuid) { ${LINE_FIELDS} }
  }`;

export const fetchOrderLines = (
  storeUuid: string,
  uuid: string,
): Promise<PurchaseLine[]> =>
  request<{ purchaseOrderLines: PurchaseLine[] }>(
    lineQuery("purchaseOrder"),
    { storeUuid, uuid },
  ).then((d) => d.purchaseOrderLines);

export const fetchReceiptLines = (
  storeUuid: string,
  uuid: string,
): Promise<PurchaseLine[]> =>
  request<{ purchaseReceiptLines: PurchaseLine[] }>(
    lineQuery("purchaseReceipt"),
    { storeUuid, uuid },
  ).then((d) => d.purchaseReceiptLines);

export const fetchInvoiceLines = (
  storeUuid: string,
  uuid: string,
): Promise<PurchaseLine[]> =>
  request<{ purchaseInvoiceLines: PurchaseLine[] }>(
    lineQuery("purchaseInvoice"),
    { storeUuid, uuid },
  ).then((d) => d.purchaseInvoiceLines);

export const fetchPurchaseReturnLines = (
  storeUuid: string,
  uuid: string,
): Promise<PurchaseLine[]> =>
  request<{ purchaseReturnLines: PurchaseLine[] }>(
    lineQuery("purchaseReturn"),
    { storeUuid, uuid },
  ).then((d) => d.purchaseReturnLines);

export const fetchInvoicePayments = (
  storeUuid: string,
  uuid: string,
): Promise<PurchasePaymentRow[]> =>
  request<{ purchaseInvoicePayments: PurchasePaymentRow[] }>(
    `query PurchaseInvoicePayments($storeUuid: String!, $uuid: String!) {
      purchaseInvoicePayments(storeUuid: $storeUuid, uuid: $uuid) {
        uuid amount methodName reference userName fromCashDrawer paidAt
      }
    }`,
    { storeUuid, uuid },
  ).then((d) => d.purchaseInvoicePayments);

// ─── Escritura ───────────────────────────────────────────────────────────────

export const createPurchaseOrder = (input: {
  storeUuid: string;
  branchUuid: string;
  supplierUuid: string;
  expectedDate?: string;
  supplierReference?: string;
  notes?: string;
  lines: Array<{ variantUuid: string; quantity: number; unitCost?: number }>;
}): Promise<Success> =>
  request<{ createPurchaseOrder: Success }>(
    `mutation CreatePurchaseOrder($input: CreatePurchaseOrderInput!) {
      createPurchaseOrder(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...clean({ ...input, lines: undefined }),
        lines: input.lines.map((line) => clean(line)),
      },
    },
  ).then((d) => d.createPurchaseOrder);

const orderAction = (mutation: string, field: string) =>
  (storeUuid: string, uuid: string): Promise<Success> =>
    request<Record<string, Success>>(
      `mutation ${mutation}($storeUuid: String!, $uuid: String!) {
        ${field}(storeUuid: $storeUuid, uuid: $uuid) { ${SUCCESS} }
      }`,
      { storeUuid, uuid },
    ).then((d) => d[field]);

export const sendPurchaseOrder = orderAction(
  "SendPurchaseOrder",
  "sendPurchaseOrder",
);
export const confirmPurchaseOrder = orderAction(
  "ConfirmPurchaseOrder",
  "confirmPurchaseOrder",
);
export const closePurchaseOrder = orderAction(
  "ClosePurchaseOrder",
  "closePurchaseOrder",
);

export const cancelPurchaseOrder = (
  storeUuid: string,
  uuid: string,
  reason: string,
): Promise<Success> =>
  request<{ cancelPurchaseOrder: Success }>(
    `mutation CancelPurchaseOrder(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      cancelPurchaseOrder(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${SUCCESS}
      }
    }`,
    { storeUuid, uuid, reason },
  ).then((d) => d.cancelPurchaseOrder);

export const receivePurchase = (input: {
  storeUuid: string;
  branchUuid: string;
  supplierUuid: string;
  orderUuid?: string;
  deliveryReference?: string;
  notes?: string;
  updateCatalogCost?: boolean;
  lines: Array<{
    variantUuid: string;
    quantity: number;
    unitCost: number;
    batchNumber?: string;
    expirationDate?: string;
  }>;
}): Promise<Success> =>
  request<{ receivePurchase: Success }>(
    `mutation ReceivePurchase($input: ReceivePurchaseInput!) {
      receivePurchase(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...cleanWithFlags({ ...input, lines: undefined }, [
          "updateCatalogCost",
        ]),
        lines: input.lines.map((line) => clean(line)),
      },
    },
  ).then((d) => d.receivePurchase);

export const createPurchaseInvoice = (input: {
  storeUuid: string;
  branchUuid: string;
  supplierUuid: string;
  receiptUuid?: string;
  supplierInvoiceNumber?: string;
  purchaseDate?: string;
  /** Fecha del papel del proveedor, `YYYY-MM-DD`. */
  supplierInvoiceDate?: string;
  dueDate?: string;
  paidNow?: number;
  paymentMethodUuid?: string;
  notes?: string;
  /** Ajuste por redondeo del proveedor, entre -1.00 y 1.00. */
  taxAdjustment?: number;
  /** Omitido = no retener. */
  irWithholding?: IrWithholdingInput;
  lines: Array<{
    variantUuid: string;
    quantity: number;
    unitCost: number;
    discountAmount?: number;
    /**
     * Impuestos del catálogo. Se manda **siempre**, y `[]` es "sin IVA":
     * omitirlo le diría al servidor que use los de la variante.
     */
    taxUuids: string[];
  }>;
}): Promise<Success> =>
  request<{ createPurchaseInvoice: Success }>(
    `mutation CreatePurchaseInvoice($input: CreatePurchaseInvoiceInput!) {
      createPurchaseInvoice(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...clean({ ...input, lines: undefined, paidNow: undefined }),
        ...(input.paidNow !== undefined && { paidNow: input.paidNow }),
        lines: input.lines.map((line) => clean(line)),
      },
    },
  ).then((d) => d.createPurchaseInvoice);

/** Los impuestos activos de una variante: el IVA con que arranca la línea. */
export interface VariantTaxDefault {
  variantUuid: string;
  taxUuids: string[];
}

const MAX_VARIANTS_PER_TAX_DEFAULTS_QUERY = 200;

const fetchVariantTaxDefaultsChunk = (
  storeUuid: string,
  variantUuids: string[],
): Promise<VariantTaxDefault[]> =>
  request<{ variantTaxDefaults: VariantTaxDefault[] }>(
    `query VariantTaxDefaults($storeUuid: String!, $variantUuids: [String!]!) {
      variantTaxDefaults(storeUuid: $storeUuid, variantUuids: $variantUuids) {
        variantUuid taxUuids
      }
    }`,
    { storeUuid, variantUuids },
  ).then((d) => d.variantTaxDefaults);

/** Parte la lista en tandas del máximo que acepta el servidor (200). */
export const fetchVariantTaxDefaults = async (
  storeUuid: string,
  variantUuids: string[],
): Promise<VariantTaxDefault[]> => {
  const requests: Array<Promise<VariantTaxDefault[]>> = [];
  for (
    let start = 0;
    start < variantUuids.length;
    start += MAX_VARIANTS_PER_TAX_DEFAULTS_QUERY
  ) {
    requests.push(
      fetchVariantTaxDefaultsChunk(
        storeUuid,
        variantUuids.slice(start, start + MAX_VARIANTS_PER_TAX_DEFAULTS_QUERY),
      ),
    );
  }
  return (await Promise.all(requests)).flat();
};

export const payPurchaseInvoice = (input: {
  storeUuid: string;
  uuid: string;
  amount: number;
  paymentMethodUuid?: string;
  reference?: string;
  /** Omitido = no retener (o ya hay una activa). */
  irWithholding?: IrWithholdingInput;
}): Promise<Success> =>
  request<{ payPurchaseInvoice: Success }>(
    `mutation PayPurchaseInvoice($input: PayPurchaseInput!) {
      payPurchaseInvoice(input: $input) { ${SUCCESS} }
    }`,
    { input: clean(input) },
  ).then((d) => d.payPurchaseInvoice);

export const cancelPurchaseInvoice = (
  storeUuid: string,
  uuid: string,
  reason: string,
): Promise<Success> =>
  request<{ cancelPurchaseInvoice: Success }>(
    `mutation CancelPurchaseInvoice(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      cancelPurchaseInvoice(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${SUCCESS}
      }
    }`,
    { storeUuid, uuid, reason },
  ).then((d) => d.cancelPurchaseInvoice);

export const createPurchaseReturn = (input: {
  storeUuid: string;
  branchUuid: string;
  supplierUuid: string;
  purchaseUuid?: string;
  reason: string;
  lines: Array<{
    variantUuid: string;
    quantity: number;
    unitCost?: number;
    reason?: string;
  }>;
}): Promise<Success> =>
  request<{ createPurchaseReturn: Success }>(
    `mutation CreatePurchaseReturn($input: CreatePurchaseReturnInput!) {
      createPurchaseReturn(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...clean({ ...input, lines: undefined }),
        lines: input.lines.map((line) => clean(line)),
      },
    },
  ).then((d) => d.createPurchaseReturn);
