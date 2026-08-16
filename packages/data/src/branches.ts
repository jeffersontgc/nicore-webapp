import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

/**
 * Configuración operativa de una sucursal.
 *
 * **`null` no es "vacío", es "heredá lo de la tienda".** Toda la pantalla
 * depende de esa distinción: un `false` significa que esta sucursal decidió que
 * no, y un `null` que no decide y sigue a la tienda.
 */
export interface BranchSettings {
  uuid: string;
  allowNegativeStock: boolean | null;
  allowCreditSales: boolean | null;
  commissionEnabled: boolean | null;
  cashSessionPerUser: boolean | null;
  currencyCode: string | null;
  timezone: string | null;
}

export interface Branch {
  uuid: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  status: "ACTIVE" | "INACTIVE";
  isMain: boolean;
  settings: BranchSettings | null;
}

export interface SuccessResponse {
  status: string;
  uuid?: string | null;
  message?: string | null;
}

const BRANCH_FIELDS = `
  uuid
  name
  code
  address
  phone
  status
  isMain
  settings {
    uuid
    allowNegativeStock
    allowCreditSales
    commissionEnabled
    cashSessionPerUser
    currencyCode
    timezone
  }
`;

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

export const fetchBranches = (): Promise<Branch[]> =>
  request<{ myBranches: Branch[] }>(
    `query MyBranches { myBranches { ${BRANCH_FIELDS} } }`,
  ).then((data) => data.myBranches);

export interface CreateBranchInput {
  storeUuid: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
}

export const createBranch = (
  input: CreateBranchInput,
): Promise<SuccessResponse> =>
  request<{ createBranch: SuccessResponse }>(
    `mutation CreateBranch($input: CreateBranchInput!) { createBranch(input: $input) { status uuid message } }`,
    { input },
  ).then((data) => data.createBranch);

export interface UpdateBranchInput {
  uuid: string;
  name?: string;
  code?: string;
  address?: string;
  phone?: string;
}

export const updateBranch = (
  input: UpdateBranchInput,
): Promise<SuccessResponse> =>
  request<{ updateBranch: SuccessResponse }>(
    `mutation UpdateBranch($input: UpdateBranchInput!) { updateBranch(input: $input) { status message } }`,
    { input },
  ).then((data) => data.updateBranch);

export const setBranchStatus = (
  uuid: string,
  isActive: boolean,
): Promise<SuccessResponse> =>
  request<{ setBranchStatus: SuccessResponse }>(
    `mutation SetBranchStatus($input: SetBranchStatusInput!) { setBranchStatus(input: $input) { status message } }`,
    { input: { uuid, isActive } },
  ).then((data) => data.setBranchStatus);

export const setMainBranch = (uuid: string): Promise<SuccessResponse> =>
  request<{ setMainBranch: SuccessResponse }>(
    `mutation SetMainBranch($input: SetMainBranchInput!) { setMainBranch(input: $input) { status message } }`,
    { input: { uuid } },
  ).then((data) => data.setMainBranch);

/**
 * Guarda la configuración.
 *
 * **Solo se mandan los campos que se quieren tocar.** El backend distingue tres
 * estados —ausente, `null` y valor— así que enviar el objeto entero convertiría
 * cada guardado en un "poné exactamente esto", y lo que no se tocó se perdería.
 */
export interface UpdateBranchSettingsInput {
  branchUuid: string;
  allowNegativeStock?: boolean | null;
  allowCreditSales?: boolean | null;
  commissionEnabled?: boolean | null;
  cashSessionPerUser?: boolean | null;
  currencyCode?: string | null;
  timezone?: string | null;
}

export const updateBranchSettings = (
  input: UpdateBranchSettingsInput,
): Promise<SuccessResponse> =>
  request<{ updateBranchSettings: SuccessResponse }>(
    `mutation UpdateBranchSettings($input: UpdateBranchSettingsInput!) { updateBranchSettings(input: $input) { status message } }`,
    { input },
  ).then((data) => data.updateBranchSettings);
