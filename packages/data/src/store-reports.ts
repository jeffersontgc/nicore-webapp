import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

// ─── Tipos del backend ───────────────────────────────────────────────────────
//
// Se escriben a mano mientras no esté montado `graphql-codegen`. Cuando lo esté,
// salen de `graphql/generated/` y esto desaparece. Ver docs/data.md.

/** El período que de verdad se midió, devuelto con cada reporte. */
export interface ReportPeriod {
  from: string;
  to: string;
  /** Zona de la tienda: es la que decide a qué día pertenece cada venta. */
  timezone: string;
  currencyCode: string;
  /** Si la tienda traslada impuesto. Con `false` no se pinta ninguna línea de IVA. */
  taxEnabled: boolean;
  branchName: string | null;
}

export interface SalesSummary {
  sold: number;
  returned: number;
  netSold: number;
  paidOnSale: number;
  credited: number;
  creditPayments: number;
  collected: number;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  saleCount: number;
  cancelledCount: number;
  returnCount: number;
  averageTicket: number;
  itemQuantity: number;
}

export interface ProfitSummary {
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  /** Líneas sin costo guardado: la utilidad sale más alta de lo que es. */
  linesWithoutCost: number;
  totalLines: number;
}

export interface DailyPoint {
  day: string;
  sold: number;
  collected: number;
  credited: number;
  saleCount: number;
}

export interface ReportSummary {
  period: ReportPeriod;
  sales: SalesSummary;
  profit: ProfitSummary;
  expenses: number;
  operatingResult: number;
  daily: DailyPoint[];
  generatedAt: string;
}

export interface PaymentMethodRow {
  name: string;
  type: string;
  amount: number;
  count: number;
}

export interface BranchSalesRow {
  branchUuid: string;
  branchName: string;
  sold: number;
  credited: number;
  saleCount: number;
}

export interface SellerSalesRow {
  userUuid: string;
  name: string;
  sold: number;
  credited: number;
  saleCount: number;
  averageTicket: number;
}

export interface HourRow {
  hour: number;
  sold: number;
  saleCount: number;
}

export interface WeekdayRow {
  weekday: number;
  sold: number;
  saleCount: number;
}

export interface SalesBreakdown {
  period: ReportPeriod;
  byPaymentMethod: PaymentMethodRow[];
  byBranch: BranchSalesRow[];
  bySeller: SellerSalesRow[];
  byHour: HourRow[];
  byWeekday: WeekdayRow[];
}

export interface ProductRow {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string;
  categoryName: string | null;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  saleCount: number;
}

export interface CategoryRow {
  categoryUuid: string | null;
  categoryName: string;
  quantity: number;
  revenue: number;
  profit: number;
}

export interface ProductPerformance {
  period: ReportPeriod;
  topByRevenue: ProductRow[];
  topByQuantity: ProductRow[];
  topByProfit: ProductRow[];
  byCategory: CategoryRow[];
  unsoldVariants: number;
}

export interface StockRow {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string;
  branchName: string;
  quantity: number;
  minimumStock: number;
  reorderPoint: number;
  averageCost: number;
  daysWithoutMovement: number | null;
}

export interface InventoryReport {
  timezone: string;
  currencyCode: string;
  branchName: string | null;
  stockValueAtCost: number;
  stockValueAtRetail: number;
  totalUnits: number;
  variantCount: number;
  outOfStockCount: number;
  lowStockCount: number;
  lowStock: StockRow[];
  stale: StockRow[];
  staleCount: number;
  staleDays: number;
  generatedAt: string;
}

export interface AgingBucket {
  bucket: string;
  amount: number;
  customerCount: number;
}

export interface DebtorRow {
  customerUuid: string;
  name: string;
  phone: string | null;
  identityDocument: string | null;
  balance: number;
  creditLimit: number;
  available: number;
  oldestDueDate: string | null;
  daysOverdue: number;
  lastPaymentAt: string | null;
}

export interface CreditReport {
  period: ReportPeriod;
  balance: number;
  debtorCount: number;
  overdueBalance: number;
  overdueCount: number;
  creditLimit: number;
  credited: number;
  creditPayments: number;
  aging: AgingBucket[];
  topDebtors: DebtorRow[];
}

export interface CashSessionRow {
  sessionUuid: string;
  registerName: string;
  branchName: string;
  openedByName: string;
  closedByName: string | null;
  status: string;
  openedAt: string;
  closedAt: string | null;
  openingAmount: number;
  expectedAmount: number | null;
  countedAmount: number | null;
  differenceAmount: number | null;
  closingNotes: string | null;
}

export interface CashierRow {
  userUuid: string;
  name: string;
  sessionCount: number;
  difference: number;
  shortage: number;
  overage: number;
}

