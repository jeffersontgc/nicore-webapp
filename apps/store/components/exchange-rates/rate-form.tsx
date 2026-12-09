"use client";

import React from "react";
import type { CurrencyRow, RateSource } from "@nicore/data";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import { useStoreToday } from "@/hooks/use-store-today";
import { formatRate, RATE_SOURCE, toNumber } from "@/lib/rate-labels";

export interface RateValues {
  fromCurrencyCode: string;
  toCurrencyCode: string;
  rate: number;
  rateDate: string;
  source: RateSource;
  notes: string;
  /** Cuando es falso, la tasa se guarda como global. */
  isStoreRate: boolean;
}

interface Props {
  currencies: CurrencyRow[];
  /** El par con el que abre, tomado del que se está mirando. */
  from: string;
  to: string;
  /** La vigente del par, para avisar de un salto raro antes de guardar. */
  reference: number | null;
  /** Solo el dueño puede tocar la publicación oficial. */
  canRegisterGlobal: boolean;
  onClose: () => void;
  onSave: (values: RateValues) => void;
  isBusy: boolean;
  error: string | null;
}

/** Las fuentes que se pueden registrar a mano. `API` la escribe un importador. */
const SOURCES: RateSource[] = ["OFFICIAL", "COMMERCIAL", "MANUAL"];

/**
 * Registrar la tasa del día.
 *
 * **El alta sobrescribe.** El backend guarda por par, fecha y fuente, así que
 * volver a registrar el mismo día corrige el valor en vez de duplicarlo. Eso es
 * a propósito: la corrección de un dedazo es la operación más frecuente aquí, y
 * obligar a borrar y volver a crear tendría que dejar un hueco en el medio.
 *
 * **Avisa del salto, no lo bloquea.** Si el valor se aparta más de un tres por
 * ciento del vigente, casi siempre es una coma mal puesta —36,6 escrito 3,66 o
 * 366— pero también puede ser un día de verdad malo. Se enseña la advertencia y
 * se deja guardar: el dueño sabe si el córdoba se movió o si se equivocó.
 */
const RateForm = ({
  currencies,
  from,
  to,
  reference,
  canRegisterGlobal,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const { today } = useStoreToday();
  const [fromCode, setFromCode] = React.useState<string>(from);
  const [toCode, setToCode] = React.useState<string>(to);
  const [rate, setRate] = React.useState<string>("");
  const [rateDate, setRateDate] = React.useState<string>(() => today());
  const [source, setSource] = React.useState<RateSource>("COMMERCIAL");
  const [notes, setNotes] = React.useState<string>("");
  const [isStoreRate, setIsStoreRate] = React.useState<boolean>(true);

  const value = toNumber(rate);
  const samePair = fromCode === toCode;
  const isValid = value > 0 && !samePair && rateDate.length === 10;

  // El salto se mide contra la vigente y solo cuando el par no cambió: comparar
  // una tasa córdoba–dólar con la vigente de otro par no diría nada.
  const jump =
    reference && reference > 0 && value > 0 && fromCode === from && toCode === to
      ? Math.abs(((value - reference) / reference) * 100)
      : null;

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (!isValid || isBusy) return;
    onSave({
      fromCurrencyCode: fromCode,
      toCurrencyCode: toCode,
      rate: value,
      rateDate,
      source,
      notes: notes.trim(),
      isStoreRate: canRegisterGlobal ? isStoreRate : true,
    });
  };

  const options = currencies.filter((currency) => currency.isActive);

  return (
    <Modal
      title="Registrar la tasa"
      subtitle="Si ya hay una de ese día y esa fuente, se corrige en vez de duplicarse."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            form="rate-form"
            type="submit"
            disabled={!isValid || isBusy}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar la tasa
          </Button>
        </>
      }
    >
      <form id="rate-form" onSubmit={submit} className="space-y-4">
        {error ? <ErrorNote message={error} /> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="rate-from"
              className="block text-xs font-semibold text-texto"
            >
              De
            </label>
            <select
              id="rate-from"
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value)}
              className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              {options.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code} · {currency.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="rate-to"
              className="block text-xs font-semibold text-texto"
            >
              A
            </label>
            <select
              id="rate-to"
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              {options.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code} · {currency.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {samePair ? (
          <p className="text-sm font-medium text-error-texto">
            Las dos monedas son la misma. Elegí un par distinto.
          </p>
        ) : null}

        <TextField
          label="Cuánto"
          type="text"
          inputMode="decimal"
          autoFocus
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          placeholder="36.6234"
          className="cifra"
          helper={
            samePair
              ? undefined
              : `Cuántos ${toCode} vale 1 ${fromCode}. Hasta seis decimales.`
          }
        />

        {/* La advertencia va debajo del campo, junto a lo que la provoca, y no
            en un cartel al principio del formulario. */}
        {jump !== null && jump > 3 ? (
          <p className="rounded-campo border border-aviso/40 bg-aviso-suave px-3 py-2.5 text-sm text-aviso-texto">
            Se aparta un{" "}
            <b className="cifra font-semibold">{jump.toFixed(1)} %</b> de la
            vigente, que es{" "}
            <b className="cifra font-semibold">{formatRate(reference ?? 0)}</b>.
            Revisá la coma antes de guardar; si el córdoba se movió de verdad,
            seguí adelante.
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="De qué día"
            type="date"
            value={rateDate}
            max={today()}
            onChange={(e) => setRateDate(e.target.value)}
            className="cifra"
            helper="No se puede registrar una tasa del futuro."
          />

          <div className="space-y-1.5">
            <label
              htmlFor="rate-source"
              className="block text-xs font-semibold text-texto"
            >
              De dónde sale
            </label>
            <select
              id="rate-source"
              value={source}
              onChange={(e) => setSource(e.target.value as RateSource)}
              className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              {SOURCES.map((item) => (
                <option key={item} value={item}>
                  {RATE_SOURCE[item].label}
                </option>
              ))}
            </select>
            <p className="text-sm text-tenue">
              La oficial es la que publica el banco; la del negocio es a cómo
              cambiás en el mostrador.
            </p>
          </div>
        </div>

        {canRegisterGlobal ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-texto">
              Para quién
            </legend>
            {[
              {
                value: true,
                label: "Solo para esta tienda",
                hint: "Es la que usan sus ventas y sus documentos.",
              },
              {
                value: false,
                label: "Para todas las tiendas",
                hint: "La publicación oficial. No se puede borrar después: se corrige registrándola otra vez.",
              },
            ].map((option) => (
              <label
                key={String(option.value)}
                className={`flex cursor-pointer gap-3 rounded-campo border p-3 transition-colors ${
                  isStoreRate === option.value
                    ? "border-violeta bg-violeta-suave"
                    : "border-borde bg-superficie-2 hover:border-violeta/50"
                }`}
              >
                <input
                  type="radio"
                  name="alcance"
                  checked={isStoreRate === option.value}
                  onChange={() => setIsStoreRate(option.value)}
                  className="mt-0.5 size-4 shrink-0 accent-violeta"
                />
                <span className="min-w-0">
                  <b className="block text-sm font-semibold text-texto">
                    {option.label}
                  </b>
                  <span className="block text-xs text-tenue">{option.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="rate-notes"
            className="block text-xs font-semibold text-texto"
          >
            Nota
          </label>
          <textarea
            id="rate-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Por qué esta tasa es distinta, si lo es."
            className="w-full py-2.5 rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:text-base pointer-coarse:text-base resize-y"
          />
          <p className="text-sm text-tenue">
            Se puede buscar por la nota en el histórico.
          </p>
        </div>
      </form>
    </Modal>
  );
};

export default RateForm;
