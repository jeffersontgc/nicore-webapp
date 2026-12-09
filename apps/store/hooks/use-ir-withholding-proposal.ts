import React from "react";
import {
  fetchIrWithholdingProposal,
  type IrWithholdingProposal,
  type IrWithholdingProposalArgs,
} from "@nicore/data";

import useDebounce from "@/hooks/useDebounce";
import useReport from "@/hooks/useReport";
import { WITHHOLDING_PROPOSAL_DEBOUNCE_MS } from "@/lib/ir-withholding";

export interface IrWithholdingProposalQuery {
  /** Nula mientras se espera, si falló, o si no hay nada que proponer. */
  proposal: IrWithholdingProposal | null;
  isLoading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * La propuesta de retención que calcula el servidor (la regla vive allá, no se
 * duplica). Los argumentos se serializan y se retrasan juntos, así que teclear
 * la base o el RUC no dispara una consulta por pulsación y la dependencia del
 * efecto es un string primitivo.
 */
export const useIrWithholdingProposal = (
  args: IrWithholdingProposalArgs,
  isEnabled: boolean,
): IrWithholdingProposalQuery => {
  const serializedArgs: string = JSON.stringify(args);
  const debouncedArgs: string = useDebounce(
    serializedArgs,
    WITHHOLDING_PROPOSAL_DEBOUNCE_MS,
  );
  const settledArgs: IrWithholdingProposalArgs = React.useMemo(
    () => JSON.parse(debouncedArgs) as IrWithholdingProposalArgs,
    [debouncedArgs],
  );

  const query = useReport<IrWithholdingProposal>(
    `ir-withholding-proposal:${debouncedArgs}`,
    () => fetchIrWithholdingProposal(settledArgs),
    isEnabled,
  );

  const isWaiting: boolean =
    isEnabled && (serializedArgs !== debouncedArgs || query.isLoading);

  return {
    proposal: isEnabled && !isWaiting && query.error === null ? query.data : null,
    isLoading: isWaiting,
    error: isEnabled && !isWaiting ? query.error : null,
    reload: query.reload,
  };
};
