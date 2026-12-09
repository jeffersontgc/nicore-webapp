import { request } from "./graphql-client";

/*
 * Retenciones IR en la fuente (6a: las que hace la tienda).
 *
 * Tipos escritos a mano contra el contrato del handoff `retenciones-ir.md`
 * (el repo no usa codegen). Alícuotas en fracción (0.02 = 2 %); dinero en
 * córdobas; fechas como `YYYY-MM-DD`.
 */

export type IrWithholdingStatus = "ACTIVE" | "VOIDED";
export type IrWithholdingSourceType = "PURCHASE" | "EXPENSE";
export type IrWithholdingMovement = "WITHHELD" | "VOIDED";

export type IrWithholdingDisabledReason =
  | "NOT_WITHHOLDING_AGENT"
  | "NOT_GENERAL_REGIME"
  | "INVALID_STORE_RUC";

export type IrWithholdingSuggestion =
  | "APPLY"
  | "BELOW_MINIMUM"
  | "SUPPLIER_CUOTA_FIJA"
  | "SUPPLIER_EXEMPT"
  | "MISSING_PARTY_ID";

export interface IrWithholdingCode {
  code: string;
  concept: string;
  rate: number;
  /** Nulo = sin mínimo. */
  minimumBase: number | null;
  canWithhold: boolean;
  canReceive: boolean;
}

export interface IrWithholdingSettings {
  /** La tienda puede retener hoy. */
  isEnabled: boolean;
  /** Nulo si `isEnabled`. */
  disabledReason: IrWithholdingDisabledReason | null;
  catalogVersion: string;
  defaultCode: string;
  codes: IrWithholdingCode[];
}

export interface IrWithholdingProposal {
  suggestion: IrWithholdingSuggestion;
  code: string;
  concept: string;
  rate: number;
  minimumBase: number | null;
  documentSubtotal: number;
  baseAmount: number;
  /** Lo que se retendría, también si es exento o cuota fija (forzar); 0 si falta RUC o está bajo el mínimo. */
  amount: number;
  /** La base está bajo el mínimo del código: no se puede retener ni forzando. */
  isBelowMinimum: boolean;
  partyName: string | null;
  /** Nulo = sin RUC ni cédula (`MISSING_PARTY_ID`). */
  partyTaxId: string | null;
}

export interface IrWithholdingSummary {
  uuid: string;
  /** `RET-000012`. */
  number: string;
  code: string;
  rate: number;
  baseAmount: number;
  amount: number;
  withheldOn: string;
}

/** Lo que se embebe en las mutaciones de compra y gasto. Omitido = no retener. */
export interface IrWithholdingInput {
  /** Omitido = el por defecto del proveedor (o 22). */
  code?: string;
  /** Omitido = el subtotal que calcula el servidor. Solo si el usuario lo cambió. */
  baseAmount?: number;
  /** Mínimo 4 caracteres cuando cambia la base o el proveedor no lleva retención. */
  reason?: string;
}

export interface IrWithholdingProposalArgs {
  storeUuid: string;
  sourceType: IrWithholdingSourceType;
  /** Documento existente (diálogos de pago): ignora proveedor y subtotal. */
  documentUuid?: string;
  supplierUuid?: string;
  vendorTaxId?: string;
  vendorName?: string;
  /** Documento nuevo: requerido si no hay `documentUuid`. */
  documentSubtotal?: number;
  code?: string;
  baseAmount?: number;
}

export interface IrWithholdingCertificateIssuer {
  legalName: string | null;
  tradeName: string;
  taxId: string;
  address: string | null;
}

export interface IrWithholdingCertificate {
  uuid: string;
  number: string;
  status: IrWithholdingStatus;
  withheldOn: string;
  issuer: IrWithholdingCertificateIssuer;
  partyName: string;
  partyTaxId: string;
  code: string;
  concept: string;
  baseAmount: number;
  amount: number;
  rate: number;
  sourceType: IrWithholdingSourceType;
  documentNumber: string;
  supplierDocumentNumber: string | null;
  voidedOn: string | null;
  voidReason: string | null;
  replacesNumber: string | null;
}

export interface IrWithholdingReportRow {
  uuid: string;
  number: string;
  movement: IrWithholdingMovement;
  date: string;
  partyName: string;
  partyTaxId: string;
  code: string;
  rate: number;
  /** Con signo: negativo en `VOIDED`. */
  baseAmount: number;
  amount: number;
  sourceType: IrWithholdingSourceType;
  documentNumber: string;
}

