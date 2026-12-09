"use client";

import React from "react";
import { convertAmount, type Conversion, type CurrencyRow } from "@nicore/data";
import { ArrowLeftRight, Calculator } from "lucide-react";

import Card from "@/components/ui/card";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  formatDate,
  formatRate,
  RATE_SOURCE,
  toNumber,
} from "@/lib/rate-labels";

interface Props {
  storeUuid: string;
  currencies: CurrencyRow[];
  from: string;
  to: string;
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo convertir.";

/**
 * El convertidor.
 *
 * Es lo que se usa a diario: llega un cliente con dólares y hay que decirle
 * cuántos córdobas son. Sin esto, la respuesta sale de una calculadora del
 * teléfono con una tasa recordada de memoria, que es exactamente el error que
 * esta pantalla existe para evitar.
 *
 * **Convierte en el servidor.** Multiplicar aquí por la tasa que se está
 * enseñando sería más rápido, pero dejaría dos criterios distintos —el de la
 * pantalla y el que aplican las ventas— sobre el mismo número. Y de paso el
 * servidor contesta con **qué tasa usó**: si es de otro día, si viene invertida
 * del par contrario, y si es la de la tienda o la global. Eso es la mitad de la
 * respuesta.
 *
 * **Se dispara al escribir, con retardo.** Un botón "convertir" añade un gesto
 * a la operación más repetida del día.
 */
const ConverterCard = ({ storeUuid, currencies, from, to }: Props) => {
  const { today } = useStoreToday();
  const [amount, setAmount] = React.useState<string>("100");
  const [fromCode, setFromCode] = React.useState<string>(from);
  const [toCode, setToCode] = React.useState<string>(to);
  const [date, setDate] = React.useState<string>(() => today());

  /**
   * La respuesta va **con la clave de la pregunta**.
   *
   * Así no hace falta un efecto que limpie el resultado anterior cuando cambia
   * el importe: si la clave guardada no es la de ahora, lo que hay en pantalla
   * es de otra pregunta y no se enseña. Vaciarlo con `setState` desde el cuerpo
   * del efecto encadena un render de más por cada tecla, que es justo lo que
   * React 19 señala.
   */
  const [answer, setAnswer] = React.useState<{
    key: string;
    result: Conversion | null;
    failure: string | null;
  } | null>(null);

  const value = toNumber(amount);
  const samePair = fromCode === toCode;
  const isValid = value > 0 && !samePair;
  const key = [value, fromCode, toCode, date].join("|");

  React.useEffect((): (() => void) => {
    if (!isValid) return () => undefined;

    let alive = true;

    // Trescientos milisegundos: lo que tarda en terminar de teclear una cifra.
    const timer = window.setTimeout(() => {
      void convertAmount({
        amount: value,
        from: fromCode,
        to: toCode,
        date,
        storeUuid,
      })
        .then((conversion) => {
          if (alive) setAnswer({ key, result: conversion, failure: null });
        })
        .catch((error: unknown) => {
          if (alive) setAnswer({ key, result: null, failure: errorText(error) });
        });
    }, 300);

    return (): void => {
      alive = false;
      window.clearTimeout(timer);
    };
    // `value`, `fromCode`, `toCode` y `date` están todos dentro de `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isValid, storeUuid]);

  // Solo se enseña la respuesta de la pregunta que está en pantalla.
  const current = answer?.key === key ? answer : null;
  const result = current?.result ?? null;
  const failure = samePair
    ? "Elegí dos monedas distintas."
    : (current?.failure ?? null);
  const isBusy = isValid && current === null;

  const options = currencies.filter((currency) => currency.isActive);
  const applied = result?.appliedRate ?? null;

  const swap = (): void => {
    setFromCode(toCode);
    setToCode(fromCode);
  };

  return (
    <Card className="min-w-0">
      <div className="flex items-center gap-2 border-b border-borde px-4 py-3">
        <Calculator size={16} aria-hidden="true" className="text-tenue" />
        <h3 className="text-[15px] font-semibold tracking-tight text-texto">
          Convertir
        </h3>
      </div>

      {/* En pila y no en tres columnas.
          Esta tarjeta ocupa un tercio del ancho, y con "importe | invertir |
          resultado" en fila el tercer bloque se montaba encima del botón: los
          clics del botón caían en el resultado y el sentido no se invertía
          nunca. Apilado, cada fila tiene el ancho entero de la tarjeta y el
          botón queda solo en su renglón. */}
      <div className="space-y-3 p-4">
        <div className="space-y-1.5">
          <label
            htmlFor="conv-amount"
            className="block text-xs font-semibold text-texto"
          >
            Cuánto
          </label>
          <div className="flex gap-2">
            <input
              id="conv-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              // `w-0` además de `flex-1`: un `<input>` arrastra el ancho de sus
              // veinte caracteres por omisión como tamaño mínimo, y en un
              // teléfono de 375 px eso empujaba la tarjeta —y con ella la
              // página entera— veintiún píxeles de más hacia la derecha.
              className="cifra w-0 min-w-0 flex-1 text-right h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            />
            <select
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value)}
              aria-label="Moneda de origen"
              className="w-24 shrink-0 px-2 font-semibold h-[38px] rounded-campo border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              {options.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* La línea con el botón en medio: dice que lo de arriba y lo de abajo
            son los dos extremos de la misma operación. 36 px de lado (44 al tacto) porque se
            pulsa con el pulgar en mitad de una conversión. */}
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="h-px flex-1 bg-borde" />
          <button
            type="button"
            onClick={swap}
            aria-label="Cambiar el sentido de la conversión"
            className="flex size-9 shrink-0 items-center justify-center rounded-campo border border-borde bg-superficie text-tenue shadow-sm transition-colors max-sm:size-11 pointer-coarse:size-11 hover:border-borde-3 hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <ArrowLeftRight size={16} aria-hidden="true" />
          </button>
          <span aria-hidden="true" className="h-px flex-1 bg-borde" />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-texto">
            Queda en
          </span>
          <div className="flex gap-2">
            <output
              htmlFor="conv-amount"
              aria-live="polite"
              className={`cifra flex h-[38px] w-0 min-w-0 flex-1 items-center justify-end rounded-campo border border-borde px-3 text-lg max-sm:h-11 font-bold ${
                result
                  ? "bg-violeta-suave text-violeta-texto"
                  : "bg-superficie-2 text-tenue"
              }`}
            >
              {result
                ? result.convertedAmount.toLocaleString("es-NI", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
                : isBusy
                  ? "…"
                  : "—"}
            </output>
            <select
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              aria-label="Moneda de destino"
              className="w-24 shrink-0 px-2 font-semibold h-[38px] rounded-campo border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              {options.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="conv-date"
            className="block text-xs font-semibold text-texto"
          >
            Con la tasa de
          </label>
          <input
            id="conv-date"
            type="date"
            value={date}
            max={today()}
            onChange={(e) => setDate(e.target.value)}
            className="cifra w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
          />
        </div>

        {failure ? (
          <p role="alert" className="text-sm font-medium text-error-texto">
            {failure}
          </p>
        ) : null}

        {/* Qué tasa se aplicó. Es la parte que un cliente puede discutir, así
            que se enseña entera y no escondida en un tooltip. */}
        {applied ? (
          <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
            Salió a{" "}
            <b className="cifra font-semibold text-texto">
              {formatRate(applied.rate)}
            </b>{" "}
            ({applied.fromCurrencyCode} → {applied.toCurrencyCode}),{" "}
            {RATE_SOURCE[applied.source].label.toLowerCase()},{" "}
            {applied.isStoreRate ? "de esta tienda" : "la global"}.
            {!applied.isExactDate ? (
              <>
                {" "}
                <b className="font-semibold text-aviso-texto">
                  No hay tasa de ese día
                </b>
                : se usó la del {formatDate(applied.effectiveDate)}.
              </>
            ) : null}
            {applied.isInverted ? (
              <> Se calculó invirtiendo el par contrario.</>
            ) : null}
          </p>
        ) : null}
      </div>
    </Card>
  );
};

export default ConverterCard;
