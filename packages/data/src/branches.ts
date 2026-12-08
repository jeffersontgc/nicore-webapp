import { request } from "./graphql-client";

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
  /** `null` = sin serie: la sucursal no puede facturar. */
  invoiceSeries: string | null;
  dgiAuthorizationNumber: string | null;
  /** `YYYY-MM-DD`. */
  dgiAuthorizationDate: string | null;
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
  invoiceSeries
  dgiAuthorizationNumber
  dgiAuthorizationDate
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
  /** Ausente = no tocar; "" = quitar (solo si no emitió facturas). */
  invoiceSeries?: string;
  /** Ausente = no tocar; "" = quitar. */
  dgiAuthorizationNumber?: string;
  /** Ausente = no tocar; `null` = quitar; `YYYY-MM-DD`. */
  dgiAuthorizationDate?: string | null;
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
