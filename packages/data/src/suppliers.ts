import type { FiscalRegime } from "./fiscal-profile";
import { request } from "./graphql-client";

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type SupplierType = "PERSON" | "BUSINESS";
export type SupplierStatus = "ACTIVE" | "INACTIVE" | "BLOCKED";

/** Un proveedor, tal como se elige en un pedido o una factura. */
export interface SupplierOption {
  uuid: string;
  firstname: string | null;
  lastname: string | null;
  businessName: string | null;
  supplierCode: string | null;
  phone: string | null;
  taxId: string | null;
  /** `null` = sin declarar. */
  fiscalRegime: FiscalRegime | null;
  status: SupplierStatus;
  /** Días de plazo. De aquí sale el vencimiento de la factura. */
  paymentTermsDays: number;
  creditLimit: number;
}

export interface SupplierPage {
  data: SupplierOption[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

// ─── Transporte ──────────────────────────────────────────────────────────────

const clean = <T extends object>(input: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

export const SUPPLIER_FIELDS = `uuid firstname lastname businessName supplierCode
  phone taxId fiscalRegime status paymentTermsDays creditLimit`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

export const fetchSuppliers = (filters: {
  storeUuid: string;
  search?: string;
  status?: SupplierStatus;
  page?: number;
  take?: number;
}): Promise<SupplierPage> =>
  request<{ suppliers: SupplierPage }>(
    `query Suppliers(
      $storeUuid: String!, $search: String, $status: SupplierStatus,
      $page: Int, $take: Int
    ) {
      suppliers(
        storeUuid: $storeUuid, search: $search, status: $status,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        data { ${SUPPLIER_FIELDS} }
      }
    }`,
    clean(filters),
  ).then((d) => d.suppliers);

/** El nombre de un proveedor, que puede ser persona o negocio. */
export const supplierName = (supplier: {
  firstname?: string | null;
  lastname?: string | null;
  businessName?: string | null;
}): string =>
  supplier.businessName?.trim() ||
  [supplier.firstname, supplier.lastname].filter(Boolean).join(" ").trim() ||
  "Sin nombre";

// ─── Directorio ──────────────────────────────────────────────────────────────

/** Una fila del directorio: el proveedor con lo que se le debe. */
export interface SupplierRow {
  uuid: string;
  name: string;
  supplierCode: string | null;
  type: SupplierType;
  status: SupplierStatus;
  taxId: string | null;
  /** `null` = sin declarar; no bloquea el crédito fiscal. */
  fiscalRegime: FiscalRegime | null;
  phone: string | null;
  email: string | null;
  paymentTermsDays: number;
  creditLimit: number;
  balance: number;
  overdue: number;
  openInvoiceCount: number;
  worstDaysOverdue: number | null;
  lastPurchaseDate: string | null;
  purchaseCount: number;
  purchasedLastYear: number;
  productCount: number;
  primaryContact: string | null;
  primaryContactPhone: string | null;
}

export interface SupplierDirectory {
  data: SupplierRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  /** Totales de todo el filtro, no de la página. */
  totalOwed: number;
  totalOverdue: number;
  activeCount: number;
  withDebtCount: number;
}

const SUPPLIER_ROW = `uuid name supplierCode type status taxId fiscalRegime phone email
  paymentTermsDays creditLimit balance overdue openInvoiceCount worstDaysOverdue
  lastPurchaseDate purchaseCount purchasedLastYear productCount
  primaryContact primaryContactPhone`;

export const fetchSupplierDirectory = (filters: {
  storeUuid: string;
  search?: string;
  status?: SupplierStatus;
  type?: SupplierType;
  withDebtOnly?: boolean;
  overdueOnly?: boolean;
  page?: number;
  take?: number;
}): Promise<SupplierDirectory> =>
  request<{ supplierDirectory: SupplierDirectory }>(
    `query SupplierDirectory(
      $storeUuid: String, $search: String, $status: SupplierStatus,
      $type: SupplierType, $withDebtOnly: Boolean, $overdueOnly: Boolean,
      $page: Int!, $take: Int!
    ) {
      supplierDirectory(
        storeUuid: $storeUuid, search: $search, status: $status, type: $type,
        withDebtOnly: $withDebtOnly, overdueOnly: $overdueOnly,
        page: $page, take: $take
      ) {
        total currentPage lastPage totalOwed totalOverdue activeCount withDebtCount
        data { ${SUPPLIER_ROW} }
      }
    }`,
    { page: 1, take: 20, ...clean(filters) },
  ).then((d) => d.supplierDirectory);

// ─── Ficha ───────────────────────────────────────────────────────────────────

/** La ficha completa de un proveedor. */
export interface SupplierProfile {
  uuid: string;
  name: string;
  businessName: string | null;
  firstname: string | null;
  lastname: string | null;
  supplierCode: string | null;
  type: SupplierType;
  status: SupplierStatus;
  taxId: string | null;
  /** `null` = sin declarar; no bloquea el crédito fiscal. */
  fiscalRegime: FiscalRegime | null;
  /** Código de retención IR por defecto; nulo = automático (22). */
  irWithholdingCode: string | null;
  isIrWithholdingExempt: boolean;
  identityDocument: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  paymentTermsDays: number;
  creditLimit: number;
  notes: string | null;
  createdAt: string;
  balance: number;
  overdue: number;
  openInvoiceCount: number;
  worstDaysOverdue: number | null;
  available: number;
  purchaseCount: number;
  purchasedTotal: number;
  purchasedLastYear: number;
  paidTotal: number;
  returnedTotal: number;
  firstPurchaseDate: string | null;
  lastPurchaseDate: string | null;
  averageDaysToPay: number | null;
  pendingOrderCount: number;
  uninvoicedReceiptCount: number;
  productCount: number;
  contactCount: number;
  addressCount: number;
}

export const fetchSupplierProfile = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<SupplierProfile> =>
  request<{ supplierProfile: SupplierProfile }>(
    `query SupplierProfile($storeUuid: String!, $uuid: String!) {
      supplierProfile(storeUuid: $storeUuid, uuid: $uuid) {
        uuid name businessName firstname lastname supplierCode type status
        taxId fiscalRegime irWithholdingCode isIrWithholdingExempt identityDocument email phone website paymentTermsDays creditLimit
        notes createdAt balance overdue openInvoiceCount worstDaysOverdue available
        purchaseCount purchasedTotal purchasedLastYear paidTotal returnedTotal
        firstPurchaseDate lastPurchaseDate averageDaysToPay
        pendingOrderCount uninvoicedReceiptCount productCount
        contactCount addressCount
      }
    }`,
    variables,
  ).then((d) => d.supplierProfile);

// ─── Contactos y direcciones ─────────────────────────────────────────────────

export interface SupplierContact {
  uuid: string;
  name: string;
  position: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
}

export interface SupplierAddress {
  uuid: string;
  label: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  isBilling: boolean;
  isShipping: boolean;
}

export const fetchSupplierContacts = (variables: {
  storeUuid: string;
  supplierUuid: string;
}): Promise<SupplierContact[]> =>
  request<{ supplierContacts: SupplierContact[] }>(
    `query SupplierContacts($storeUuid: String!, $supplierUuid: String!) {
      supplierContacts(storeUuid: $storeUuid, supplierUuid: $supplierUuid) {
        uuid name position email phone isPrimary
      }
    }`,
    variables,
  ).then((d) => d.supplierContacts);

export const fetchSupplierAddresses = (variables: {
  storeUuid: string;
  supplierUuid: string;
}): Promise<SupplierAddress[]> =>
  request<{ supplierAddresses: SupplierAddress[] }>(
    `query SupplierAddresses($storeUuid: String!, $supplierUuid: String!) {
      supplierAddresses(storeUuid: $storeUuid, supplierUuid: $supplierUuid) {
        uuid label address city state isBilling isShipping
      }
    }`,
    variables,
  ).then((d) => d.supplierAddresses);

// ─── Productos que surte ─────────────────────────────────────────────────────

export interface SupplierProductRow {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string | null;
  supplierSku: string | null;
  currentCost: number | null;
  lastCost: number | null;
  averageCost: number | null;
  minimumOrderQuantity: number | null;
  leadTimeDays: number | null;
  isPreferred: boolean;
  stock: number;
  lastPurchasedCost: number | null;
  lastPurchasedAt: string | null;
  otherSuppliers: number;
}

export interface SupplierProductPage {
  data: SupplierProductRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

export const fetchSupplierProducts = (filters: {
  storeUuid: string;
  supplierUuid: string;
  branchUuid?: string;
  search?: string;
  preferredOnly?: boolean;
  page?: number;
  take?: number;
}): Promise<SupplierProductPage> =>
  request<{ supplierProducts: SupplierProductPage }>(
    `query SupplierProducts(
      $storeUuid: String, $supplierUuid: String!, $branchUuid: String,
      $search: String, $preferredOnly: Boolean, $page: Int!, $take: Int!
    ) {
      supplierProducts(
        storeUuid: $storeUuid, supplierUuid: $supplierUuid,
        branchUuid: $branchUuid, search: $search, preferredOnly: $preferredOnly,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          variantUuid productName variantName sku supplierSku
          currentCost lastCost averageCost minimumOrderQuantity leadTimeDays
          isPreferred stock lastPurchasedCost lastPurchasedAt otherSuppliers
        }
      }
    }`,
    { page: 1, take: 50, ...clean(filters) },
  ).then((d) => d.supplierProducts);

// ─── Estado de cuenta ────────────────────────────────────────────────────────

export type SupplierTransactionType =
  | "PURCHASE"
  | "PAYMENT"
  | "RETURN"
  | "REVERSAL"
  | "ADJUSTMENT"
  | "WITHHOLDING"
  | "WITHHOLDING_VOID";

export interface SupplierStatementRow {
  uuid: string;
  createdAt: string;
  transactionType: SupplierTransactionType;
  amount: number;
  signedAmount: number;
  balanceAfter: number;
  reference: string | null;
  documentNumber: string | null;
  notes: string | null;
  createdByName: string | null;
}

export interface SupplierStatement {
  data: SupplierStatementRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  openingBalance: number;
  closingBalance: number;
  chargedTotal: number;
  paidTotal: number;
  returnedTotal: number;
}

export const fetchSupplierStatement = (filters: {
  storeUuid: string;
  supplierUuid: string;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<SupplierStatement> =>
  request<{ supplierStatement: SupplierStatement }>(
    `query SupplierStatement(
      $storeUuid: String, $supplierUuid: String!, $from: String, $to: String,
      $page: Int!, $take: Int!
    ) {
      supplierStatement(
        storeUuid: $storeUuid, supplierUuid: $supplierUuid,
        from: $from, to: $to, page: $page, take: $take
      ) {
        total currentPage lastPage
        openingBalance closingBalance chargedTotal paidTotal returnedTotal
        data {
          uuid createdAt transactionType amount signedAmount balanceAfter
          reference documentNumber notes createdByName
        }
      }
    }`,
    { page: 1, take: 50, ...clean(filters) },
  ).then((d) => d.supplierStatement);

// ─── Escritura ───────────────────────────────────────────────────────────────

export interface SupplierResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const RESULT = `status uuid message`;

export const createSupplier = (input: {
  storeUuid: string;
  type?: SupplierType;
  businessName?: string;
  firstname?: string;
  lastname?: string;
  supplierCode?: string;
  taxId?: string;
  fiscalRegime?: FiscalRegime;
  irWithholdingCode?: string;
  isIrWithholdingExempt?: boolean;
  email?: string;
  phone?: string;
  paymentTermsDays?: number;
  creditLimit?: number;
  notes?: string;
}): Promise<SupplierResult> =>
  request<{ createSupplier: SupplierResult }>(
    `mutation CreateSupplier($input: CreateSupplierInput!) {
      createSupplier(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createSupplier);

/**
 * Guarda cambios en la ficha.
 *
 * Los campos de texto se mandan aunque vayan vacíos —por eso no pasan por
 * `clean`—: mandar `""` es cómo se borra un correo, y filtrarlo dejaría el dato
 * viejo en su sitio sin que nadie entienda por qué.
 */
export const updateSupplier = (input: {
  storeUuid: string;
  uuid: string;
  businessName?: string;
  firstname?: string;
  lastname?: string;
  taxId?: string;
  fiscalRegime?: FiscalRegime;
  /** `null` explícito = volver a automático. */
  irWithholdingCode?: string | null;
  isIrWithholdingExempt?: boolean;
  email?: string;
  phone?: string;
  paymentTermsDays?: number;
  creditLimit?: number;
  status?: SupplierStatus;
  notes?: string;
}): Promise<SupplierResult> =>
  request<{ updateSupplier: SupplierResult }>(
    `mutation UpdateSupplier($input: UpdateSupplierInput!) {
      updateSupplier(input: $input) { ${RESULT} }
    }`,
    {
      input: Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      ),
    },
  ).then((d) => d.updateSupplier);

export const addSupplierContact = (input: {
  storeUuid: string;
  supplierUuid: string;
  firstname: string;
  lastname?: string;
  position?: string;
  email?: string;
  phone?: string;
  isPrimary?: boolean;
}): Promise<SupplierResult> =>
  request<{ addSupplierContact: SupplierResult }>(
    `mutation AddSupplierContact($input: SupplierContactInput!) {
      addSupplierContact(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.addSupplierContact);

export const removeSupplierContact = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<SupplierResult> =>
  request<{ removeSupplierContact: SupplierResult }>(
    `mutation RemoveSupplierContact($storeUuid: String!, $uuid: String!) {
      removeSupplierContact(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.removeSupplierContact);

export const addSupplierAddress = (input: {
  storeUuid: string;
  supplierUuid: string;
  label?: string;
  address: string;
  city?: string;
  state?: string;
  isBilling?: boolean;
  isShipping?: boolean;
}): Promise<SupplierResult> =>
  request<{ addSupplierAddress: SupplierResult }>(
    `mutation AddSupplierAddress($input: SupplierAddressInput!) {
      addSupplierAddress(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.addSupplierAddress);

export const removeSupplierAddress = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<SupplierResult> =>
  request<{ removeSupplierAddress: SupplierResult }>(
    `mutation RemoveSupplierAddress($storeUuid: String!, $uuid: String!) {
      removeSupplierAddress(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.removeSupplierAddress);

export const linkSupplierProduct = (input: {
  storeUuid: string;
  supplierUuid: string;
  variantUuid: string;
  supplierSku?: string;
  currentCost?: number;
  minimumOrderQuantity?: number;
  leadTimeDays?: number;
  isPreferred?: boolean;
}): Promise<SupplierResult> =>
  request<{ linkSupplierProduct: SupplierResult }>(
    `mutation LinkSupplierProduct($input: SupplierProductInput!) {
      linkSupplierProduct(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.linkSupplierProduct);

export const unlinkSupplierProduct = (variables: {
  storeUuid: string;
  supplierUuid: string;
  variantUuid: string;
}): Promise<SupplierResult> =>
  request<{ unlinkSupplierProduct: SupplierResult }>(
    `mutation UnlinkSupplierProduct(
      $storeUuid: String!, $supplierUuid: String!, $variantUuid: String!
    ) {
      unlinkSupplierProduct(
        storeUuid: $storeUuid, supplierUuid: $supplierUuid, variantUuid: $variantUuid
      ) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.unlinkSupplierProduct);
