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

export type CustomerType = "PERSON" | "BUSINESS";
export type CustomerStatus = "ACTIVE" | "INACTIVE" | "BLOCKED";
export type CreditTransactionType =
  "CHARGE" | "PAYMENT" | "ADJUSTMENT" | "REFUND" | "REVERSAL";

/** Una fila del directorio: el cliente con su fiado. */
export interface CustomerRow {
  uuid: string;
  name: string;
  type: CustomerType;
  status: CustomerStatus;
  identityDocument: string | null;
  taxId: string | null;
  phone: string | null;
  email: string | null;
  priceListName: string | null;
  creditEnabled: boolean;
  creditLimit: number;
  balance: number;
  available: number;
  overdue: number;
  oldestDebtDays: number | null;
  purchaseCount: number;
  purchasedTotal: number;
  purchasedLastYear: number;
  lastPurchaseDate: string | null;
  lastPaymentDate: string | null;
  createdAt: string;
}

export interface CustomerDirectory {
  data: CustomerRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  /** Totales de todo el filtro, no de la página. */
  totalOwed: number;
  totalOverdue: number;
  activeCount: number;
  withCreditCount: number;
  withDebtCount: number;
}

export interface CustomerProfile {
  uuid: string;
  name: string;
  firstname: string | null;
  lastname: string | null;
  businessName: string | null;
  type: CustomerType;
  status: CustomerStatus;
  identityDocument: string | null;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  priceListUuid: string | null;
  priceListName: string | null;
  notes: string | null;
  createdAt: string;
  creditEnabled: boolean;
  hasCreditAccount: boolean;
  creditLimit: number;
  balance: number;
  available: number;
  overdue: number;
  openChargeCount: number;
  oldestDebtDays: number | null;
  nextDueDate: string | null;
  averageDaysToPay: number | null;
  purchaseCount: number;
  purchasedTotal: number;
  purchasedLastYear: number;
  averageTicket: number;
  firstPurchaseDate: string | null;
  lastPurchaseDate: string | null;
  lastPaymentDate: string | null;
  addressCount: number;
  storeAllowsCredit: boolean;
  storeDefaultCreditLimit: number;
}

export interface CustomerStatementRow {
  uuid: string;
  createdAt: string;
  transactionType: CreditTransactionType;
  amount: number;
  signedAmount: number;
  balanceAfter: number;
  reference: string | null;
  notes: string | null;
  saleNumber: string | null;
  branchName: string | null;
  createdByName: string | null;
  dueDate: string | null;
  daysOverdue: number | null;
}

export interface CustomerStatement {
  data: CustomerStatementRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  openingBalance: number;
  closingBalance: number;
  chargedTotal: number;
  paidTotal: number;
}

export interface CustomerSaleRow {
  uuid: string;
  saleNumber: string;
  status: string;
  soldAt: string;
  branchName: string | null;
  sellerName: string | null;
  itemCount: number;
  total: number;
  paidTotal: number;
  creditAmount: number;
}

export interface CustomerSalePage {
  data: CustomerSaleRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  filteredTotal: number;
  filteredCredit: number;
}

export interface CustomerAddress {
  uuid: string;
  label: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  isDefault: boolean;
}

export interface DebtorRow {
  uuid: string;
  name: string;
  identityDocument: string | null;
  phone: string | null;
  balance: number;
  creditLimit: number;
  available: number;
  overdue: number;
  openChargeCount: number;
  oldestDebtDays: number | null;
  nextDueDate: string | null;
  lastPaymentDate: string | null;
  branchNames: string | null;
}

export interface AgingBucket {
  label: string;
  amount: number;
  customerCount: number;
}

export interface DebtorsView {
  data: DebtorRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  totalOwed: number;
  totalOverdue: number;
  debtorCount: number;
  collectedLast30Days: number;
  aging: AgingBucket[];
}

export interface CustomerResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const RESULT = `status uuid message`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

const CUSTOMER_ROW = `uuid name type status identityDocument taxId phone email
  priceListName creditEnabled creditLimit balance available overdue
  oldestDebtDays purchaseCount purchasedTotal purchasedLastYear
  lastPurchaseDate lastPaymentDate createdAt`;

