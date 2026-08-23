import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

// ─── Tipos ───────────────────────────────────────────────────────────────────

/** Una variante lista para pintar en la rejilla. */
export interface CatalogItem {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string;
  categoryUuid: string | null;
  categoryName: string;
  price: number;
  /** Existencia en la sucursal del turno. */
  stock: number;
  unit: string;
  isTaxed: boolean;
}

export interface CatalogPage {
  data: CatalogItem[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

export interface PaymentMethod {
  uuid: string;
  code: string;
  name: string;
  /** `CASH`, `CARD`, `BANK_TRANSFER`, `CREDIT`… */
  type: string;
  isActive: boolean;
}

export interface PosCustomer {
  uuid: string;
  firstname: string | null;
  lastname: string | null;
  businessName: string | null;
  phone: string | null;
  identityDocument: string | null;
  creditEnabled: boolean;
}

export interface CashSession {
  uuid: string;
  status: string;
  openedAt: string;
  openingAmount: number;
  cashRegister: { uuid: string; name: string } | null;
  openedByUser: { firstname: string | null; lastname: string | null } | null;
}

/**
 * El arqueo, en dos mitades.
 *
 * Arriba lo que está en la gaveta; abajo lo que se registró y no la tocó.
 * Sumarlas es el error clásico del cierre, y por eso viajan separadas.
 */
export interface CashSessionSummary {
  sessionUuid: string;
  status: string;
  openedAt: string;
  openedByName: string;
  cashRegisterName: string;
  branchName: string;
  openingAmount: number;
  cashSales: number;
  creditPayments: number;
  deposits: number;
  withdrawals: number;
  refunds: number;
  adjustments: number;
  expectedAmount: number;
  cardSales: number;
  transferSales: number;
  creditSales: number;
  saleCount: number;
}

export interface CashRegisterOption {
  uuid: string;
  name: string;
  code: string;
  isActive: boolean;
}

/** Lo que se imprime apenas se cobra. */
export interface SaleReceipt {
  uuid: string;
  saleNumber: string;
  status: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  paidTotal: number;
  creditAmount: number;
  changeTotal: number;
  itemCount: number;
  completedAt: string | null;
  cashSessionUuid: string | null;
  customerBalance: number | null;
}

export interface SaleItemInput {
  variantUuid: string;
  quantity: number;
  unitPrice?: number;
  discountAmount?: number;
}

export interface CreateSaleInput {
  storeUuid: string;
  branchUuid: string;
  customerUuid?: string;
  items: SaleItemInput[];
  payments?: Array<{
    paymentMethodUuid: string;
    amount: number;
    reference?: string;
  }>;
  discount?: {
    discountType: "PERCENTAGE" | "FIXED";
    value: number;
    description?: string;
  };
  creditAmount?: number;
  creditDueDate?: string;
  overLimitApproved?: boolean;
  notes?: string;
}

/** Una venta pausada, tal como se lista para retomarla. */
export interface ParkedSale {
  uuid: string;
  saleNumber: string;
  total: number;
  notes: string | null;
  createdAt: string;
  customer: { uuid: string; firstname: string | null; lastname: string | null;
    businessName: string | null } | null;
  items: Array<{
    productName: string;
    quantity: number;
    unitPrice: number;
    productVariant: { uuid: string } | null;
  }>;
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
  // El backend escribe los errores en español y pensados para el cajero
  // —"Solo quedan 2 de Cemento y se están vendiendo 5"—, así que se muestran
  // tal cual en vez de traducirlos a un mensaje genérico.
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

// ─── Catálogo ────────────────────────────────────────────────────────────────

/** La rejilla. Una consulta trae nombre, precio y existencia de la sucursal. */
export const fetchCatalog = (filters: {
  storeUuid: string;
  branchUuid: string;
  search?: string;
  categoryUuid?: string;
  page?: number;
  take?: number;
}): Promise<CatalogPage> =>
  request<{ posCatalog: CatalogPage }>(
    `query PosCatalog(
      $storeUuid: String!, $branchUuid: String!, $search: String,
      $categoryUuid: String, $page: Int, $take: Int
    ) {
      posCatalog(
        storeUuid: $storeUuid, branchUuid: $branchUuid, search: $search,
        categoryUuid: $categoryUuid, page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          variantUuid productName variantName sku
          categoryUuid categoryName price stock unit isTaxed
        }
      }
    }`,
    clean(filters),
  ).then((d) => d.posCatalog);

export const fetchCategories = (
  storeUuid: string,
): Promise<Array<{ uuid: string; name: string }>> =>
  request<{ categories: Array<{ uuid: string; name: string }> }>(
    `query PosCategories($storeUuid: String!) {
      categories(storeUuid: $storeUuid) { uuid name }
    }`,
    { storeUuid },
  ).then((d) => d.categories);

export const fetchPaymentMethods = (
  storeUuid: string,
): Promise<PaymentMethod[]> =>
  request<{ paymentMethods: PaymentMethod[] }>(
    `query PosPaymentMethods($storeUuid: String!) {
      paymentMethods(storeUuid: $storeUuid) { uuid code name type isActive }
    }`,
    { storeUuid },
  ).then((d) => d.paymentMethods.filter((m) => m.isActive));

export const fetchCustomers = (
  storeUuid: string,
  search?: string,
): Promise<PosCustomer[]> =>
  request<{ customers: { data: PosCustomer[] } }>(
    `query PosCustomers($storeUuid: String!, $search: String) {
      customers(storeUuid: $storeUuid, search: $search, page: 1, take: 20) {
        data { uuid firstname lastname businessName phone identityDocument creditEnabled }
      }
    }`,
    clean({ storeUuid, search }),
  ).then((d) => d.customers.data);

// ─── Turno ───────────────────────────────────────────────────────────────────

/**
 * El turno abierto, o `null`.
 *
 * `null` no es un error: es la respuesta correcta con la caja cerrada, y es lo
 * que la pantalla usa para decidir si deja vender.
 */
export const fetchCashSession = (
  storeUuid: string,
  branchUuid: string,
): Promise<CashSession | null> =>
  request<{ myCashSession: CashSession | null }>(
    `query MyCashSession($storeUuid: String!, $branchUuid: String) {
      myCashSession(storeUuid: $storeUuid, branchUuid: $branchUuid) {
        uuid status openedAt openingAmount
        cashRegister { uuid name }
        openedByUser { firstname lastname }
      }
    }`,
    { storeUuid, branchUuid },
  ).then((d) => d.myCashSession);

export const fetchCashSummary = (
  storeUuid: string,
  sessionUuid: string,
): Promise<CashSessionSummary> =>
  request<{ cashSessionSummary: CashSessionSummary }>(
    `query CashSessionSummary($storeUuid: String!, $sessionUuid: String!) {
      cashSessionSummary(storeUuid: $storeUuid, sessionUuid: $sessionUuid) {
        sessionUuid status openedAt openedByName cashRegisterName branchName
        openingAmount cashSales creditPayments deposits withdrawals refunds
        adjustments expectedAmount cardSales transferSales creditSales saleCount
      }
    }`,
    { storeUuid, sessionUuid },
  ).then((d) => d.cashSessionSummary);

export const fetchCashRegisters = (
  storeUuid: string,
): Promise<CashRegisterOption[]> =>
  request<{ cashRegisters: { data: CashRegisterOption[] } }>(
    `query PosCashRegisters($storeUuid: String!) {
      cashRegisters(storeUuid: $storeUuid, page: 1, take: 50, isActive: true) {
        data { uuid name code isActive }
      }
    }`,
    { storeUuid },
  ).then((d) => d.cashRegisters.data);

export const openCashSession = (input: {
  storeUuid: string;
  cashRegisterUuid: string;
  openingAmount: number;
}): Promise<CashSession> =>
  request<{ openCashSession: CashSession }>(
    `mutation OpenCashSession($input: OpenCashSessionInput!) {
      openCashSession(input: $input) {
        uuid status openedAt openingAmount
        cashRegister { uuid name }
        openedByUser { firstname lastname }
      }
    }`,
    { input },
  ).then((d) => d.openCashSession);

export const closeCashSession = (input: {
  storeUuid: string;
  cashSessionUuid: string;
  countedAmount: number;
  notes?: string;
}): Promise<{
  expectedAmount: number;
  countedAmount: number;
  differenceAmount: number;
}> =>
  request<{
    closeCashSession: {
      expectedAmount: number;
      countedAmount: number;
      differenceAmount: number;
    };
  }>(
    `mutation CloseCashSession($input: CloseCashSessionInput!) {
      closeCashSession(input: $input) {
        expectedAmount countedAmount differenceAmount
      }
    }`,
    { input: clean(input) },
  ).then((d) => d.closeCashSession);

export const registerCashMovement = (input: {
  storeUuid: string;
  cashSessionUuid: string;
  movementType: "WITHDRAWAL" | "DEPOSIT";
  amount: number;
  reason: string;
}): Promise<{ uuid: string }> =>
  request<{ registerCashMovement: { uuid: string } }>(
    `mutation RegisterCashMovement($input: RegisterCashMovementInput!) {
      registerCashMovement(input: $input) { uuid }
    }`,
    { input },
  ).then((d) => d.registerCashMovement);

// ─── Venta ───────────────────────────────────────────────────────────────────

const RECEIPT_FIELDS = `
  uuid saleNumber status subtotal discountTotal taxTotal total
  paidTotal creditAmount changeTotal itemCount completedAt
  cashSessionUuid customerBalance`;

/** Cobra. Devuelve el ticket, que es lo que hay que imprimir en el acto. */
export const createSale = (input: CreateSaleInput): Promise<SaleReceipt> =>
  request<{ createSale: SaleReceipt }>(
    `mutation CreateSale($input: CreateSaleInput!) {
      createSale(input: $input) { ${RECEIPT_FIELDS} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createSale);

/** Guarda sin cobrar. No toca inventario, ni caja, ni fiado. */
export const parkSale = (input: CreateSaleInput): Promise<SaleReceipt> =>
  request<{ parkSale: SaleReceipt }>(
    `mutation ParkSale($input: CreateSaleInput!) {
      parkSale(input: $input) { ${RECEIPT_FIELDS} }
    }`,
    { input: clean(input) },
  ).then((d) => d.parkSale);

/** Las pausadas de la sucursal, para retomarlas. */
export const fetchParkedSales = (storeUuid: string): Promise<ParkedSale[]> =>
  request<{ sales: { data: ParkedSale[] } }>(
    `query ParkedSales($storeUuid: String!) {
      sales(storeUuid: $storeUuid, status: DRAFT, page: 1, take: 20) {
        data {
          uuid saleNumber total notes createdAt
          customer { uuid firstname lastname businessName }
        }
      }
    }`,
    { storeUuid },
  ).then((d) => d.sales.data);

/** El detalle de una pausada: las líneas para devolver al carrito. */
export const fetchParkedSale = (
  storeUuid: string,
  uuid: string,
): Promise<ParkedSale> =>
  request<{ sale: ParkedSale }>(
    `query ParkedSale($storeUuid: String!, $uuid: String!) {
      sale(storeUuid: $storeUuid, uuid: $uuid) {
        uuid saleNumber total notes createdAt
        customer { uuid firstname lastname businessName }
        items {
          productName quantity unitPrice
          productVariant { uuid }
        }
      }
    }`,
    { storeUuid, uuid },
  ).then((d) => d.sale);

export const discardParkedSale = (
  storeUuid: string,
  uuid: string,
): Promise<void> =>
  request<{ discardParkedSale: { status: string } }>(
    `mutation DiscardParkedSale($storeUuid: String!, $uuid: String!) {
      discardParkedSale(storeUuid: $storeUuid, uuid: $uuid) { status }
    }`,
    { storeUuid, uuid },
  ).then(() => undefined);

export const cancelSale = (input: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<void> =>
  request<{ cancelSale: { status: string } }>(
    `mutation CancelSale($input: CancelSaleInput!) {
      cancelSale(input: $input) { status }
    }`,
    { input },
  ).then(() => undefined);

/**
 * La plantilla que la tienda eligió para el punto de venta.
 *
 * Consulta aparte de `storeConfig` y no un campo del contexto del armazón: el
 * mostrador lo abre un **vendedor**, que no puede leer la configuración de la
 * tienda, y una sola cadena no justifica cargar veinte campos. Va en paralelo
 * con las demás cargas de arranque, así que no cuesta tiempo de pantalla.
 */
export interface PosSettings {
  selectedTemplate: string;
  /**
   * Si la tienda deja vender lo que no tiene.
   *
   * Decide hasta dónde puede subir la cantidad en el carrito. Sin esto solo
   * caben dos comportamientos y los dos están mal: no limitar nunca —y el
   * cajero arma un carrito que el servidor rechaza al cobrar, con el cliente
   * enfrente— o limitar siempre, que dejaría sin vender a las tiendas que
   * llevan la existencia floja y activaron esto a propósito.
   */
  allowsNegativeStock: boolean;
}

export const fetchPosSettings = (storeUuid: string): Promise<PosSettings> =>
  request<{ posSettings: PosSettings }>(
    `query PosSettings($storeUuid: String!) {
       posSettings(storeUuid: $storeUuid) {
         selectedTemplate
         allowsNegativeStock
       }
     }`,
    { storeUuid },
  ).then((data) => data.posSettings);

/** Solo la plantilla, para la pantalla de configuración. */
export const fetchPosTemplate = (storeUuid: string): Promise<string> =>
  request<{ posTemplate: string }>(
    `query PosTemplate($storeUuid: String!) { posTemplate(storeUuid: $storeUuid) }`,
    { storeUuid },
  ).then((data) => data.posTemplate);