export interface CashReport {
  period: ReportPeriod;
  sessionCount: number;
  openCount: number;
  totalDifference: number;
  totalShortage: number;
  totalOverage: number;
  sessionsWithDifference: number;
  sessionPerUser: boolean;
  sessions: CashSessionRow[];
  byCashier: CashierRow[];
}

export interface ExpenseCategoryRow {
  categoryUuid: string | null;
  categoryName: string;
  amount: number;
  count: number;
}

export interface SupplierRow {
  supplierUuid: string;
  name: string;
  purchased: number;
  paid: number;
  outstanding: number;
  purchaseCount: number;
}

export interface ExpensesReport {
  period: ReportPeriod;
  expenseTotal: number;
  expensePaid: number;
  expenseOutstanding: number;
  expenseCount: number;
  purchaseTotal: number;
  purchasePaid: number;
  purchaseOutstanding: number;
  purchaseCount: number;
  byCategory: ExpenseCategoryRow[];
  bySupplier: SupplierRow[];
}

export interface MonthPoint {
  month: string;
  sold: number;
  collected: number;
  credited: number;
  profit: number;
  expenses: number;
  saleCount: number;
}

export interface SalesTrend {
  timezone: string;
  currencyCode: string;
  branchName: string | null;
  points: MonthPoint[];
}

/**
 * Filtros de un reporte.
 *
 * `storeUuid` es obligatorio en el backend: todo lo que agrupa por fecha lo
 * hace en la zona de **esa** tienda, y con varias no habría una sola zona que
 * aplicar. Ver `pos-be/docs/dashboards.md`.
 */
export interface ReportFilters {
  storeUuid: string;
  branchUuid?: string;
  /** `YYYY-MM-DD`. Sin rango, el backend usa el mes en curso. */
  from?: string;
  to?: string;
}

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

/**
 * Quita los filtros vacíos antes de enviarlos.
 *
 * Mandar `branchUuid: ""` no es lo mismo que no filtrar: el backend lo valida
 * como uuid y rechazaría la cadena vacía.
 */
