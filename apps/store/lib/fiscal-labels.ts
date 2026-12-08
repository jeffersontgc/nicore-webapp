import type {
  FiscalRegime,
  TaxpayerPersonType,
  TaxpayerSize,
} from "@nicore/data";

import type { SelectOption } from "@/components/ui/select";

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
