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
  cashSessionPerUser commissionEnabled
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
