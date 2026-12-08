import React from "react";
import {
  getRucError,
  isValidRuc,
  normalizeRuc,
  type PosCustomer,
  type PosInvoicing,
} from "@nicore/data";

import { customerName } from "@/lib/pos-visual";

const NAMELESS_CUSTOMER = "Sin nombre";

export interface InvoiceRequestData {
  customerTaxId?: string;
  customerName?: string;
}

/** Un RUC legado y mal escrito en la ficha no se prellena: no se imprimiría. */
const getPrefilledTaxId = (customer: PosCustomer | null): string => {
  const normalized = normalizeRuc(customer?.taxId ?? "");
  return isValidRuc(normalized) ? normalized : "";
};

/** Sin nombre en la ficha se deja vacío: "Sin nombre" no debe imprimirse. */
const getPrefilledName = (customer: PosCustomer | null): string => {
  if (!customer) return "";
  const name = customerName(customer);
  return name === NAMELESS_CUSTOMER ? "" : name;
};

/**
 * Estado y validación de «Ticket / Factura» en el cobro.
 * El prellenado se hace una sola vez al montar, en el `useState`, sin efectos:
 * el diálogo se monta al cobrar y el cliente no cambia mientras está abierto.
 */
export const useInvoiceRequest = (
  invoicing: PosInvoicing | null,
  customer: PosCustomer | null,
) => {
  const [wantsInvoice, setWantsInvoice] = React.useState<boolean>(false);
  const [taxId, setTaxId] = React.useState<string>(() =>
    getPrefilledTaxId(customer),
  );
  const [name, setName] = React.useState<string>(() => getPrefilledName(customer));

  const isInvoiceAvailable = invoicing?.isAvailable === true;
  const isInvoice = wantsInvoice && isInvoiceAvailable;

  const taxIdError = isInvoice ? getRucError(taxId) : null;
  const hasTaxId = normalizeRuc(taxId) !== "";
  const nameError =
    isInvoice && hasTaxId && name.trim() === ""
      ? "El RUC necesita el nombre o razón social del cliente."
      : null;
  const isValid = !taxIdError && !nameError;

  const buildRequest = (): InvoiceRequestData | null => {
    if (!isInvoice) return null;
    return {
      customerTaxId: hasTaxId ? normalizeRuc(taxId) : undefined,
      customerName: name.trim() || undefined,
    };
  };

  return {
    isInvoice,
    setWantsInvoice,
    taxId,
    setTaxId,
    name,
    setName,
    taxIdError,
    nameError,
    isValid,
    buildRequest,
  };
};

export type InvoiceRequestState = ReturnType<typeof useInvoiceRequest>;