export const fetchCustomerDirectory = (filters: {
  storeUuid: string;
  search?: string;
  status?: CustomerStatus;
  type?: CustomerType;
  creditOnly?: boolean;
  withDebtOnly?: boolean;
  page?: number;
  take?: number;
}): Promise<CustomerDirectory> =>
  request<{ customerDirectory: CustomerDirectory }>(
    `query CustomerDirectory(
      $storeUuid: String, $search: String, $status: CustomerStatus,
      $type: CustomerType, $creditOnly: Boolean, $withDebtOnly: Boolean,
      $page: Int!, $take: Int!
    ) {
      customerDirectory(
        storeUuid: $storeUuid, search: $search, status: $status, type: $type,
        creditOnly: $creditOnly, withDebtOnly: $withDebtOnly,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        totalOwed totalOverdue activeCount withCreditCount withDebtCount
        data { ${CUSTOMER_ROW} }
      }
    }`,
    { page: 1, take: 20, ...clean(filters) },
  ).then((d) => d.customerDirectory);

export const fetchCustomerProfile = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<CustomerProfile> =>
  request<{ customerProfile: CustomerProfile }>(
    `query CustomerProfile($storeUuid: String!, $uuid: String!) {
      customerProfile(storeUuid: $storeUuid, uuid: $uuid) {
        uuid name firstname lastname businessName type status
        identityDocument taxId email phone priceListUuid priceListName notes
        createdAt creditEnabled hasCreditAccount creditLimit balance available
        overdue openChargeCount oldestDebtDays nextDueDate averageDaysToPay
        purchaseCount purchasedTotal purchasedLastYear averageTicket
        firstPurchaseDate lastPurchaseDate lastPaymentDate addressCount
        storeAllowsCredit storeDefaultCreditLimit
      }
    }`,
    variables,
  ).then((d) => d.customerProfile);

export const fetchCustomerStatement = (filters: {
  storeUuid: string;
  customerUuid: string;
  from?: string;
  to?: string;
  openChargesOnly?: boolean;
  page?: number;
  take?: number;
}): Promise<CustomerStatement> =>
  request<{ customerStatement: CustomerStatement }>(
    `query CustomerStatement(
      $storeUuid: String, $customerUuid: String!, $from: String, $to: String,
      $openChargesOnly: Boolean, $page: Int!, $take: Int!
    ) {
      customerStatement(
        storeUuid: $storeUuid, customerUuid: $customerUuid,
        from: $from, to: $to, openChargesOnly: $openChargesOnly,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        openingBalance closingBalance chargedTotal paidTotal
        data {
          uuid createdAt transactionType amount signedAmount balanceAfter
          reference notes saleNumber branchName createdByName dueDate daysOverdue
        }
      }
    }`,
    { page: 1, take: 50, ...clean(filters) },
  ).then((d) => d.customerStatement);

export const fetchCustomerSales = (filters: {
  storeUuid: string;
  customerUuid: string;
  from?: string;
  to?: string;
  creditOnly?: boolean;
  search?: string;
  page?: number;
  take?: number;
}): Promise<CustomerSalePage> =>
  request<{ customerSales: CustomerSalePage }>(
    `query CustomerSales(
      $storeUuid: String, $customerUuid: String!, $from: String, $to: String,
      $creditOnly: Boolean, $search: String, $page: Int!, $take: Int!
    ) {
      customerSales(
        storeUuid: $storeUuid, customerUuid: $customerUuid, from: $from, to: $to,
        creditOnly: $creditOnly, search: $search, page: $page, take: $take
      ) {
        total currentPage lastPage filteredTotal filteredCredit
        data {
          uuid saleNumber status soldAt branchName sellerName
          itemCount total paidTotal creditAmount
        }
      }
    }`,
    { page: 1, take: 50, ...clean(filters) },
  ).then((d) => d.customerSales);

export const fetchCustomerAddresses = (variables: {
  storeUuid: string;
  customerUuid: string;
}): Promise<CustomerAddress[]> =>
  request<{ customerAddresses: CustomerAddress[] }>(
    `query CustomerAddresses($storeUuid: String!, $customerUuid: String!) {
      customerAddresses(storeUuid: $storeUuid, customerUuid: $customerUuid) {
        uuid label address city state isDefault
      }
    }`,
    variables,
  ).then((d) => d.customerAddresses);

export const fetchDebtors = (filters: {
  storeUuid: string;
  search?: string;
  overdueOnly?: boolean;
  branchUuid?: string;
  minimumAgeDays?: number;
  page?: number;
  take?: number;
}): Promise<DebtorsView> =>
  request<{ creditDebtors: DebtorsView }>(
    `query CreditDebtors(
      $storeUuid: String, $search: String, $overdueOnly: Boolean,
      $branchUuid: String, $minimumAgeDays: Int, $page: Int!, $take: Int!
    ) {
      creditDebtors(
        storeUuid: $storeUuid, search: $search, overdueOnly: $overdueOnly,
        branchUuid: $branchUuid, minimumAgeDays: $minimumAgeDays,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        totalOwed totalOverdue debtorCount collectedLast30Days
        aging { label amount customerCount }
        data {
          uuid name identityDocument phone balance creditLimit available
          overdue openChargeCount oldestDebtDays nextDueDate lastPaymentDate
          branchNames
        }
      }
    }`,
    { page: 1, take: 20, ...clean(filters) },
  ).then((d) => d.creditDebtors);