const clean = <T extends object>(filters: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

const PERIOD = `period { from to timezone currencyCode taxEnabled branchName }`;

const RANGE_ARGS = `$storeUuid: String!, $branchUuid: String, $from: String, $to: String`;
const RANGE_VARS = `storeUuid: $storeUuid, branchUuid: $branchUuid, from: $from, to: $to`;

// ─── Operaciones ─────────────────────────────────────────────────────────────

/** Portada: vendido, cobrado, fiado, utilidad, gastos y la serie del día. */
export const fetchReportSummary = (
  filters: ReportFilters,
): Promise<ReportSummary> =>
  request<{ storeReportSummary: ReportSummary }>(
    `query StoreReportSummary(${RANGE_ARGS}) {
      storeReportSummary(${RANGE_VARS}) {
        ${PERIOD}
        sales {
          sold returned netSold paidOnSale credited creditPayments collected
          subtotal discountTotal taxTotal
          saleCount cancelledCount returnCount averageTicket itemQuantity
        }
        profit { revenue cost profit margin linesWithoutCost totalLines }
        expenses
        operatingResult
        daily { day sold collected credited saleCount }
        generatedAt
      }
    }`,
    clean(filters),
  ).then((data) => data.storeReportSummary);

/** La misma venta cortada por forma de pago, sucursal, persona, hora y día. */
export const fetchSalesBreakdown = (
  filters: ReportFilters,
): Promise<SalesBreakdown> =>
  request<{ storeSalesBreakdown: SalesBreakdown }>(
    `query StoreSalesBreakdown(${RANGE_ARGS}) {
      storeSalesBreakdown(${RANGE_VARS}) {
        ${PERIOD}
        byPaymentMethod { name type amount count }
        byBranch { branchUuid branchName sold credited saleCount }
        bySeller { userUuid name sold credited saleCount averageTicket }
        byHour { hour sold saleCount }
        byWeekday { weekday sold saleCount }
      }
    }`,
    clean(filters),
  ).then((data) => data.storeSalesBreakdown);

const PRODUCT_FIELDS = `
  variantUuid productName variantName sku categoryName
  quantity revenue cost profit margin saleCount`;

/** Qué se vendió: lo que más factura, lo que más sale y lo que más deja. */
export const fetchProductPerformance = (
  filters: ReportFilters & { limit?: number },
): Promise<ProductPerformance> =>
  request<{ storeProductPerformance: ProductPerformance }>(
    `query StoreProductPerformance(${RANGE_ARGS}, $limit: Int) {
      storeProductPerformance(${RANGE_VARS}, limit: $limit) {
        ${PERIOD}
        topByRevenue { ${PRODUCT_FIELDS} }
        topByQuantity { ${PRODUCT_FIELDS} }
        topByProfit { ${PRODUCT_FIELDS} }
        byCategory { categoryUuid categoryName quantity revenue profit }
        unsoldVariants
      }
    }`,
    clean(filters),
  ).then((data) => data.storeProductPerformance);

const STOCK_FIELDS = `
  variantUuid productName variantName sku branchName
  quantity minimumStock reorderPoint averageCost daysWithoutMovement`;

/**
 * Existencias: es la foto de hoy, no del rango.
 *
 * No acepta fechas a propósito: el modelo no guarda histórico de saldos, así
 * que "el inventario a fin de junio" no existe.
 */
export const fetchInventoryReport = (filters: {
  storeUuid: string;
  branchUuid?: string;
  staleDays?: number;
  limit?: number;
}): Promise<InventoryReport> =>
  request<{ storeInventoryReport: InventoryReport }>(
    `query StoreInventoryReport(
      $storeUuid: String!, $branchUuid: String, $staleDays: Int, $limit: Int
    ) {
      storeInventoryReport(
        storeUuid: $storeUuid, branchUuid: $branchUuid, staleDays: $staleDays, limit: $limit
      ) {
        timezone currencyCode branchName
        stockValueAtCost stockValueAtRetail totalUnits variantCount
        outOfStockCount lowStockCount staleCount staleDays
        lowStock { ${STOCK_FIELDS} }
        stale { ${STOCK_FIELDS} }
        generatedAt
      }
    }`,
    clean(filters),
  ).then((data) => data.storeInventoryReport);

/** Fiado: saldo, mora por antigüedad y quién debe más. */
export const fetchCreditReport = (
  filters: ReportFilters & { limit?: number },
): Promise<CreditReport> =>
  request<{ storeCreditReport: CreditReport }>(
    `query StoreCreditReport(${RANGE_ARGS}, $limit: Int) {
      storeCreditReport(${RANGE_VARS}, limit: $limit) {
        ${PERIOD}
        balance debtorCount overdueBalance overdueCount creditLimit
        credited creditPayments
        aging { bucket amount customerCount }
        topDebtors {
          customerUuid name phone identityDocument
          balance creditLimit available oldestDueDate daysOverdue lastPaymentAt
        }
      }
    }`,
    clean(filters),
  ).then((data) => data.storeCreditReport);

/** Arqueos del período, con la diferencia de cada turno y de cada cajero. */
export const fetchCashReport = (filters: ReportFilters): Promise<CashReport> =>
  request<{ storeCashReport: CashReport }>(
    `query StoreCashReport(${RANGE_ARGS}) {
      storeCashReport(${RANGE_VARS}) {
        ${PERIOD}
        sessionCount openCount totalDifference totalShortage totalOverage
        sessionsWithDifference sessionPerUser
        sessions {
          sessionUuid registerName branchName openedByName closedByName status
          openedAt closedAt openingAmount expectedAmount countedAmount
          differenceAmount closingNotes
        }
        byCashier { userUuid name sessionCount difference shortage overage }
      }
    }`,
    clean(filters),
  ).then((data) => data.storeCashReport);

/** Salidas: gastos por categoría y compras por proveedor, contados aparte. */
export const fetchExpensesReport = (
  filters: ReportFilters & { limit?: number },
): Promise<ExpensesReport> =>
  request<{ storeExpensesReport: ExpensesReport }>(
    `query StoreExpensesReport(${RANGE_ARGS}, $limit: Int) {
      storeExpensesReport(${RANGE_VARS}, limit: $limit) {
        ${PERIOD}
        expenseTotal expensePaid expenseOutstanding expenseCount
        purchaseTotal purchasePaid purchaseOutstanding purchaseCount
        byCategory { categoryUuid categoryName amount count }
        bySupplier { supplierUuid name purchased paid outstanding purchaseCount }
      }
    }`,
    clean(filters),
  ).then((data) => data.storeExpensesReport);

/** Evolución mensual del negocio, sin meses ausentes. */
export const fetchSalesTrend = (filters: {
  storeUuid: string;
  branchUuid?: string;
  months?: number;
}): Promise<SalesTrend> =>
  request<{ storeSalesTrend: SalesTrend }>(
    `query StoreSalesTrend($storeUuid: String!, $branchUuid: String, $months: Int) {
      storeSalesTrend(storeUuid: $storeUuid, branchUuid: $branchUuid, months: $months) {
        timezone currencyCode branchName
        points { month sold collected credited profit expenses saleCount }
      }
    }`,
    clean(filters),
  ).then((data) => data.storeSalesTrend);
