import type {
  FiscalRegime,
  TaxClassification,
  TaxpayerPersonType,
  TaxpayerSize,
  VatCreditStatus,
} from "@nicore/data";

import type { SelectOption } from "@/components/ui/select";
import type { ChipTone } from "@/components/ui/status-chip";

/*
 * Los valores del servidor son términos legales de la DGI. Acá se dicen como los
 * dice un dueño de negocio.
 */

export const FISCAL_REGIME_LABEL: Record<FiscalRegime, string> = {
  GENERAL: "Régimen general",
  CUOTA_FIJA: "Cuota fija",
};

export const PERSON_TYPE_LABEL: Record<TaxpayerPersonType, string> = {
  NATURAL: "Persona natural",
  JURIDICA: "Persona jurídica (empresa)",
};

/** Cuánto pagan de pago mínimo definitivo (PMD) sobre las ventas. */
export const TAXPAYER_SIZE_PMD_PERCENT: Record<TaxpayerSize, number> = {
  GRANDE: 3,
  PRINCIPAL: 2,
  RESTO: 1,
};

export const TAXPAYER_SIZE_LABEL: Record<TaxpayerSize, string> = {
  GRANDE: "Gran contribuyente",
  PRINCIPAL: "Contribuyente principal",
  RESTO: "Demás contribuyentes",
};

export const TAXPAYER_SIZE_OPTIONS: SelectOption[] = (
  Object.keys(TAXPAYER_SIZE_LABEL) as TaxpayerSize[]
).map((size) => ({
  value: size,
  label: `${TAXPAYER_SIZE_LABEL[size]} (${TAXPAYER_SIZE_PMD_PERCENT[size]} %)`,
}));

export const PERSON_TYPE_OPTIONS: SelectOption[] = (
  Object.keys(PERSON_TYPE_LABEL) as TaxpayerPersonType[]
).map((personType) => ({
  value: personType,
  label: PERSON_TYPE_LABEL[personType],
}));

export const CASH_FIXED_UNAVAILABLE_LABEL = "Cuota fija (no disponible)";

export const TAX_ENABLED_BLOCKS_CASH_FIXED =
  "Tu tienda cobra IVA: pedile a Nicore que lo apague.";

export const CASH_FIXED_LOCK_REASON =
  "En cuota fija esto queda fijo: persona natural, demás contribuyentes y sin retención.";

/** El régimen que no admite IVA, retención ni categoría distinta de «demás». */
export const CASH_FIXED_REGIME: FiscalRegime = "CUOTA_FIJA";

export const UNDECLARED_PLACEHOLDER = "Sin declarar";
export const TAXPAYER_SIZE_PLACEHOLDER = "Elegí una categoría";

export const TAX_CLASSIFICATION_LABEL: Record<TaxClassification, string> = {
  GRAVADO: "Gravado",
  EXENTO: "Exento",
  EXONERADO: "Exonerado",
  EXPORTACION: "Exportación (0 %)",
};

export const TAX_CLASSIFICATION_OPTIONS: SelectOption[] = (
  Object.keys(TAX_CLASSIFICATION_LABEL) as TaxClassification[]
).map((classification) => ({
  value: classification,
  label: TAX_CLASSIFICATION_LABEL[classification],
}));

export const SUPPLIER_REGIME_OPTIONS: SelectOption[] = (
  Object.keys(FISCAL_REGIME_LABEL) as FiscalRegime[]
).map((regime) => ({ value: regime, label: FISCAL_REGIME_LABEL[regime] }));

/** Por qué el IVA de un documento va al costo y no es crédito fiscal. */
export const VAT_CREDIT_STATUS_LABEL: Record<VatCreditStatus, string> = {
  CREDITABLE: "IVA acreditable",
  NO_VAT: "Sin IVA",
  STORE_NOT_CREDITING: "IVA al costo (la tienda no acredita IVA)",
  SUPPLIER_CUOTA_FIJA: "IVA al costo (proveedor de cuota fija)",
  NO_VALID_SUPPLIER_RUC: "IVA al costo (falta RUC válido del proveedor)",
  MISSING_DOCUMENT_NUMBER: "IVA al costo (falta el número del documento)",
};

export const VAT_CREDIT_STATUS_TONE: Record<VatCreditStatus, ChipTone> = {
  CREDITABLE: "exito",
  NO_VAT: "neutro",
  STORE_NOT_CREDITING: "aviso",
  SUPPLIER_CUOTA_FIJA: "aviso",
  NO_VALID_SUPPLIER_RUC: "aviso",
  MISSING_DOCUMENT_NUMBER: "aviso",
};
