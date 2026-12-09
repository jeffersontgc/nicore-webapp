"use client";

import React from "react";
import type { PosInvoicing } from "@nicore/data";
import { FileText, Receipt, TriangleAlert } from "lucide-react";

import TextField from "@/components/ui/text-field";
import type { InvoiceRequestState } from "@/hooks/use-invoice-request";

interface InvoiceRequestFieldsProps {
  invoicing: PosInvoicing | null;
  request: InvoiceRequestState;
  hasCustomer: boolean;
}

const OPTION_CLASS =
  "flex h-14 items-center justify-center gap-2 rounded-campo border text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-50";
const OPTION_ACTIVE_CLASS =
  "border-violeta bg-violeta-suave font-semibold text-violeta-texto";
const OPTION_IDLE_CLASS =
  "border-borde bg-superficie font-medium text-texto shadow-sm hover:border-borde-3 hover:bg-superficie-2";

const UNVERIFIED_REASON = "No se pudo verificar la facturación.";

/** Selector Ticket / Factura y, con Factura, RUC y nombre del cliente. */
const InvoiceRequestFields = ({
  invoicing,
  request,
  hasCustomer,
}: InvoiceRequestFieldsProps) => {
  const isAvailable = invoicing?.isAvailable === true;
  const unavailableReason = invoicing
    ? invoicing.unavailableReason
    : UNVERIFIED_REASON;

  return (
    <div className="space-y-3">
      <span className="block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase">
        Comprobante
      </span>
      <div
        className="grid grid-cols-2 gap-2"
        role="group"
        aria-label="Comprobante"
      >
        <button
          type="button"
          aria-pressed={!request.isInvoice}
          onClick={() => request.setWantsInvoice(false)}
          className={`${OPTION_CLASS} ${request.isInvoice ? OPTION_IDLE_CLASS : OPTION_ACTIVE_CLASS}`}
        >
          <Receipt size={18} aria-hidden="true" />
          Ticket
        </button>
        <button
          type="button"
          aria-pressed={request.isInvoice}
          disabled={!isAvailable}
          onClick={() => request.setWantsInvoice(true)}
          className={`${OPTION_CLASS} ${request.isInvoice ? OPTION_ACTIVE_CLASS : OPTION_IDLE_CLASS}`}
        >
          <FileText size={18} aria-hidden="true" />
          Factura
        </button>
      </div>

      {!isAvailable && unavailableReason ? (
        <p className="flex items-start gap-2.5 rounded-campo bg-aviso-suave px-3.5 py-3 text-[13.5px] font-medium text-aviso-texto">
          <TriangleAlert
            size={17}
            aria-hidden="true"
            className="mt-px shrink-0"
          />
          {unavailableReason}
        </p>
      ) : null}

      {request.isInvoice ? (
        <div className="space-y-3">
          <TextField
            fieldSize="touch"
            label="RUC del cliente (opcional)"
            value={request.taxId}
            onChange={(e) => request.setTaxId(e.target.value.toUpperCase())}
            autoComplete="off"
            error={request.taxIdError ?? undefined}
          />
          <TextField
            fieldSize="touch"
            label="Nombre o razón social"
            value={request.name}
            onChange={(e) => request.setName(e.target.value)}
            autoComplete="off"
            error={request.nameError ?? undefined}
            helper={
              hasCustomer
                ? undefined
                : "Sin RUC ni nombre, la factura sale a Consumidor final."
            }
          />
        </div>
      ) : null}
    </div>
  );
};

export default InvoiceRequestFields;
