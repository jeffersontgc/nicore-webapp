import type {
  FiscalRegime,
  TaxClassification,
  TaxpayerSize,
} from "./fiscal-profile";
import { request } from "./graphql-client";

/*
 * Tipos escritos a mano contra el contrato del handoff (el repo no usa codegen).
 * Todos los montos vienen redondeados a 2 decimales, en córdobas.
 */

export type FiscalReturnAvailability =
  | "AVAILABLE"
  | "MISSING_FISCAL_REGIME"
  | "NOT_GENERAL_REGIME";

export type PmdExemptReason = "NEW_BUSINESS";

export type VatCreditSourceType = "PURCHASE" | "EXPENSE";

export interface MonthlyTaxPeriodArgs {
  storeUuid: string;
  year: number;
  /** 1-12. */
  month: number;
}

export interface VatSalesLine {
  classification: TaxClassification;
  salesBase: number;
  returnsBase: number;
  /** Puede ser negativo. */
  netBase: number;
  /** 0 salvo GRAVADO. */
  salesVat: number;
  returnsVat: number;
  netVat: number;
}

export interface VatReturn {
  /** Siempre 4: GRAVADO, EXENTO, EXONERADO, EXPORTACION. */
  lines: VatSalesLine[];
  saleCount: number;
  saleReturnCount: number;
  debitVat: number;
  creditVat: number;
  purchaseReturnsVat: number;
  netCreditVat: number;
  nonCreditableVat: number;
  /** Con signo: positivo es a pagar, negativo a favor. */
  balance: number;
  vatPayable: number;
  vatInFavor: number;
  creditRowsWithIssues: number;
}

export interface PmdReturn {
  grossIncome: number;
  taxpayerSize: TaxpayerSize;
  /** Fracción de la categoría (0.01 es el 1 %), aunque esté exenta. */
  categoryRate: number;
  /** Fracción aplicada: 0 si está exenta. */
  appliedRate: number;
  amount: number;
  isExempt: boolean;
  exemptReason: PmdExemptReason | null;
  /** `YYYY-MM-DD`; nulo si no hay fecha de inicio de operaciones. */
  exemptUntil: string | null;
  /** `YYYY-MM-DD`; nulo = no se puede evaluar la exención. */
  operationsStartedOn: string | null;
}

export interface MonthlyTaxReturn {
  year: number;
  month: number;
  periodStart: string;
  periodEnd: string;
  availability: FiscalReturnAvailability;
  fiscalRegime: FiscalRegime | null;
  isProfileComplete: boolean;
  isTaxEnabled: boolean;
  /** Nulo si `availability` no es `AVAILABLE`. */
  vat: VatReturn | null;
  pmd: PmdReturn | null;
}

export interface VatCreditAnnexRow {
  sourceType: VatCreditSourceType;
  sourceUuid: string;
  sourceNumber: string;
  supplierTaxId: string | null;
  supplierName: string | null;
  documentNumber: string | null;
  description: string;
  /** `YYYY-MM-DD`. */
  issueDate: string;
  taxableBase: number;
  vatAmount: number;
  rowCode: string | null;
  isRucValid: boolean;
  hasDocumentNumber: boolean;
}

export interface VatCreditAnnex {
  year: number;
  month: number;
  rows: VatCreditAnnexRow[];
  totalTaxableBase: number;
  totalVat: number;
  nonCreditableVat: number;
  returnedVat: number;
}

export interface GeneratedFile {
  fileName: string;
  mimeType: string;
  contentBase64: string;
  rowCount: number;
  flaggedRowCount: number;
  layoutVersion: string;
}

const MONTHLY_TAX_RETURN_FIELDS = `
  year month periodStart periodEnd availability fiscalRegime
  isProfileComplete isTaxEnabled
  vat {
    lines {
      classification salesBase returnsBase netBase salesVat returnsVat netVat
    }
    saleCount saleReturnCount debitVat creditVat purchaseReturnsVat
    netCreditVat nonCreditableVat balance vatPayable vatInFavor
    creditRowsWithIssues
  }
  pmd {
    grossIncome taxpayerSize categoryRate appliedRate amount isExempt
    exemptReason exemptUntil operationsStartedOn
  }
`;

const VAT_CREDIT_ANNEX_FIELDS = `
  year month totalTaxableBase totalVat nonCreditableVat returnedVat
  rows {
    sourceType sourceUuid sourceNumber supplierTaxId supplierName
    documentNumber description issueDate taxableBase vatAmount rowCode
    isRucValid hasDocumentNumber
  }
`;

const PERIOD_VARIABLES = `$storeUuid: String!, $year: Int!, $month: Int!`;
const PERIOD_ARGUMENTS = `storeUuid: $storeUuid, year: $year, month: $month`;

export const fetchMonthlyTaxReturn = (
  args: MonthlyTaxPeriodArgs,
): Promise<MonthlyTaxReturn> =>
  request<{ monthlyTaxReturn: MonthlyTaxReturn }>(
    `query MonthlyTaxReturn(${PERIOD_VARIABLES}) {
       monthlyTaxReturn(${PERIOD_ARGUMENTS}) { ${MONTHLY_TAX_RETURN_FIELDS} }
     }`,
    { ...args },
  ).then((data) => data.monthlyTaxReturn);

export const fetchVatCreditAnnex = (
  args: MonthlyTaxPeriodArgs,
): Promise<VatCreditAnnex> =>
  request<{ vatCreditAnnex: VatCreditAnnex }>(
    `query VatCreditAnnex(${PERIOD_VARIABLES}) {
       vatCreditAnnex(${PERIOD_ARGUMENTS}) { ${VAT_CREDIT_ANNEX_FIELDS} }
     }`,
    { ...args },
  ).then((data) => data.vatCreditAnnex);

export const fetchVatCreditAnnexFile = (
  args: MonthlyTaxPeriodArgs,
): Promise<GeneratedFile> =>
  request<{ vatCreditAnnexFile: GeneratedFile }>(
    `query VatCreditAnnexFile(${PERIOD_VARIABLES}) {
       vatCreditAnnexFile(${PERIOD_ARGUMENTS}) {
         fileName mimeType contentBase64 rowCount flaggedRowCount layoutVersion
       }
     }`,
    { ...args },
  ).then((data) => data.vatCreditAnnexFile);
