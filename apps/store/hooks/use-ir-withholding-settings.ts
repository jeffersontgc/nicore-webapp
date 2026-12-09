import {
  fetchIrWithholdingSettings,
  type IrWithholdingSettings,
} from "@nicore/data";

import useReport, { type ReportQuery } from "@/hooks/useReport";

/**
 * Qué códigos hay y si la tienda puede retener. Con `isEnabled` en falso no se
 * pide nada (diálogos que no ofrecen retención en ese momento).
 */
export const useIrWithholdingSettings = (
  storeUuid: string,
  isEnabled: boolean,
): ReportQuery<IrWithholdingSettings> =>
  useReport<IrWithholdingSettings>(
    `ir-withholding-settings:${storeUuid}`,
    () => fetchIrWithholdingSettings(storeUuid),
    isEnabled && storeUuid !== "",
  );
