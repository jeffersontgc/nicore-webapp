import type {
  IrWithholdingDisabledReason,
  IrWithholdingInput,
  IrWithholdingProposal,
  IrWithholdingSuggestion,
} from "@nicore/data";

import { toNumber } from "@/lib/purchase-labels";
import { roundMoney } from "@/lib/vat";

/** Largo mínimo del motivo que exige el servidor. */
export const MIN_WITHHOLDING_REASON_LENGTH = 4;

/** Pausa antes de pedir la propuesta mientras se teclea. */
export const WITHHOLDING_PROPOSAL_DEBOUNCE_MS = 300;

export const WITHHOLDING_DISABLED_REASON_LABEL: Record<
  IrWithholdingDisabledReason,
  string
> = {
  NOT_WITHHOLDING_AGENT: "el perfil fiscal no marca a la tienda como agente retenedor",
  NOT_GENERAL_REGIME: "la tienda no es del régimen general",
  INVALID_STORE_RUC: "el RUC de la tienda no es válido",
};

/** Sugerencias que se pueden forzar escribiendo el motivo. */
const FORCEABLE_SUGGESTIONS: ReadonlySet<IrWithholdingSuggestion> = new Set([
  "SUPPLIER_CUOTA_FIJA",
  "SUPPLIER_EXEMPT",
]);

export const isForceableSuggestion = (
  suggestion: IrWithholdingSuggestion,
): boolean => FORCEABLE_SUGGESTIONS.has(suggestion);

/** La retención no se puede registrar con esta sugerencia, ni forzando. */
export const isBlockedSuggestion = (
  suggestion: IrWithholdingSuggestion,
): boolean => suggestion === "BELOW_MINIMUM" || suggestion === "MISSING_PARTY_ID";

export interface IrWithholdingDraft {
  /** `""` = el código por defecto. */
  code: string;
  /** `""` = el usuario no tocó la base. */
  baseText: string;
  reason: string;
}

/** `true` si la base tecleada es distinta del subtotal del documento. */
export const hasBaseChanged = (
  baseText: string,
  documentSubtotal: number,
): boolean =>
  baseText.trim() !== "" &&
  roundMoney(toNumber(baseText)) !== roundMoney(documentSubtotal);

export const isReasonRequired = (
  draft: IrWithholdingDraft,
  proposal: IrWithholdingProposal,
): boolean =>
  hasBaseChanged(draft.baseText, proposal.documentSubtotal) ||
  isForceableSuggestion(proposal.suggestion);

export const isReasonValid = (reason: string): boolean =>
  reason.trim().length >= MIN_WITHHOLDING_REASON_LENGTH;

/**
 * Lo que se manda al servidor. No incluye `baseAmount` si el usuario no la
 * cambió: el servidor la calcula del subtotal real del documento.
 */
export const buildIrWithholdingInput = (
  draft: IrWithholdingDraft,
  proposal: IrWithholdingProposal,
): IrWithholdingInput => {
  const isBaseChanged: boolean = hasBaseChanged(
    draft.baseText,
    proposal.documentSubtotal,
  );
  return {
    ...(draft.code !== "" && { code: draft.code }),
    ...(isBaseChanged && { baseAmount: roundMoney(toNumber(draft.baseText)) }),
    ...(isReasonRequired(draft, proposal) && { reason: draft.reason.trim() }),
  };
};
