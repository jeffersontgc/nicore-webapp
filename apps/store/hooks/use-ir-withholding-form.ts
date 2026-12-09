import React from "react";
import type {
  IrWithholdingInput,
  IrWithholdingProposal,
  IrWithholdingProposalArgs,
  IrWithholdingSettings,
  IrWithholdingSourceType,
} from "@nicore/data";

import { useIrWithholdingProposal } from "@/hooks/use-ir-withholding-proposal";
import { useIrWithholdingSettings } from "@/hooks/use-ir-withholding-settings";
import type { ReportQuery } from "@/hooks/useReport";
import {
  buildIrWithholdingInput,
  isBlockedSuggestion,
  isReasonRequired,
  isReasonValid,
  type IrWithholdingDraft,
} from "@/lib/ir-withholding";
import { toNumber } from "@/lib/purchase-labels";
import { roundMoney } from "@/lib/vat";

export interface UseIrWithholdingFormOptions {
  storeUuid: string;
  sourceType: IrWithholdingSourceType;
  /** Documento existente (diálogos de pago). */
  documentUuid?: string;
  supplierUuid?: string;
  vendorTaxId?: string;
  vendorName?: string;
  /** Documento nuevo: base sin IVA. */
  documentSubtotal?: number;
  /** `false` oculta el campo y no consulta nada. */
  isOffered: boolean;
  /** Marcada hasta que el usuario decida otra cosa. */
  defaultChecked: boolean;
}

export interface IrWithholdingForm {
  isAvailable: boolean;
  settings: ReportQuery<IrWithholdingSettings>;
  isChecked: boolean;
  draft: IrWithholdingDraft;
  proposal: IrWithholdingProposal | null;
  isProposalLoading: boolean;
  proposalError: string | null;
  reloadProposal: () => void;
  /** Lo que va al servidor; nulo si no se retiene. */
  input: IrWithholdingInput | null;
  /** Monto que se retendría (0 si no se retiene). */
  amount: number;
  /** Mientras sea `true` no se debería poder guardar. */
  isBlocking: boolean;
  setChecked: (isChecked: boolean) => void;
  setCode: (code: string) => void;
  setBaseText: (baseText: string) => void;
  setReason: (reason: string) => void;
}

const EMPTY_DRAFT: IrWithholdingDraft = { code: "", baseText: "", reason: "" };

/**
 * Estado del campo «Retener IR»: lo que el usuario eligió y lo que el servidor
 * propone. Los diálogos solo piden `input`, `amount` e `isBlocking`.
 */
export const useIrWithholdingForm = (
  options: UseIrWithholdingFormOptions,
): IrWithholdingForm => {
  const {
    storeUuid,
    sourceType,
    documentUuid,
    supplierUuid,
    vendorTaxId,
    vendorName,
    documentSubtotal,
    isOffered,
    defaultChecked,
  } = options;

  const settings = useIrWithholdingSettings(storeUuid, isOffered);
  const isAvailable: boolean = isOffered && settings.data?.isEnabled === true;

  const [choice, setChoice] = React.useState<boolean | null>(null);
  const [draft, setDraft] = React.useState<IrWithholdingDraft>(EMPTY_DRAFT);

  const isChecked: boolean = isAvailable && (choice ?? defaultChecked);
  const canQuery: boolean =
    isChecked && (Boolean(documentUuid) || (documentSubtotal ?? 0) > 0);

  const baseAmount: number = roundMoney(toNumber(draft.baseText));
  const proposalArgs: IrWithholdingProposalArgs = {
    storeUuid,
    sourceType,
    documentUuid,
    supplierUuid,
    vendorTaxId,
    vendorName,
    documentSubtotal,
    code: draft.code === "" ? undefined : draft.code,
    baseAmount: baseAmount > 0 ? baseAmount : undefined,
  };
  const query = useIrWithholdingProposal(proposalArgs, canQuery);
  const { proposal } = query;

  const setChecked = React.useCallback(
    (isNextChecked: boolean): void => setChoice(isNextChecked),
    [],
  );
  const setCode = React.useCallback(
    (code: string): void => setDraft((current) => ({ ...current, code })),
    [],
  );
  const setBaseText = React.useCallback(
    (baseText: string): void =>
      setDraft((current) => ({ ...current, baseText })),
    [],
  );
  const setReason = React.useCallback(
    (reason: string): void => setDraft((current) => ({ ...current, reason })),
    [],
  );

  const resolveOutcome = (): Pick<
    IrWithholdingForm,
    "input" | "amount" | "isBlocking"
  > => {
    // Mientras no se sabe si la tienda retiene, no se deja guardar sin retención.
    if (isOffered && settings.data === null && settings.error === null) {
      return { input: null, amount: 0, isBlocking: true };
    }
    if (!isChecked || !canQuery) {
      return { input: null, amount: 0, isBlocking: false };
    }
    if (proposal === null) {
      return { input: null, amount: 0, isBlocking: true };
    }
    if (proposal.suggestion === "MISSING_PARTY_ID") {
      return { input: null, amount: 0, isBlocking: true };
    }
    if (proposal.isBelowMinimum || isBlockedSuggestion(proposal.suggestion)) {
      return { input: null, amount: 0, isBlocking: false };
    }
    const isReasonMissing: boolean =
      isReasonRequired(draft, proposal) && !isReasonValid(draft.reason);
    return {
      input: buildIrWithholdingInput(draft, proposal),
      amount: proposal.amount,
      isBlocking: isReasonMissing,
    };
  };

  return {
    isAvailable,
    settings,
    isChecked,
    draft,
    proposal,
    isProposalLoading: query.isLoading,
    proposalError: query.error,
    reloadProposal: query.reload,
    ...resolveOutcome(),
    setChecked,
    setCode,
    setBaseText,
    setReason,
  };
};