// ─── Escritura ───────────────────────────────────────────────────────────────

export const createCustomer = (input: {
  storeUuid: string;
  type?: CustomerType;
  firstname?: string;
  lastname?: string;
  businessName?: string;
  identityDocument?: string;
  taxId?: string;
  email?: string;
  phone?: string;
  priceListUuid?: string;
  creditEnabled?: boolean;
  creditLimit?: number;
  notes?: string;
}): Promise<CustomerResult> =>
  request<{ createCustomer: CustomerResult }>(
    `mutation CreateCustomer($input: CreateCustomerInput!) {
      createCustomer(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createCustomer);

/**
 * Guarda cambios en la ficha.
 *
 * Los campos de texto se mandan aunque vayan vacíos —por eso no pasan por
 * `clean`—: mandar `""` es cómo se borra un correo, y filtrarlo dejaría el dato
 * viejo en su sitio sin que nadie entienda por qué.
 */
export const updateCustomer = (input: {
  storeUuid: string;
  uuid: string;
  firstname?: string;
  lastname?: string;
  businessName?: string;
  identityDocument?: string;
  taxId?: string;
  email?: string;
  phone?: string;
  priceListUuid?: string;
  status?: CustomerStatus;
  notes?: string;
}): Promise<CustomerResult> =>
  request<{ updateCustomer: CustomerResult }>(
    `mutation UpdateCustomer($input: UpdateCustomerInput!) {
      updateCustomer(input: $input) { ${RESULT} }
    }`,
    {
      input: Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      ),
    },
  ).then((d) => d.updateCustomer);

export const setCustomerCreditTerms = (input: {
  storeUuid: string;
  customerUuid: string;
  creditEnabled: boolean;
  creditLimit?: number;
}): Promise<CustomerResult> =>
  request<{ setCustomerCreditTerms: CustomerResult }>(
    `mutation SetCustomerCreditTerms($input: SetCreditTermsInput!) {
      setCustomerCreditTerms(input: $input) { ${RESULT} }
    }`,
    // `creditEnabled` es booleano y `false` es un valor válido, así que este
    // input no pasa por `clean`: lo filtraría justo cuando se apaga el fiado.
    { input },
  ).then((d) => d.setCustomerCreditTerms);

export const addCustomerAddress = (input: {
  storeUuid: string;
  customerUuid: string;
  label?: string;
  address: string;
  city?: string;
  state?: string;
  isDefault?: boolean;
}): Promise<CustomerResult> =>
  request<{ addCustomerAddress: CustomerResult }>(
    `mutation AddCustomerAddress($input: CustomerAddressInput!) {
      addCustomerAddress(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.addCustomerAddress);

export const removeCustomerAddress = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<CustomerResult> =>
  request<{ removeCustomerAddress: CustomerResult }>(
    `mutation RemoveCustomerAddress($storeUuid: String!, $uuid: String!) {
      removeCustomerAddress(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.removeCustomerAddress);

/** Un abono. En efectivo entra a la caja abierta de quien lo registra. */
export const registerCreditPayment = (input: {
  storeUuid: string;
  customerUuid: string;
  branchUuid: string;
  amount: number;
  paymentMethodUuid?: string;
  reference?: string;
  notes?: string;
}): Promise<CustomerResult> =>
  request<{ registerCreditPayment: CustomerResult }>(
    `mutation RegisterCreditPayment($input: RegisterCreditPaymentInput!) {
      registerCreditPayment(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.registerCreditPayment);

export const adjustCustomerCredit = (input: {
  storeUuid: string;
  customerUuid: string;
  amount: number;
  reason: string;
}): Promise<CustomerResult> =>
  request<{ adjustCustomerCredit: CustomerResult }>(
    `mutation AdjustCustomerCredit($input: AdjustCreditInput!) {
      adjustCustomerCredit(input: $input) { ${RESULT} }
    }`,
    { input },
  ).then((d) => d.adjustCustomerCredit);

export const setCreditDueDate = (input: {
  storeUuid: string;
  transactionUuid: string;
  dueDate?: string;
  days?: number;
}): Promise<CustomerResult> =>
  request<{ setCreditDueDate: CustomerResult }>(
    `mutation SetCreditDueDate($input: SetCreditDueDateInput!) {
      setCreditDueDate(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.setCreditDueDate);
