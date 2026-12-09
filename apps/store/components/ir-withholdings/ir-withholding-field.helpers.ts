import type { IrWithholdingCode, IrWithholdingProposal } from "@nicore/data";

import { formatRate } from "@/components/sale-document/sale-document-print.helpers";

export const PROFESSIONAL_SERVICES_CODE = "27";
export const DEFAULT_WITHHOLDING_CODE = "22";

export const PROFESSIONAL_SERVICES_HINT =
  "Si es un servicio profesional o técnico de una persona natural, usá el código 27 (10 %).";

const formatAmount = (amount: number): string =>
  amount.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** «22 · Compra de bienes y servicios en general (2 %)». */
export const buildCodeLabel = (code: IrWithholdingCode): string =>
  `${code.code} · ${code.concept} (${formatRate(code.rate)})`;

/** Texto bajo el campo según lo que sugirió el servidor; `null` si no hay nada que decir. */
export const buildSuggestionMessage = (
  proposal: IrWithholdingProposal,
): string | null => {
  const belowMinimumMessage = `La base C$ ${formatAmount(proposal.baseAmount)} está por debajo del mínimo de C$ ${formatAmount(proposal.minimumBase ?? 0)} del código ${proposal.code}: no se retiene.`;
  if (proposal.isBelowMinimum) return belowMinimumMessage;
  switch (proposal.suggestion) {
    case "APPLY":
      return null;
    case "BELOW_MINIMUM":
      return belowMinimumMessage;
    case "SUPPLIER_CUOTA_FIJA":
      return "Este proveedor es de cuota fija y no lleva retención. Para retener igual, escribí el motivo.";
    case "SUPPLIER_EXEMPT":
      return "Este proveedor está marcado como exento de retención. Para retener igual, escribí el motivo.";
    case "MISSING_PARTY_ID":
      return `${proposal.partyName ?? "El proveedor"} no tiene RUC ni cédula: la constancia de retención lo exige. Cargalo en su ficha o desmarcá la retención.`;
  }
};
