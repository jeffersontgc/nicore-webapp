import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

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

export interface StoreConfigSuccess {
  status: string;
  uuid?: string | null;
  message?: string | null;
}

/**
 * La configuración de la tienda.
 *
 * Los campos vienen en tres grupos y **la pantalla los trata distinto**: lo que
 * el dueño corrige, lo que solo puede ver, y lo que decide sobre cómo se vende.
 * El corte no es estético: la zona horaria y el impuesto reinterpretan lo ya
 * registrado, así que se enseñan pero no se editan desde la tienda.
 */
export interface StoreConfig {
  uuid: string;

  // Editables
  name: string;
  legalName: string | null;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;

  // Solo lectura: los ajusta Nicore
  currencyCode: string;
  timezone: string;
  fiscalCountryCode: string | null;
  taxEnabled: boolean;
  businessTypeName: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "TRIAL" | "CANCELLED";
  createdAt: string;

  // Operación
  allowNegativeStock: boolean;
  allowCreditSales: boolean;
  defaultCreditLimit: number;
  cashSessionPerUser: boolean;
  commissionEnabled: boolean;
  /** La disposición elegida para el punto de venta. */
  selectedTemplate:
    | "default_template"
    | "template_1"
    | "template_2"
    | "template_3"
    | "template_4"
    | "template_5";

  // Los valores por defecto, para verlos
  defaultPriceListName: string | null;
  defaultTaxName: string | null;
  defaultPaymentMethodName: string | null;

  // Cuánta historia hay detrás: es lo que justifica lo que está cerrado
  salesCount: number;
  branchCount: number;
  userCount: number;
}

const CONFIG_FIELDS = `
  uuid
  name legalName taxId email phone address
  currencyCode timezone fiscalCountryCode taxEnabled businessTypeName status
  createdAt
  allowNegativeStock allowCreditSales defaultCreditLimit
  cashSessionPerUser commissionEnabled selectedTemplate
  defaultPriceListName defaultTaxName defaultPaymentMethodName
  salesCount branchCount userCount
`;

export const fetchStoreConfig = (storeUuid: string): Promise<StoreConfig> =>
  request<{ storeConfig: StoreConfig }>(
    `query StoreConfig($storeUuid: String!) {
       storeConfig(storeUuid: $storeUuid) { ${CONFIG_FIELDS} }
     }`,
    { storeUuid },
  ).then((data) => data.storeConfig);

/**
 * Los datos del negocio.
 *
 * Todo opcional menos el uuid, y a propósito: la pantalla manda **solo lo que
 * cambió**. Mandarlo todo haría que un campo vacío en el formulario borrase un
 * dato que nadie tocó.
 */
export interface UpdateStoreProfileInput {
  storeUuid: string;
  name?: string;
  legalName?: string;
  taxId?: string;
  email?: string;
  phone?: string;
  address?: string;
}

