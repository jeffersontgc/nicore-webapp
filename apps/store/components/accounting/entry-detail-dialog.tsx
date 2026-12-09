"use client";

import type { EntryAction, JournalEntry } from "@nicore/data";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import StatusChip from "@/components/ui/status-chip";
import {
  ENTRY_ACTION,
  ENTRY_STATUS,
  formatColumn,
  formatDate,
  formatDateTime,
  formatMoney,
  SOURCE_TYPE,
} from "@/lib/accounting-labels";

interface Props {
  detail: JournalEntry | null;
  onClose: () => void;
  onAction: (action: EntryAction) => void;
  isBusy: boolean;
  error: string | null;
}

/**
 * La ficha de un asiento.
 *
 * **Las dos columnas se suman al pie y se enseña la suma.** Es la comprobación
 * que un contador hace con el dedo al leer un asiento en papel, y en pantalla no
 * hay razón para hacérsela hacer: si las dos cifras del pie no coinciden, algo
 * está roto y hay que verlo aquí, no en el balance de fin de mes.
 *
 * **Con quién va en la línea.** Un cargo de C$ 800 a cuentas por cobrar no dice
 * nada; "a cuentas por cobrar, de Doña Chepita" es una deuda que se puede ir a
 * revisar. El servidor ya resuelve el nombre del cliente, proveedor o empleado
 * de cada línea.
 */
const EntryDetailDialog = ({
  detail,
  onClose,
  onAction,
  isBusy,
  error,
}: Props) => {
  if (!detail) {
    return (
      <Modal title="Cargando el asiento…" size="lg" onClose={onClose}>
        <div className="space-y-2" role="status" aria-live="polite">
          <div className="h-5 animate-pulse rounded bg-superficie-2" />
          <div className="h-24 animate-pulse rounded bg-superficie-2" />
          <span className="sr-only">Cargando…</span>
        </div>
      </Modal>
    );
  }

  const lines = detail.lines ?? [];
  const debit = lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = lines.reduce((sum, line) => sum + line.credit, 0);
  const balances = Math.abs(debit - credit) < 0.005;

  return (
    <Modal
      title={detail.entryNumber}
      subtitle={
        <>
          {formatDate(detail.entryDate)} · {detail.journalName}
          {detail.periodName ? ` · ${detail.periodName}` : ""}
        </>
      }
      badge={
        <StatusChip
          tone={ENTRY_STATUS[detail.status].tone}
          label={ENTRY_STATUS[detail.status].label}
        />
      }
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
          {detail.allowedActions.map((action) => (
            <Button
              key={action}
              variant={action === "VOID" ? "danger" : "primary"}
              onClick={() => onAction(action)}
              disabled={isBusy}
            >
              {ENTRY_ACTION[action] ?? action}
            </Button>
          ))}
        </>
      }
    >
      {error ? <ErrorNote message={error} /> : null}

      {detail.description ? (
        <p className="text-sm text-texto">{detail.description}</p>
      ) : null}

      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-tenue">De dónde salió</dt>
          <dd className="font-medium text-texto">
            {detail.sourceType
              ? `${SOURCE_TYPE[detail.sourceType] ?? detail.sourceType}`
              : "Escrito a mano"}
          </dd>
        </div>
        <div>
          <dt className="text-tenue">Quién</dt>
          <dd className="font-medium text-texto">
            {detail.postedByName ?? detail.createdByName ?? "—"}
            {detail.postedAt ? (
              <span className="font-normal text-tenue">
                {" "}
                · {formatDateTime(detail.postedAt)}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>

      {detail.reversalNumber ? (
        <p className="mt-3 rounded-campo bg-violeta-suave px-3 py-2.5 text-xs text-violeta-texto">
          Este asiento fue revertido por el{" "}
          <b className="cifra font-semibold">{detail.reversalNumber}</b>. Los dos
          siguen en el libro y la suma de ambos es cero: revertir no borra, añade
          el contrario.
        </p>
      ) : null}

      {/* ─── Las líneas ───────────────────────────────────────────────────── */}

      <div className="scroll-shadow-x mt-4 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-[13px]">
          <caption className="sr-only">
            Líneas del asiento con su cuenta, el debe y el haber
          </caption>
          <thead>
            <tr className="border-b border-borde text-left">
              <th className="pb-2 text-[10.5px] font-bold tracking-[0.06em] whitespace-nowrap text-tenue uppercase">
                Cuenta
              </th>
              <th className="pb-2 text-right text-[10.5px] font-bold tracking-[0.06em] whitespace-nowrap text-tenue uppercase">
                Debe
              </th>
              <th className="pb-2 text-right text-[10.5px] font-bold tracking-[0.06em] whitespace-nowrap text-tenue uppercase">
                Haber
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borde-2">
            {lines.map((line) => (
              <tr key={line.lineNumber}>
                <td className="py-2 pr-3">
                  <span className="cifra block text-xs text-tenue">
                    {line.accountCode}
                  </span>
                  <span className="block font-medium text-texto">
                    {line.accountName}
                  </span>
                  {line.description &&
                  line.description !== detail.description ? (
                    <span className="block text-xs text-tenue">
                      {line.description}
                    </span>
                  ) : null}
                  {line.partyName ? (
                    <span className="block text-xs text-violeta-texto">
                      {line.partyName}
                    </span>
                  ) : null}
                </td>
                <td className="cifra py-2 text-right align-top whitespace-nowrap font-medium text-texto">
                  {formatColumn(line.debit)}
                </td>
                <td className="cifra py-2 text-right align-top whitespace-nowrap font-medium text-texto">
                  {formatColumn(line.credit)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {/* La comprobación al pie: si las dos cifras no coinciden hay que
                verlo acá y no en el balance de fin de mes. */}
            <tr
              className={`border-t-2 ${
                balances ? "border-borde" : "border-error"
              }`}
            >
              <td className="pt-2 text-xs font-semibold text-tenue uppercase">
                {balances ? "Cuadra" : "No cuadra"}
              </td>
              <td className="cifra pt-2 text-right text-[15px] font-bold text-texto">
                {formatMoney(debit)}
              </td>
              <td
                className={`cifra pt-2 text-right text-[15px] font-bold ${
                  balances ? "text-texto" : "text-error-texto"
                }`}
              >
                {formatMoney(credit)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {!balances ? (
        <p role="alert" className="mt-2 text-sm font-medium text-error-texto">
          Los cargos no igualan los abonos. Este asiento no debería existir:
          avisá para que se revise.
        </p>
      ) : null}
    </Modal>
  );
};

export default EntryDetailDialog;
