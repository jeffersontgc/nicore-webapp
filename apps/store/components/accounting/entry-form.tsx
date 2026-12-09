"use client";

import React from "react";
import {
  createJournalEntry,
  updateJournalEntry,
  type ChartAccount,
  type JournalEntry,
} from "@nicore/data";
import { Plus, Trash2 } from "lucide-react";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import { useStoreToday } from "@/hooks/use-store-today";
import { formatMoney, JOURNALS, toNumber } from "@/lib/accounting-labels";

interface Line {
  key: string;
  accountUuid: string;
  debit: string;
  credit: string;
  description: string;
}

interface Props {
  storeUuid: string;
  accounts: ChartAccount[];
  /** Con ficha, corrige el borrador; sin ella, crea uno nuevo. */
  detail: JournalEntry | null;
  onClose: () => void;
  onSaved: (message: string | null) => void;
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo guardar el asiento.";

const blank = (key: string): Line => ({
  key,
  accountUuid: "",
  debit: "",
  credit: "",
  description: "",
});

/**
 * Un asiento a mano.
 *
 * **El debe y el haber son dos columnas, no un importe con signo.** Es como un
 * contador escribe y lee un asiento, y sobre todo permite comprobar de un
 * vistazo que las dos columnas suman igual. Con un importe firmado, un signo mal
 * puesto pasa desapercibido hasta que el balance no cuadra.
 *
 * **Escribir en una columna vacía la otra.** Una línea cargada y abonada a la
 * vez no significa nada, y el servidor la rechaza; en vez de dejar que el
 * usuario llegue hasta el error, el campo se limpia solo.
 *
 * **El descuadre se enseña mientras se teclea**, con la diferencia y de qué lado
 * falta. Un mensaje al pulsar "guardar" llega tarde: con doce líneas, encontrar
 * dónde sobran ochenta córdobas es el trabajo, y la pantalla lo puede hacer.
 *
 * **Nace en borrador**, siempre. Se teclea con veinte cifras delante y la
 * probabilidad de equivocarse es alta; el borrador da la oportunidad de releerlo
 * antes de que entre al balance.
 */
const EntryForm = ({ storeUuid, accounts, detail, onClose, onSaved }: Props) => {
  const { today } = useStoreToday();
  // La clave de cada línea sale de un contador en una referencia y no de una
  // variable de módulo: reasignar algo de fuera durante el render es un efecto
  // secundario que React 19 señala.
  const nextKey = React.useRef(0);
  const takeKey = (): string => {
    nextKey.current += 1;
    return `l${nextKey.current}`;
  };

  const [entryDate, setEntryDate] = React.useState<string>(
    detail?.entryDate?.slice(0, 10) ?? today(),
  );
  const [description, setDescription] = React.useState<string>(
    detail?.description ?? "",
  );
  const [journalCode, setJournalCode] = React.useState<string>(
    detail?.journalCode ?? "MAN",
  );
  const [reference, setReference] = React.useState<string>("");
  const [lines, setLines] = React.useState<Line[]>(() =>
    detail?.lines && detail.lines.length > 0
      ? detail.lines.map((line, index) => ({
          key: `e${index}`,
          accountUuid: line.accountUuid,
          debit: line.debit > 0 ? String(line.debit) : "",
          credit: line.credit > 0 ? String(line.credit) : "",
          description: line.description ?? "",
        }))
      : [blank("l0"), blank("l0b")],
  );

  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [failure, setFailure] = React.useState<string | null>(null);

  const debit = lines.reduce((sum, line) => sum + toNumber(line.debit), 0);
  const credit = lines.reduce((sum, line) => sum + toNumber(line.credit), 0);
  const difference = Math.round((debit - credit) * 100) / 100;
  const balances = Math.abs(difference) < 0.005;

  const filled = lines.filter(
    (line) =>
      line.accountUuid &&
      (toNumber(line.debit) > 0 || toNumber(line.credit) > 0),
  );
  const isValid =
    balances &&
    debit > 0 &&
    filled.length >= 2 &&
    description.trim().length >= 3 &&
    entryDate.length === 10;

  const patch = (key: string, change: Partial<Line>): void =>
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...change } : line)),
    );

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (!isValid || isBusy) return;

    setIsBusy(true);
    setFailure(null);

    const input = {
      storeUuid,
      entryDate,
      description: description.trim(),
      journalCode,
      ...(reference.trim() && { reference: reference.trim() }),
      lines: filled.map((line) => ({
        accountUuid: line.accountUuid,
        debit: toNumber(line.debit),
        credit: toNumber(line.credit),
        ...(line.description.trim() && {
          description: line.description.trim(),
        }),
      })),
    };

    void (detail
      ? updateJournalEntry({ uuid: detail.uuid, input })
      : createJournalEntry(input)
    )
      .then((result) => onSaved(result.message))
      .catch((error: unknown) => setFailure(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  return (
    <Modal
      title={detail ? `Corregir ${detail.entryNumber}` : "Asiento a mano"}
      subtitle={
        detail
          ? "Solo se corrigen los borradores. Uno contabilizado se revierte."
          : "Para lo que el motor no sabe: depreciación, capital, reclasificaciones."
      }
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            form="entry-form"
            type="submit"
            disabled={!isValid || isBusy}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {detail ? "Guardar" : "Guardar en borrador"}
          </Button>
        </>
      }
    >
      <form id="entry-form" onSubmit={submit} className="space-y-4">
        {failure ? <ErrorNote message={failure} /> : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <TextField
            label="Fecha"
            type="date"
            value={entryDate}
            max={today()}
            onChange={(e) => setEntryDate(e.target.value)}
            className="cifra"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="entry-journal"
              className="block text-xs font-semibold text-texto"
            >
              Diario
            </label>
            <select
              id="entry-journal"
              value={journalCode}
              onChange={(e) => setJournalCode(e.target.value)}
              className="w-full h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
            >
              {JOURNALS.filter((item) => item.code !== "CIE").map((item) => (
                <option key={item.code} value={item.code}>
                  {item.code} · {item.label}
                </option>
              ))}
            </select>
          </div>

          <TextField
            label="Referencia"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Nº de documento, si hay"
          />
        </div>

        <TextField
          label="Concepto"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Depreciación del mes de agosto"
          helper="Es lo que se lee en el libro. Escribí de qué se trata."
        />

        {/* ─── Las líneas ─────────────────────────────────────────────────── */}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-texto">Líneas</span>
            <Button
              size="md"
              variant="secondary"
              type="button"
              onClick={() => setLines((current) => [...current, blank(takeKey())])}
            >
              <Plus size={15} aria-hidden="true" />
              Añadir línea
            </Button>
          </div>

          <ul className="space-y-2">
            {lines.map((line) => (
              <li
                key={line.key}
                className="grid gap-2 rounded-campo border border-borde bg-superficie-2 p-2.5 lg:grid-cols-[minmax(0,1fr)_110px_110px_auto]"
              >
                <select
                  value={line.accountUuid}
                  onChange={(e) =>
                    patch(line.key, { accountUuid: e.target.value })
                  }
                  aria-label="Cuenta"
                  className="w-full min-w-0 h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                >
                  <option value="">Elegí la cuenta…</option>
                  {accounts.map((account) => (
                    <option key={account.uuid} value={account.uuid}>
                      {account.code} {account.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  inputMode="decimal"
                  value={line.debit}
                  aria-label="Debe"
                  placeholder="Debe"
                  onChange={(e) =>
                    // Escribir en una columna vacía la otra: una línea cargada
                    // y abonada a la vez no significa nada, y el servidor la
                    // rechaza. Mejor que no se pueda teclear.
                    patch(line.key, { debit: e.target.value, credit: "" })
                  }
                  className="cifra w-0 min-w-0 text-right lg:w-auto h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={line.credit}
                  aria-label="Haber"
                  placeholder="Haber"
                  onChange={(e) =>
                    patch(line.key, { credit: e.target.value, debit: "" })
                  }
                  className="cifra w-0 min-w-0 text-right lg:w-auto h-[38px] rounded-campo px-3 border border-borde bg-superficie text-[13px] text-texto transition-colors placeholder:text-tenue-2 hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base"
                />

                <button
                  type="button"
                  onClick={() =>
                    setLines((current) =>
                      current.length <= 2
                        ? current
                        : current.filter((item) => item.key !== line.key),
                    )
                  }
                  disabled={lines.length <= 2}
                  aria-label="Quitar la línea"
                  title={
                    lines.length <= 2
                      ? "Un asiento necesita al menos dos líneas"
                      : "Quitar la línea"
                  }
                  className="flex size-9 shrink-0 items-center justify-center rounded-campo text-tenue max-sm:size-11 pointer-coarse:size-11 transition-colors enabled:hover:bg-error-suave enabled:hover:text-error-texto disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* ─── El cuadre, mientras se teclea ──────────────────────────────── */}

        <div
          className={`flex flex-wrap items-baseline justify-between gap-3 rounded-campo px-3 py-2.5 ${
            balances && debit > 0
              ? "bg-exito-suave"
              : debit === 0 && credit === 0
                ? "bg-superficie-2"
                : "bg-aviso-suave"
          }`}
        >
          <span className="text-sm">
            <span className="text-tenue">Debe </span>
            <b className="cifra font-bold text-texto">{formatMoney(debit)}</b>
            <span className="text-tenue"> · Haber </span>
            <b className="cifra font-bold text-texto">{formatMoney(credit)}</b>
          </span>

          <span
            aria-live="polite"
            className={`text-sm font-semibold ${
              balances && debit > 0
                ? "text-exito-texto"
                : debit === 0 && credit === 0
                  ? "text-tenue"
                  : "text-aviso-texto"
            }`}
          >
            {debit === 0 && credit === 0
              ? "Escribí los importes"
              : balances
                ? "Cuadra"
                : difference > 0
                  ? `Faltan ${formatMoney(difference)} en el haber`
                  : `Faltan ${formatMoney(-difference)} en el debe`}
          </span>
        </div>

        {filled.length < 2 && debit > 0 ? (
          <p className="text-sm text-aviso-texto">
            Hace falta al menos una línea en el debe y una en el haber, cada una
            con su cuenta.
          </p>
        ) : null}
      </form>
    </Modal>
  );
};

export default EntryForm;
