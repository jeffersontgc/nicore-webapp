import type { TaxClassification } from "./fiscal-profile";
import type { FiscalRegime } from "./fiscal-profile";
import { request } from "./graphql-client";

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
  /** El servidor rechaza el cobro sin el número de la operación. */
  requiresReference: boolean;
  isActive: boolean;
}

export interface PosCustomer {
  uuid: string;
  firstname: string | null;
  lastname: string | null;
  businessName: string | null;
  phone: string | null;
  identityDocument: string | null;
  /** RUC de la ficha; puede ser legado y no pasar la validación. */
  taxId: string | null;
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

export type SaleDocumentType = "RECEIPT" | "INVOICE";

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
  documentType: SaleDocumentType;
  customerName: string | null;
  customerTaxId: string | null;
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
  /** `true` = factura con serie de la sucursal; ausente o `false` = ticket. */
  issueInvoice?: boolean;
  customerTaxId?: string;
  customerName?: string;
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

/** Si la sucursal puede emitir factura y, si no, por qué. */
export interface PosInvoicing {
  isAvailable: boolean;
  /** `null` si y solo si `isAvailable`. */
  unavailableReason: string | null;
  series: string | null;
  fiscalRegime: FiscalRegime | null;
  hasDgiAuthorization: boolean;
}

export interface SaleDocumentIssuer {
  tradeName: string;
  legalName: string | null;
  taxId: string | null;
  address: string | null;
  phone: string | null;
  branchName: string;
  fiscalRegime: FiscalRegime | null;
}

export interface SaleDocumentLine {
  description: string;
  sku: string | null;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  isTaxed: boolean;
  taxClassification: TaxClassification;
}

export interface SaleDocumentTax {
  name: string;
  /** Fracción: 0.15. */
  rate: number;
  base: number;
  amount: number;
}

export interface SaleDocumentPayment {
  methodName: string;
  amount: number;
  reference: string | null;
}

/** El comprobante completo, para imprimir y reimprimir. */
export interface SaleDocument {
  uuid: string;
  documentType: SaleDocumentType;
  saleNumber: string;
  invoiceSeries: string | null;
  status: string;
  isCancelled: boolean;
  cancellationReason: string | null;
  issuedAt: string;
  isCreditSale: boolean;
  currencyCode: string;
  issuer: SaleDocumentIssuer;
  customerName: string | null;
  customerTaxId: string | null;
  sellerName: string | null;
  lines: SaleDocumentLine[];
  subtotal: number;
  discountTotal: number;
  taxableBase: number;
  zeroRatedBase: number;
  exemptBase: number;
  exoneratedBase: number;
  taxes: SaleDocumentTax[];
  taxTotal: number;
  total: number;
  paidTotal: number;
  changeTotal: number;
  creditAmount: number;
  payments: SaleDocumentPayment[];
  showsTaxBreakdown: boolean;
  dgiAuthorizationNumber: string | null;
  dgiAuthorizationDate: string | null;
  notes: string | null;
}

// ─── Transporte ──────────────────────────────────────────────────────────────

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
      paymentMethods(storeUuid: $storeUuid) { uuid code name type requiresReference isActive }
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
        data { uuid firstname lastname businessName phone identityDocument taxId creditEnabled }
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
  cashSessionUuid customerBalance documentType customerName customerTaxId`;

/** Cobra. Devuelve el ticket, que es lo que hay que imprimir en el acto. */
export const createSale = (input: CreateSaleInput): Promise<SaleReceipt> =>
  request<{ createSale: SaleReceipt }>(
    `mutation CreateSale($input: CreateSaleInput!) {
      createSale(input: $input) { ${RECEIPT_FIELDS} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createSale);

export interface SalePreviewLine {
  variantUuid: string;
  quantity: number;
  subtotal: number;
  taxAmount: number;
  total: number;
}

/** El total que cobraría `createSale`, calculado sin escribir nada. */
export interface SalePreview {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  lines: SalePreviewLine[];
}

/** Calcula subtotal, impuesto, descuento y total con la misma lógica que `createSale`. */
export const previewSale = (input: CreateSaleInput): Promise<SalePreview> =>
  request<{ previewSale: SalePreview }>(
    `query PreviewSale($input: CreateSaleInput!) {
      previewSale(input: $input) {
        subtotal discountTotal taxTotal total
        lines { variantUuid quantity subtotal taxAmount total }
      }
    }`,
    { input: clean(input) },
  ).then((d) => d.previewSale);

/** ¿Puede esta sucursal emitir factura? Si no, `unavailableReason` dice por qué. */
export const fetchPosInvoicing = (
  storeUuid: string,
  branchUuid: string,
): Promise<PosInvoicing> =>
  request<{ posInvoicing: PosInvoicing }>(
    `query PosInvoicing($storeUuid: String!, $branchUuid: String!) {
      posInvoicing(storeUuid: $storeUuid, branchUuid: $branchUuid) {
        isAvailable unavailableReason series fiscalRegime hasDgiAuthorization
      }
    }`,
    { storeUuid, branchUuid },
  ).then((data) => data.posInvoicing);

/** El comprobante de una venta cobrada (ticket o factura). */
export const fetchSaleDocument = (
  storeUuid: string,
  uuid: string,
): Promise<SaleDocument> =>
  request<{ saleDocument: SaleDocument }>(
    `query SaleDocument($storeUuid: String!, $uuid: String!) {
      saleDocument(storeUuid: $storeUuid, uuid: $uuid) {
        uuid documentType saleNumber invoiceSeries status isCancelled
        cancellationReason issuedAt isCreditSale currencyCode
        issuer {
          tradeName legalName taxId address phone branchName fiscalRegime
        }
        customerName customerTaxId sellerName
        lines {
          description sku quantity unitPrice discountAmount subtotal
          taxAmount total isTaxed taxClassification
        }
        subtotal discountTotal taxableBase zeroRatedBase exemptBase exoneratedBase
        taxes { name rate base amount }
        taxTotal total paidTotal changeTotal creditAmount
        payments { methodName amount reference }
        showsTaxBreakdown dgiAuthorizationNumber dgiAuthorizationDate notes
      }
    }`,
    { storeUuid, uuid },
  ).then((data) => data.saleDocument);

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
