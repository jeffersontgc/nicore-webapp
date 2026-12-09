"use client";

import React from "react";
import {
  postAccountingEntries,
  type PendingSource,
  type PostingOutcome,
} from "@nicore/data";
import { AlertTriangle, Check } from "lucide-react";

import RefreshAccountsButton from "@/components/accounting/refresh-accounts-button";
import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import {
  formatMoney,
  formatShortDate,
  SOURCE_TYPE,
} from "@/lib/accounting-labels";

interface Props {
  storeUuid: string;
  from: string;
  to: string;
  pending: PendingSource[];
  onClose: () => void;
  onDone: () => void;
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo contabilizar.";

/**
 * Contabilizar lo que falta.
 *
 * **Enseña qué va a hacer antes de hacerlo.** Un botón que dice "contabilizar"
 * y escribe cuatrocientos asientos sin avisar es un botón que nadie pulsa dos
 * veces con confianza. La lista de arriba es exactamente lo que el barrido va a
 * recorrer, con su importe y desde qué fecha.
 *
 * **Y enseña qué hizo, origen por origen.** El barrido corre cada origen en su
 * propia transacción a propósito: si los ajustes de inventario fallan porque a
 * un artículo le falta el costo, las cuatrocientas ventas ya contabilizadas no
 * se caen con ellos. Por eso el resultado no es un "listo" sino una tabla —hay
 * que poder ver cuál falló y por qué—.
 */
const PostingDialog = ({
  storeUuid,
  from,
  to,
  pending,
  onClose,
  onDone,
}: Props) => {
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [outcome, setOutcome] = React.useState<PostingOutcome[] | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);

  const total = pending.reduce((sum, item) => sum + item.count, 0);
  const amount = pending.reduce((sum, item) => sum + item.amount, 0);

  const run = (): void => {
    setIsBusy(true);
    setFailure(null);
    void postAccountingEntries({ storeUuid, from, to })
      .then((result) => setOutcome(result))
      .catch((error: unknown) => setFailure(errorText(error)))
      .finally(() => setIsBusy(false));
  };

  const posted = (outcome ?? []).reduce((sum, item) => sum + item.posted, 0);
  const broken = (outcome ?? []).filter((item) =>
    item.label.includes("no se pudo"),
  );
  const hasMissingLinks = broken.some((item) =>
    item.label.toLowerCase().includes("enlaces"),
  );

  return (
    <Modal
      title={outcome ? "Lo que se contabilizó" : "Contabilizar lo que falta"}
      subtitle={
        outcome
          ? undefined
          : `Del ${formatShortDate(from)} al ${formatShortDate(to)}`
      }
      size="lg"
      onClose={() => {
        if (outcome) onDone();
        onClose();
      }}
      footer={
        outcome ? (
          <Button
            onClick={() => {
              onDone();
              onClose();
            }}
          >
            Listo
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose} disabled={isBusy}>
              Cancelar
            </Button>
            <Button
              onClick={run}
              disabled={isBusy || total === 0}
              loading={isBusy}
              loadingText="Escribiendo los asientos…"
            >
              Contabilizar {total}
            </Button>
          </>
        )
      }
    >
      {failure ? <ErrorNote message={failure} /> : null}

      {outcome ? (
        <div className="space-y-3">
          <p
            className={`rounded-campo px-3 py-2.5 text-sm font-medium ${
              broken.length > 0
                ? "bg-aviso-suave text-aviso-texto"
                : "bg-exito-suave text-exito-texto"
            }`}
          >
            {posted === 0
              ? "No había nada que contabilizar: todo estaba ya en el libro."
              : `Se escribieron ${posted} ${posted === 1 ? "asiento" : "asientos"}.`}
            {broken.length > 0
              ? ` ${broken.length} ${broken.length === 1 ? "origen" : "orígenes"} no se pudieron; el resto sí quedó contabilizado.`
              : ""}
          </p>

          {hasMissingLinks ? (
            <div className="space-y-2 rounded-campo border border-aviso/30 bg-aviso-suave px-3 py-2.5 text-[13px] text-aviso-texto">
              <p>
                Faltan cuentas o enlaces nuevos. Traelos y volvé a contabilizar.
              </p>
              <RefreshAccountsButton storeUuid={storeUuid} />
            </div>
          ) : null}

          <ul className="divide-y divide-borde rounded-campo border border-borde">
            {outcome.map((item) => {
              const isBroken = item.label.includes("no se pudo");
              return (
                <li
                  key={item.sourceType}
                  className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {isBroken ? (
                        <AlertTriangle
                          size={14}
                          aria-hidden="true"
                          className="shrink-0 text-error-texto"
                        />
                      ) : item.posted > 0 ? (
                        <Check
                          size={14}
                          aria-hidden="true"
                          className="shrink-0 text-exito-texto"
                        />
                      ) : null}
                      <b className="text-sm font-semibold text-texto">
                        {SOURCE_TYPE[item.sourceType] ?? item.sourceType}
                      </b>
                    </span>
                    {isBroken ? (
                      <span className="mt-0.5 block text-xs text-error-texto">
                        {item.label.split("no se pudo: ")[1]}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right">
                    <b className="cifra block text-sm font-semibold text-texto">
                      {item.posted} {item.posted === 1 ? "asiento" : "asientos"}
                    </b>
                    {item.amount > 0 ? (
                      <span className="cifra block text-xs text-tenue">
                        C$ {formatMoney(item.amount)}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-tenue">
            Se van a escribir los asientos de{" "}
            <b className="cifra font-semibold text-texto">{total}</b>{" "}
            {total === 1 ? "operación" : "operaciones"} por un total de{" "}
            <b className="cifra font-semibold text-texto">
              C$ {formatMoney(amount)}
            </b>
            . Lo que ya está contabilizado no se toca, así que volver a lanzarlo
            es seguro.
          </p>

          <ul className="divide-y divide-borde rounded-campo border border-borde">
            {pending.map((item) => (
              <li
                key={item.sourceType}
                className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2.5"
              >
                <span className="min-w-0">
                  <b className="block text-sm font-semibold text-texto">
                    {SOURCE_TYPE[item.sourceType] ?? item.label}
                  </b>
                  {item.oldestDate ? (
                    <span className="block text-xs text-tenue">
                      desde el {formatShortDate(item.oldestDate)}
                      {item.newestDate && item.newestDate !== item.oldestDate
                        ? ` al ${formatShortDate(item.newestDate)}`
                        : ""}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-right">
                  <b className="cifra block text-sm font-semibold text-texto">
                    {item.count}
                  </b>
                  <span className="cifra block text-xs text-tenue">
                    C$ {formatMoney(item.amount)}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          {pending.length === 0 ? (
            <p className="rounded-campo bg-exito-suave px-3 py-2.5 text-sm font-medium text-exito-texto">
              No hay nada pendiente en este rango: el libro está al día.
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
};

export default PostingDialog;
