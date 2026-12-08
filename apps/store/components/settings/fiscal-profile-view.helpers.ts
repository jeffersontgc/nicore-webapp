import type {
  StoreFiscalProfile,
  UpdateStoreFiscalProfileInput,
} from "@nicore/data";
import { inferPersonTypeFromRuc } from "@nicore/data";

import { TAXPAYER_SIZE_PMD_PERCENT } from "@/lib/fiscal-labels";

/** Lo que se teclea. Los vacíos son "sin declarar" o "sin dato". */
export interface FiscalProfileForm {
  fiscalRegime: string;
  personType: string;
  taxpayerSize: string;
  isWithholdingAgent: boolean;
  municipality: string;
  operationsStartedOn: string;
}

/** Años exentos de PMD contando el de inicio (3 períodos fiscales). */
const PMD_EXEMPT_YEARS = 3;

/** El tipo de persona sin declarar se sugiere con la forma del RUC. */
export const toForm = (profile: StoreFiscalProfile): FiscalProfileForm => ({
  fiscalRegime: profile.fiscalRegime ?? "",
  personType:
    profile.personType ??
    (profile.taxId ? (inferPersonTypeFromRuc(profile.taxId) ?? "") : ""),
  taxpayerSize: profile.taxpayerSize,
  isWithholdingAgent: profile.isWithholdingAgent,
  municipality: profile.municipality ?? "",
  operationsStartedOn: profile.operationsStartedOn ?? "",
});

/**
 * Solo lo que cambió respecto de lo guardado. Un régimen o tipo de persona
 * vacío no se manda: un perfil declarado no vuelve a "sin declarar".
 */
export const buildChanges = (
  profile: StoreFiscalProfile,
  form: FiscalProfileForm,
): Omit<UpdateStoreFiscalProfileInput, "storeUuid"> => {
  const changes: Omit<UpdateStoreFiscalProfileInput, "storeUuid"> = {};

  if (form.fiscalRegime && form.fiscalRegime !== profile.fiscalRegime) {
    changes.fiscalRegime = form.fiscalRegime as UpdateStoreFiscalProfileInput["fiscalRegime"];
  }
  if (form.personType && form.personType !== profile.personType) {
    changes.personType = form.personType as UpdateStoreFiscalProfileInput["personType"];
  }
  if (form.taxpayerSize !== profile.taxpayerSize) {
    changes.taxpayerSize = form.taxpayerSize as UpdateStoreFiscalProfileInput["taxpayerSize"];
  }
  if (form.isWithholdingAgent !== profile.isWithholdingAgent) {
    changes.isWithholdingAgent = form.isWithholdingAgent;
  }
  if (form.municipality.trim() !== (profile.municipality ?? "")) {
    changes.municipality = form.municipality.trim();
  }
  if (form.operationsStartedOn !== (profile.operationsStartedOn ?? "")) {
    changes.operationsStartedOn = form.operationsStartedOn || null;
  }

  return changes;
};

/** Qué se paga hoy de PMD, dicho como lo lee el dueño. */
export const describePmd = (profile: StoreFiscalProfile): string => {
  if (profile.fiscalRegime === "CUOTA_FIJA") return "No aplica en cuota fija";
  if (profile.fiscalRegime === null || profile.pmdRate === null) {
    return "Se sabe al declarar el régimen";
  }
  if (profile.isPmdExempt && profile.operationsStartedOn) {
    const lastExemptYear =
      Number(profile.operationsStartedOn.slice(0, 4)) + PMD_EXEMPT_YEARS - 1;
    return `Exento hasta dic. ${lastExemptYear}`;
  }
  if (profile.isPmdExempt) return "Exento";

  const percent =
    Math.round(profile.pmdRate * 10000) / 100 ||
    TAXPAYER_SIZE_PMD_PERCENT[profile.taxpayerSize];
  return `${percent} % de tus ventas`;
};

/** Hoy como `YYYY-MM-DD` en la zona del navegador, tope del inicio de operaciones. */
export const getTodayIsoDate = (): string => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
};