export interface IrWithholdingCodeTotal {
  code: string;
  concept: string;
  rate: number;
  count: number;
  /** Neto: retenido menos anulado. */
  baseAmount: number;
  amount: number;
}

export interface IrWithholdingsMadeReport {
  year: number;
  /** 1-12. */
  month: number;
  periodStart: string;
  periodEnd: string;
  /** Día 5 del mes siguiente, sin corrimiento por feriado. */
  dueDate: string;
  /** La tienda puede retener hoy; el reporte se devuelve igual. */
  isEnabled: boolean;
  rows: IrWithholdingReportRow[];
  byCode: IrWithholdingCodeTotal[];
  totalBase: number;
  totalAmount: number;
}

export interface IrWithholdingResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const SUMMARY_FIELDS = `uuid number code rate baseAmount amount withheldOn`;

/** Para los módulos de compras y gastos, que embeben el resumen en sus filas. */
export const IR_WITHHOLDING_SUMMARY_SELECTION = `withheldAmount
  irWithholding { ${SUMMARY_FIELDS} }`;

export const fetchIrWithholdingSettings = (
  storeUuid: string,
): Promise<IrWithholdingSettings> =>
  request<{ irWithholdingSettings: IrWithholdingSettings }>(
    `query IrWithholdingSettings($storeUuid: String!) {
      irWithholdingSettings(storeUuid: $storeUuid) {
        isEnabled disabledReason catalogVersion defaultCode
        codes { code concept rate minimumBase canWithhold canReceive }
      }
    }`,
    { storeUuid },
  ).then((data) => data.irWithholdingSettings);

export const fetchIrWithholdingProposal = (
  args: IrWithholdingProposalArgs,
): Promise<IrWithholdingProposal> =>
  request<{ irWithholdingProposal: IrWithholdingProposal }>(
    `query IrWithholdingProposal(
      $storeUuid: String!, $sourceType: IrWithholdingSourceType!,
      $documentUuid: String, $supplierUuid: String, $vendorTaxId: String,
      $vendorName: String, $documentSubtotal: Float, $code: String,
      $baseAmount: Float
    ) {
      irWithholdingProposal(
        storeUuid: $storeUuid, sourceType: $sourceType,
        documentUuid: $documentUuid, supplierUuid: $supplierUuid,
        vendorTaxId: $vendorTaxId, vendorName: $vendorName,
        documentSubtotal: $documentSubtotal, code: $code, baseAmount: $baseAmount
      ) {
        suggestion code concept rate minimumBase documentSubtotal baseAmount
        amount isBelowMinimum partyName partyTaxId
      }
    }`,
    { ...args },
  ).then((data) => data.irWithholdingProposal);

export const fetchIrWithholdingCertificate = (
  storeUuid: string,
  uuid: string,
): Promise<IrWithholdingCertificate> =>
  request<{ irWithholdingCertificate: IrWithholdingCertificate }>(
    `query IrWithholdingCertificate($storeUuid: String!, $uuid: String!) {
      irWithholdingCertificate(storeUuid: $storeUuid, uuid: $uuid) {
        uuid number status withheldOn
        issuer { legalName tradeName taxId address }
        partyName partyTaxId code concept baseAmount amount rate sourceType
        documentNumber supplierDocumentNumber voidedOn voidReason replacesNumber
      }
    }`,
    { storeUuid, uuid },
  ).then((data) => data.irWithholdingCertificate);

export const fetchIrWithholdingsMadeReport = (args: {
  storeUuid: string;
  year: number;
  month: number;
}): Promise<IrWithholdingsMadeReport> =>
  request<{ irWithholdingsMadeReport: IrWithholdingsMadeReport }>(
    `query IrWithholdingsMadeReport($storeUuid: String!, $year: Int!, $month: Int!) {
      irWithholdingsMadeReport(storeUuid: $storeUuid, year: $year, month: $month) {
        year month periodStart periodEnd dueDate isEnabled
        totalBase totalAmount
        rows {
          uuid number movement date partyName partyTaxId code rate
          baseAmount amount sourceType documentNumber
        }
        byCode { code concept rate count baseAmount amount }
      }
    }`,
    { ...args },
  ).then((data) => data.irWithholdingsMadeReport);

/** Solo el dueño. */
export const voidIrWithholding = (variables: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<IrWithholdingResult> =>
  request<{ voidIrWithholding: IrWithholdingResult }>(
    `mutation VoidIrWithholding($storeUuid: String!, $uuid: String!, $reason: String!) {
      voidIrWithholding(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        status uuid message
      }
    }`,
    variables,
  ).then((data) => data.voidIrWithholding);