export const updateStoreProfile = (
  input: UpdateStoreProfileInput,
): Promise<StoreConfigSuccess> =>
  request<{ updateStoreProfile: StoreConfigSuccess }>(
    `mutation UpdateStoreProfile($input: UpdateStoreProfileInput!) {
       updateStoreProfile(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.updateStoreProfile);

/**
 * Los ajustes de operación.
 *
 * **No lleva zona horaria, moneda ni impuesto** aunque el servidor los guarde en
 * la misma tabla: los tres cambian cómo se lee lo ya registrado y se ajustan
 * desde el console.
 */
export interface UpdateStoreSettingsInput {
  storeUuid: string;
  allowNegativeStock?: boolean;
  allowCreditSales?: boolean;
  defaultCreditLimit?: number;
  cashSessionPerUser?: boolean;
  commissionEnabled?: boolean;
  /** La disposición del punto de venta. */
  selectedTemplate?: StoreConfig["selectedTemplate"];
  /**
   * El impuesto que se le pone a un producto nuevo cuando no se le declara
   * ninguno. `null` lo quita.
   */
  defaultTaxUuid?: string | null;
}

export const updateStoreSettings = (
  input: UpdateStoreSettingsInput,
): Promise<StoreConfigSuccess> =>
  request<{ updateStoreSettings: StoreConfigSuccess }>(
    `mutation UpdateStoreSettings($input: UpdateStoreSettingsInput!) {
       updateStoreSettings(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.updateStoreSettings);

// ─── Quién entra a la tienda ────────────────────────────────────────────────

/**
 * Una persona con acceso.
 *
 * Lleva **dos uuid** y no es redundancia: `uuid` es la cuenta —la persona— y
 * `membershipUuid` es su acceso a esta tienda, que es lo que se da y se quita.
 * La cuenta sigue existiendo cuando se le retira el acceso.
 */
export interface StoreUser {
  uuid: string;
  membershipUuid: string;
  firstname: string;
  lastname: string;
  email: string;
  phone: string | null;
  roleName: string;
  isOwner: boolean;
  /** El portero de verdad: si no está `ACTIVE`, no entra ni vende. */
  status: "ACTIVE" | "INACTIVE" | "INVITED" | "SUSPENDED";
  /** El de la cuenta, que es de la persona y no de la tienda. */
  accountStatus: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING";
  /** Su expediente, si lo tiene. Una cuenta puede no tenerlo. */
  employeeUuid: string | null;
  lastAccessAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface StoreUsersView {
  data: StoreUser[];
  total: number;
  currentPage: number;
  prevPage: number | null;
  nextPage: number | null;
  lastPage: number;
  /** Del filtro y no de la página: cuánta gente puede entrar hoy. */
  activeCount: number;
  blockedCount: number;
}

export interface FetchStoreUsersArgs {
  storeUuid: string;
  search?: string;
  status?: StoreUser["status"];
  withoutEmployeeOnly?: boolean;
  page?: number;
  take?: number;
}

export const fetchStoreUsers = (
  args: FetchStoreUsersArgs,
): Promise<StoreUsersView> =>
  request<{ storeUsersView: StoreUsersView }>(
    `query StoreUsers(
       $storeUuid: String!, $search: String, $status: UserTenantStatus,
       $withoutEmployeeOnly: Boolean, $page: Int, $take: Int
     ) {
       storeUsersView(
         storeUuid: $storeUuid, search: $search, status: $status,
         withoutEmployeeOnly: $withoutEmployeeOnly, page: $page, take: $take
       ) {
         total currentPage prevPage nextPage lastPage
         activeCount blockedCount
         data {
           uuid membershipUuid firstname lastname email phone
           roleName isOwner status accountStatus employeeUuid
           lastAccessAt lastLoginAt createdAt
         }
       }
     }`,
    args as unknown as Record<string, unknown>,
  ).then((data) => data.storeUsersView);

export const setStoreUserAccess = (input: {
  storeUuid: string;
  membershipUuid: string;
  active: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ setStoreUserAccess: StoreConfigSuccess }>(
    `mutation SetStoreUserAccess($input: SetStoreUserAccessInput!) {
       setStoreUserAccess(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.setStoreUserAccess);

/** Alta de vendedor: crea la cuenta **y** su ficha de empleado, en una. */
export interface CreateSellerInput {
  storeUuid: string;
  firstname: string;
  lastname: string;
  email: string;
  password: string;
  phone?: string;
  identityDocument?: string;
  employeeCode?: string;
  storeBranchUuid?: string;
}

export const createSeller = (
  input: CreateSellerInput,
): Promise<StoreConfigSuccess> =>
  request<{ createSeller: StoreConfigSuccess }>(
    `mutation CreateSeller($input: CreateSellerInput!) {
       createSeller(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.createSeller);

// ─── Los catálogos de la tienda ─────────────────────────────────────────────

/**
 * Un impuesto, con **cuánto se usa**.
 *
 * Las dos cuentas no son adorno: son lo que contesta si retirarlo rompe algo.
 * Un impuesto pegado a 34 variantes y a 649 líneas ya vendidas no se retira
 * igual que uno que nadie llegó a usar.
 */
export interface StoreCatalogTax {
  uuid: string;
  name: string;
  code: string;
  /** Fracción: el 15 % es `0.15`, no `15`. */
  rate: number;
  /** Si el precio del estante ya lo lleva dentro. */
  isInclusive: boolean;
  isActive: boolean;
  /** El que se le pone a un producto nuevo. No se puede retirar. */
  isDefault: boolean;
  variantCount: number;
  soldLineCount: number;
}

export interface StoreCatalogPriceList {
  uuid: string;
  name: string;
  code: string | null;
  currencyCode: string;
  /** La de siempre. Siempre hay una y no se puede retirar. */
  isDefault: boolean;
  isActive: boolean;
  itemCount: number;
  customerCount: number;
  saleCount: number;
}

export type PaymentMethodKind =
  | "CASH"
  | "CARD"
  | "BANK_TRANSFER"
  | "MOBILE_PAYMENT"
  | "CHECK"
  | "CREDIT"
  | "OTHER";

export interface StoreCatalogPaymentMethod {
  uuid: string;
  name: string;
  code: string;
  /** Manda: solo `CASH` toca la gaveta. No se cambia después de crear. */
  type: PaymentMethodKind;
  requiresReference: boolean;
  /** Lo decide el tipo, no el dueño. Se enseña, no se edita. */
  allowsChange: boolean;
  isActive: boolean;
  isDefault: boolean;
  paymentCount: number;
}

export interface StoreCatalogs {
  taxes: StoreCatalogTax[];
  priceLists: StoreCatalogPriceList[];
  paymentMethods: StoreCatalogPaymentMethod[];
  /** Si la tienda traslada impuesto. Decide si la pestaña tiene sentido. */
  taxEnabled: boolean;
}

export const fetchStoreCatalogs = (
  storeUuid: string,
): Promise<StoreCatalogs> =>
  request<{ storeCatalogs: StoreCatalogs }>(
    `query StoreCatalogs($storeUuid: String!) {
       storeCatalogs(storeUuid: $storeUuid) {
         taxEnabled
         taxes {
           uuid name code rate isInclusive isActive isDefault
           variantCount soldLineCount
         }
         priceLists {
           uuid name code currencyCode isDefault isActive
           itemCount customerCount saleCount
         }
         paymentMethods {
           uuid name code type requiresReference allowsChange
           isActive isDefault paymentCount
         }
       }
     }`,
    { storeUuid },
  ).then((data) => data.storeCatalogs);

export const updateTax = (input: {
  storeUuid: string;
  uuid: string;
  name?: string;
  code?: string;
  /** Fracción, no porcentaje. */
  rate?: number;
  isInclusive?: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ updateTax: StoreConfigSuccess }>(
    `mutation UpdateTax($input: UpdateTaxInput!) {
       updateTax(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.updateTax);

export const setTaxActive = (input: {
  storeUuid: string;
  uuid: string;
  active: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ setTaxActive: StoreConfigSuccess }>(
    `mutation SetTaxActive($input: SetTaxActiveInput!) {
       setTaxActive(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.setTaxActive);

export const createTax = (input: {
  storeUuid: string;
  name: string;
  code: string;
  rate: number;
  isInclusive?: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ createTax: StoreConfigSuccess }>(
    `mutation CreateTax($input: CreateTaxInput!) {
       createTax(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.createTax);

export const createPriceList = (input: {
  storeUuid: string;
  name: string;
  code: string;
  currencyCode?: string;
}): Promise<StoreConfigSuccess> =>
  request<{ createPriceList: StoreConfigSuccess }>(
    `mutation CreatePriceList($input: CreatePriceListInput!) {
       createPriceList(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.createPriceList);

export const updatePriceList = (input: {
  storeUuid: string;
  uuid: string;
  name?: string;
  code?: string;
  /** Solo se puede poner: una tienda sin lista de siempre no sabe qué cobrar. */
  isDefault?: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ updatePriceList: StoreConfigSuccess }>(
    `mutation UpdatePriceList($input: UpdatePriceListInput!) {
       updatePriceList(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.updatePriceList);

export const setPriceListActive = (input: {
  storeUuid: string;
  uuid: string;
  active: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ setPriceListActive: StoreConfigSuccess }>(
    `mutation SetPriceListActive($input: SetPriceListActiveInput!) {
       setPriceListActive(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.setPriceListActive);

export const createPaymentMethod = (input: {
  storeUuid: string;
  name: string;
  code: string;
  type: PaymentMethodKind;
  requiresReference?: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ createPaymentMethod: StoreConfigSuccess }>(
    `mutation CreatePaymentMethod($input: CreatePaymentMethodInput!) {
       createPaymentMethod(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.createPaymentMethod);

/** **No lleva `type`**: cambiarlo reescribiría arqueos ya cerrados. */
export const updatePaymentMethod = (input: {
  storeUuid: string;
  uuid: string;
  name?: string;
  code?: string;
  requiresReference?: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ updatePaymentMethod: StoreConfigSuccess }>(
    `mutation UpdatePaymentMethod($input: UpdatePaymentMethodInput!) {
       updatePaymentMethod(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.updatePaymentMethod);

export const setPaymentMethodActive = (input: {
  storeUuid: string;
  uuid: string;
  active: boolean;
}): Promise<StoreConfigSuccess> =>
  request<{ setPaymentMethodActive: StoreConfigSuccess }>(
    `mutation SetPaymentMethodActive($input: SetPaymentMethodActiveInput!) {
       setPaymentMethodActive(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.setPaymentMethodActive);
