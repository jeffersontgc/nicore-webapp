"use client";

import React from "react";

import Money from "@/components/ui/money";
import Select, { type SelectOption } from "@/components/ui/select";
import {
  buildCodeLabel,
  buildSuggestionMessage,
  DEFAULT_WITHHOLDING_CODE,
  PROFESSIONAL_SERVICES_HINT,
} from "@/components/ir-withholdings/ir-withholding-field.helpers";
import { formatRate } from "@/components/sale-document/sale-document-print.helpers";
import type { IrWithholdingForm } from "@/hooks/use-ir-withholding-form";
import {
  isReasonRequired,
  isReasonValid,
  MIN_WITHHOLDING_REASON_LENGTH,
} from "@/lib/ir-withholding";

interface IrWithholdingFieldProps {
  form: IrWithholdingForm;
  /** Prefijo de los `id` para que dos campos en pantalla no choquen. */
  idPrefix: string;
  /** Se muestra con la casilla desmarcada (p. ej. «se propondrá al pagar»). */
  uncheckedNotice?: string;
}

const FIELD =
  "w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base";
const LABEL =
  "mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase";

/**
 * Casilla «Retener IR» con el código, la base y el motivo.
 *
 * La regla (mínimo, régimen, proveedor exento) la decide el servidor: aquí solo
 * se muestra lo que propone. Si la tienda no puede retener, no se pinta nada.
 */
const IrWithholdingField = ({
  form,
  idPrefix,
  uncheckedNotice,
}: IrWithholdingFieldProps) => {
  const { settings, proposal } = form;

  if (settings.error !== null) {
    return (
      <p role="alert" className="text-[13px] text-aviso-texto">
        No se pudo consultar si la tienda retiene IR.{" "}
        <button
          type="button"
          onClick={settings.reload}
          className="font-semibold underline underline-offset-2"
        >
          Reintentar
        </button>
      </p>
    );
  }
  if (!form.isAvailable) return null;

  const codeOptions: SelectOption[] = (settings.data?.codes ?? [])
    .filter((code) => code.canWithhold)
    .map((code) => ({ value: code.code, label: buildCodeLabel(code) }));
  const selectedCode: string =
    form.draft.code ||
    proposal?.code ||
    settings.data?.defaultCode ||
    DEFAULT_WITHHOLDING_CODE;
  const suggestionMessage: string | null = proposal
    ? buildSuggestionMessage(proposal)
    : null;
  const needsReason: boolean = proposal
    ? !proposal.isBelowMinimum && isReasonRequired(form.draft, proposal)
    : false;
  const isReasonInvalid: boolean =
    needsReason && form.draft.reason !== "" && !isReasonValid(form.draft.reason);

  return (
    <fieldset className="space-y-3 rounded-campo border border-borde bg-superficie-2 p-3.5">
      <legend className="px-1 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
        Retención IR en la fuente
      </legend>

      <label className="flex cursor-pointer items-center gap-2 text-[14px] font-medium text-texto">
        <input
          type="checkbox"
          checked={form.isChecked}
          onChange={(e) => form.setChecked(e.target.checked)}
          className="h-4 w-4 accent-[var(--violeta)]"
        />
        Retener IR
      </label>

      {!form.isChecked && uncheckedNotice ? (
        <p className="text-xs text-tenue">{uncheckedNotice}</p>
      ) : null}

      {form.isChecked ? (
        <div className="space-y-3">
          {form.isProposalLoading ? (
            <p role="status" aria-live="polite" className="text-xs text-tenue">
              Calculando la retención…
            </p>
          ) : null}

          {form.proposalError ? (
            <p role="alert" className="text-sm font-medium text-error-texto">
              {form.proposalError}{" "}
              <button
                type="button"
                onClick={form.reloadProposal}
                className="font-semibold underline underline-offset-2"
              >
                Reintentar
              </button>
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Código"
              value={selectedCode}
              onChange={form.setCode}
              options={codeOptions}
              hasEmptyOption={false}
            />
            <div>
              <label htmlFor={`${idPrefix}-base`} className={LABEL}>
                Base sin IVA
              </label>
              <input
                id={`${idPrefix}-base`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={form.draft.baseText}
                onChange={(e) => form.setBaseText(e.target.value)}
                placeholder={proposal ? proposal.documentSubtotal.toFixed(2) : ""}
                className={`cifra text-right ${FIELD}`}
              />
            </div>
          </div>

          {proposal && form.amount > 0 ? (
            <p className="text-[13.5px] text-tenue">
              Se retiene{" "}
              <b className="cifra font-semibold text-texto">
                <Money amount={form.amount} />
              </b>{" "}
              ({formatRate(proposal.rate)} de{" "}
              <Money amount={proposal.baseAmount} />
              {proposal.partyName ? ` · ${proposal.partyName}` : ""}).
            </p>
          ) : null}

          {suggestionMessage ? (
            <p
              role="note"
              className="rounded-campo bg-aviso-suave px-3 py-2 text-[13px] font-medium text-aviso-texto"
            >
              {suggestionMessage}
            </p>
          ) : null}

          {needsReason ? (
            <div>
              <label htmlFor={`${idPrefix}-reason`} className={LABEL}>
                Motivo
              </label>
              <input
                id={`${idPrefix}-reason`}
                type="text"
                autoComplete="off"
                value={form.draft.reason}
                onChange={(e) => form.setReason(e.target.value)}
                aria-invalid={isReasonInvalid ? true : undefined}
                placeholder="Por qué cambia la base o se retiene igual"
                className={FIELD}
              />
              <p className="mt-1.5 text-xs text-tenue">
                Mínimo {MIN_WITHHOLDING_REASON_LENGTH} caracteres. Queda en la
                constancia.
              </p>
            </div>
          ) : null}

          <p className="text-xs text-tenue">{PROFESSIONAL_SERVICES_HINT}</p>
        </div>
      ) : null}
    </fieldset>
  );
};

export default IrWithholdingField;
