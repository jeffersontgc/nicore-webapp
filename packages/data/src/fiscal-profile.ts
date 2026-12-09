import { request } from "./graphql-client";
import type { StoreConfigSuccess } from "./store-config";

export type FiscalRegime = "GENERAL" | "CUOTA_FIJA";
/** Cómo trata la DGI a un impuesto del catálogo. */
export type TaxClassification =
  | "GRAVADO"
  | "EXENTO"
  | "EXONERADO"
  | "EXPORTACION";

/** Si el IVA de una compra o un gasto es crédito fiscal, y si no, por qué. */
export type VatCreditStatus =
  | "CREDITABLE"
  | "NO_VAT"
  | "STORE_NOT_CREDITING"
  | "SUPPLIER_CUOTA_FIJA"
  | "NO_VALID_SUPPLIER_RUC"
  | "MISSING_DOCUMENT_NUMBER";

export type TaxpayerPersonType = "NATURAL" | "JURIDICA";
export type TaxpayerSize = "GRANDE" | "PRINCIPAL" | "RESTO";

/**
 * El perfil fiscal de la tienda ante la DGI.
 *
 * `fiscalRegime` y `personType` en `null` significan "sin declarar". `taxEnabled`
 * es de solo lectura: lo ajusta Nicore.
 */
export interface StoreFiscalProfile {
  storeUuid: string;
  legalName: string | null;
  /** Tal cual está guardado: puede ser un valor viejo inválido. */
  taxId: string | null;
  isTaxIdValid: boolean;
  fiscalRegime: FiscalRegime | null;
  personType: TaxpayerPersonType | null;
  taxpayerSize: TaxpayerSize;
  isWithholdingAgent: boolean;
  municipality: string | null;
  /** `YYYY-MM-DD`. */
  operationsStartedOn: string | null;
  taxEnabled: boolean;
  /** Fracción para hoy: 0.01 es el 1 %. `0` si está exenta, `null` si no es régimen general. */
  pmdRate: number | null;
  isPmdExempt: boolean;
  isComplete: boolean;
}

const FISCAL_PROFILE_FIELDS = `
  storeUuid legalName taxId isTaxIdValid
  fiscalRegime personType taxpayerSize isWithholdingAgent
  municipality operationsStartedOn
  taxEnabled pmdRate isPmdExempt isComplete
`;

export const fetchStoreFiscalProfile = (
  storeUuid: string,
): Promise<StoreFiscalProfile> =>
  request<{ storeFiscalProfile: StoreFiscalProfile }>(
    `query StoreFiscalProfile($storeUuid: String!) {
       storeFiscalProfile(storeUuid: $storeUuid) { ${FISCAL_PROFILE_FIELDS} }
     }`,
    { storeUuid },
  ).then((data) => data.storeFiscalProfile);

/**
 * Solo lo que cambió: un campo ausente no se toca. Un perfil declarado no vuelve
 * a "sin declarar", así que ni el régimen ni el tipo de persona admiten `null`.
 * `municipality: ""` y `operationsStartedOn: null` borran.
 */
export interface UpdateStoreFiscalProfileInput {
  storeUuid: string;
  fiscalRegime?: FiscalRegime;
  personType?: TaxpayerPersonType;
  taxpayerSize?: TaxpayerSize;
  isWithholdingAgent?: boolean;
  municipality?: string;
  operationsStartedOn?: string | null;
}

export const updateStoreFiscalProfile = (
  input: UpdateStoreFiscalProfileInput,
): Promise<StoreConfigSuccess> =>
  request<{ updateStoreFiscalProfile: StoreConfigSuccess }>(
    `mutation UpdateStoreFiscalProfile($input: UpdateStoreFiscalProfileInput!) {
       updateStoreFiscalProfile(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.updateStoreFiscalProfile);
