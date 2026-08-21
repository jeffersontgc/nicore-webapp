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

/** Una línea de la venta, con cuánto queda por devolver. */
export interface ReturnableLine {
  saleItemUuid: string;
  productName: string;
  sku: string | null;
  soldQuantity: number;
  alreadyReturned: number;
  returnable: number;
  unitPrice: number;
  lineTotal: number;
  /** Lo que se devuelve por unidad: lo que pagó, no el precio de lista. */
  refundPerUnit: number;
}

export interface ReturnableSale {
  saleUuid: string;
  saleNumber: string;
  soldAt: string | null;
  status: string;
  customerUuid: string | null;
  customerName: string | null;
  sellerName: string | null;
  branchName: string;
  total: number;
  paidTotal: number;
  creditAmount: number;
  /** Lo que el cliente todavía debe de esta venta. Decide a dónde va la plata. */
  owed: number;
  returnedTotal: number;
  lines: ReturnableLine[];
  /** `null` si se puede devolver; el motivo si no. */
  blockedReason: string | null;
}

export interface SaleReturnRow {
  uuid: string;
  returnNumber: string;
  createdAt: string;
  saleNumber: string;
  saleUuid: string | null;
  customerName: string | null;
  createdByName: string | null;
  lineCount: number;
  quantity: number;
  subtotal: number;
  taxTotal: number;
  total: number;
  refundedInCash: number;
  refundedByOther: number;
  /** Lo que bajó la deuda en vez de salir en plata. */
  againstDebt: number;
  reason: string;
  status: string;
  journalEntryNumber: string | null;
}

export interface SaleReturnsView {
  data: SaleReturnRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  filteredTotal: number;
  filteredCash: number;
  filteredAgainstDebt: number;
  filteredQuantity: number;
}

export interface SaleReturnResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

// ─── Lectura ─────────────────────────────────────────────────────────────────

/**
 * Busca la venta que el cliente trae, por el número del ticket.
 *
 * Devuelve `null` si no la encuentra: en el mostrador se teclea mal, y eso es
 * una respuesta, no un error.
 */
export const findReturnableSale = (variables: {
  storeUuid: string;
  saleNumber: string;
}): Promise<ReturnableSale | null> =>
  request<{ returnableSale: ReturnableSale | null }>(
    `query ReturnableSale($storeUuid: String, $saleNumber: String!) {
      returnableSale(storeUuid: $storeUuid, saleNumber: $saleNumber) {
        saleUuid saleNumber soldAt status
        customerUuid customerName sellerName branchName
        total paidTotal creditAmount owed returnedTotal blockedReason
        lines {
          saleItemUuid productName sku soldQuantity alreadyReturned
          returnable unitPrice lineTotal refundPerUnit
        }
      }
    }`,
    variables,
  ).then((d) => d.returnableSale);

export interface SaleReturnFilters {
  storeUuid: string;
  search?: string;
  customerUuid?: string;
  from?: string;
  to?: string;
  cashOnly?: boolean;
  againstDebtOnly?: boolean;
  page?: number;
  take?: number;
}

export const fetchSaleReturns = (
  filters: SaleReturnFilters,
): Promise<SaleReturnsView> =>
  request<{ saleReturnsView: SaleReturnsView }>(
    `query SaleReturnsView(
      $storeUuid: String, $search: String, $customerUuid: String,
      $from: String, $to: String, $cashOnly: Boolean,
      $againstDebtOnly: Boolean, $page: Int!, $take: Int!
    ) {
      saleReturnsView(
        storeUuid: $storeUuid, search: $search, customerUuid: $customerUuid,
        from: $from, to: $to, cashOnly: $cashOnly,
        againstDebtOnly: $againstDebtOnly, page: $page, take: $take
      ) {
        total currentPage lastPage
        filteredTotal filteredCash filteredAgainstDebt filteredQuantity
        data {
          uuid returnNumber createdAt saleNumber saleUuid customerName
          createdByName lineCount quantity subtotal taxTotal total
          refundedInCash refundedByOther againstDebt reason status
          journalEntryNumber
        }
      }
    }`,
    { page: 1, take: 25, ...clean(filters) },
  ).then((d) => d.saleReturnsView);

// ─── Escritura ───────────────────────────────────────────────────────────────

/**
 * Registra la devolución.
 *
 * `refundMethodUuid` solo hace falta cuando queda algo por devolver en dinero:
 * si la venta era al fiado y sigue debiendo, lo primero que hace la devolución
 * es bajar la deuda, y ahí no sale plata de ningún lado.
 */
export const createSaleReturn = (input: {
  storeUuid: string;
  saleUuid: string;
  lines: Array<{ saleItemUuid: string; quantity: number }>;
  reason: string;
  refundMethodUuid?: string;
  reference?: string;
}): Promise<SaleReturnResult> =>
  request<{ createSaleReturn: SaleReturnResult }>(
    `mutation CreateSaleReturn($input: CreateSaleReturnInput!) {
      createSaleReturn(input: $input) { status uuid message }
    }`,
    { input: { ...clean(input), lines: input.lines } },
  ).then((d) => d.createSaleReturn);
