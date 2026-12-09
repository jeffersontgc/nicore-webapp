"use client";

import React from "react";
import type { CashRegisterOption, CashSessionSummary } from "@nicore/data";
import { Lock, TriangleAlert } from "lucide-react";

import ShiftSummary, { SummaryRow } from "@/components/cash/shift-summary";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import { formatCordobas, formatTime } from "@/lib/pos-visual";

const parseAmount = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

const Warning = ({ children }: { children: React.ReactNode }) => (
  <p
    role="alert"
    className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error-suave px-3.5 py-3 text-sm font-medium text-error-texto"
  >
    <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0" />
    {children}
  </p>
);

/* ─── La pared ─────────────────────────────────────────────────────────── */

/**
 * Caja cerrada.
 *
 * Es una pared y no un aviso porque la regla es dura: sin caja abierta no se
 * vende, porque esas ventas quedarían fuera del arqueo y del corte del día.
 * Dejar la pantalla usable con un cartelito encima invita a intentarlo.
 */
export const ClosedRegisterWall = ({ onOpen }: { onOpen: () => void }) => (
  <div className="fixed inset-0 top-0 z-40 grid place-items-center bg-fondo p-6">
    <div className="w-full max-w-[430px] rounded-tarjeta border border-borde bg-superficie p-7 text-center shadow-md">
      <div className="mx-auto mb-3.5 grid h-15 w-15 place-items-center rounded-full bg-error-suave text-error-texto">
        <Lock size={26} aria-hidden="true" />
      </div>
      <h2 className="mb-1.5 text-xl font-bold tracking-tight text-texto">
        La caja está cerrada
      </h2>
      <p className="mb-5 text-[14.5px] leading-relaxed text-tenue">
        No se vende sin caja abierta: esas ventas quedarían fuera del arqueo y
        del corte del día. Abrila contando el fondo con el que arranca el turno.
      </p>
      <Button size="touch" fullWidth onClick={onOpen}>
        Abrir la caja
      </Button>
    </div>
  </div>
);

/* ─── Apertura ─────────────────────────────────────────────────────────── */

interface OpenRegisterProps {
  registers: CashRegisterOption[];
  onClose: () => void;
  onOpen: (cashRegisterUuid: string, openingAmount: number) => void;
  isBusy: boolean;
  error: string | null;
}

export const OpenRegisterDialog = ({
  registers,
  onClose,
  onOpen,
  isBusy,
  error,
}: OpenRegisterProps) => {
  const [registerUuid, setRegisterUuid] = React.useState<string>(
    registers[0]?.uuid ?? "",
  );
  const [openingText, setOpeningText] = React.useState<string>("");

  return (
    <Modal
      title="Abrir la caja"
      subtitle="Contá el fondo con el que arranca el turno: es contra ese número que se va a medir el cierre."
      onClose={onClose}
      footer={
        <>
          <Button
            size="touch"
            variant="secondary"
            onClick={onClose}
            disabled={isBusy}
          >
            Volver
          </Button>
          <Button
            size="touch"
            onClick={() => onOpen(registerUuid, parseAmount(openingText))}
            disabled={!registerUuid}
            loading={isBusy}
            loadingText="Abriendo…"
          >
            Abrir y empezar a vender
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {registers.length === 0 ? (
          <Warning>
            Esta sucursal no tiene ninguna caja registradora activa. Se crean en
            Configuración → Cajas.
          </Warning>
        ) : registers.length > 1 ? (
          <div>
            <label
              htmlFor="register"
              className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
            >
              Caja
            </label>
            <select
              id="register"
              value={registerUuid}
              onChange={(e) => setRegisterUuid(e.target.value)}
              className="h-12 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[15px] text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
            >
              {registers.map((r) => (
                <option key={r.uuid} value={r.uuid}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="opening"
            className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
          >
            Fondo inicial
          </label>
          <input
            id="opening"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={openingText}
            onChange={(e) => setOpeningText(e.target.value)}
            placeholder="0.00"
            className="cifra h-16 w-full rounded-campo border border-borde bg-superficie px-4 text-right text-3xl font-bold text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {[200, 500, 1000].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setOpeningText(n.toFixed(2))}
                className="cifra h-12 rounded-campo border border-borde bg-superficie px-4 text-[15px] font-semibold text-texto shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                {formatCordobas(n)}
              </button>
            ))}
          </div>
        </div>

        {error ? <Warning>{error}</Warning> : null}
      </div>
    </Modal>
  );
};

/* ─── Arqueo ───────────────────────────────────────────────────────────── */

interface SummaryProps {
  summary: CashSessionSummary | null;
  onClose: () => void;
  onMovement: () => void;
  onCloseShift: () => void;
}

/**
 * El arqueo del turno, en diálogo.
 *
 * El cuerpo sale de `ShiftSummary`, que es el mismo que pinta la pantalla de
 * caja: la cuenta del arqueo no puede tener dos versiones según dónde se mire.
 * Lo que añade este envoltorio es el pie con las dos acciones del turno.
 */
export const CashCountDialog = ({
  summary,
  onClose,
  onMovement,
  onCloseShift,
}: SummaryProps) => (
  <Modal
    title={summary ? `Turno de ${summary.openedByName}` : "Turno"}
    subtitle={
      summary
        ? `${summary.cashRegisterName} · abierto a las ${formatTime(summary.openedAt)} · ${summary.saleCount} ${summary.saleCount === 1 ? "venta" : "ventas"}`
        : undefined
    }
    onClose={onClose}
    footer={
      <>
        <Button
          size="touch"
          variant="secondary"
          onClick={onMovement}
          disabled={!summary}
        >
          Retiro o ingreso
        </Button>
        <Button size="touch" onClick={onCloseShift} disabled={!summary}>
          Cerrar turno
        </Button>
      </>
    }
  >
    {!summary ? (
      <div className="space-y-2" role="status" aria-live="polite">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-11 animate-pulse rounded-campo bg-superficie-2"
          />
        ))}
        <span className="sr-only">Cargando el arqueo…</span>
      </div>
    ) : (
      <ShiftSummary summary={summary} />
    )}
  </Modal>
);

/* ─── Movimiento ───────────────────────────────────────────────────────── */

interface MovementProps {
  onClose: () => void;
  onSave: (
    movementType: "WITHDRAWAL" | "DEPOSIT",
    amount: number,
    reason: string,
  ) => void;
  isBusy: boolean;
  error: string | null;
}

export const CashMovementDialog = ({
  onClose,
  onSave,
  isBusy,
  error,
}: MovementProps) => {
  const [type, setType] = React.useState<"WITHDRAWAL" | "DEPOSIT">(
    "WITHDRAWAL",
  );
  const [amountText, setAmountText] = React.useState<string>("");
  const [reason, setReason] = React.useState<string>("");

  return (
    <Modal
      title="Movimiento de caja"
      subtitle="Dinero que entra o sale sin ser una venta. Queda registrado con quién lo hizo."
      onClose={onClose}
      footer={
        <>
          <Button
            size="touch"
            variant="secondary"
            onClick={onClose}
            disabled={isBusy}
          >
            Volver
          </Button>
          <Button
            size="touch"
            onClick={() => onSave(type, parseAmount(amountText), reason.trim())}
            disabled={
              parseAmount(amountText) <= 0 || reason.trim().length === 0
            }
            loading={isBusy}
          >
            Registrar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["WITHDRAWAL", "Retiro"],
              ["DEPOSIT", "Ingreso de cambio"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={type === value}
              onClick={() => setType(value)}
              className={`h-12 rounded-campo border text-sm font-semibold shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                type === value
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie text-texto hover:border-borde-3 hover:bg-superficie-2"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="amount"
            className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
          >
            Monto
          </label>
          <input
            id="amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="0.00"
            className="cifra h-14 w-full rounded-campo border border-borde bg-superficie px-4 text-right text-2xl font-bold text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
          />
        </div>

        <div>
          <label
            htmlFor="reason"
            className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
          >
            Motivo
          </label>
          <input
            id="reason"
            type="text"
            autoComplete="off"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Por ejemplo: pago al repartidor"
            className="h-12 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[15px] text-texto placeholder:text-tenue shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
          />
          <p className="mt-1.5 text-xs text-tenue">
            Obligatorio: un movimiento sin motivo no se puede explicar tres
            semanas después, que es cuando alguien lo pregunta.
          </p>
        </div>

        {error ? <Warning>{error}</Warning> : null}
      </div>
    </Modal>
  );
};

/* ─── Cierre ───────────────────────────────────────────────────────────── */

interface CloseShiftProps {
  /** El esperado ya calculado por el servidor. No se enseña hasta contar. */
  expected: number;
  onClose: () => void;
  onConfirm: (countedAmount: number, notes: string) => void;
  isBusy: boolean;
  error: string | null;
}

/**
 * El cierre.
 *
 * **El esperado y la diferencia aparecen después de teclear el conteo.** Si el
 * cajero ve el esperado primero, escribe ese número y el arqueo deja de medir
 * nada. Es la regla del documento de caja y es la razón de que este diálogo
 * tenga dos estados en vez de enseñarlo todo de una.
 */
export const CloseShiftDialog = ({
  expected,
  onClose,
  onConfirm,
  isBusy,
  error,
}: CloseShiftProps) => {
  const [countedText, setCountedText] = React.useState<string>("");
  const [note, setNote] = React.useState<string>("");

  const hasCount = countedText.trim().length > 0;
  const counted = parseAmount(countedText);
  const difference = Number((counted - expected).toFixed(2));
  const balances = difference === 0;
  const canClose = hasCount && (balances || note.trim().length >= 5);

  return (
    <Modal
      title="Cerrar el turno"
      subtitle="Contá el efectivo de la gaveta y escribí cuánto hay. Solo efectivo: la tarjeta y la transferencia se concilian con el banco."
      onClose={onClose}
      footer={
        <>
          <Button
            size="touch"
            variant="secondary"
            onClick={onClose}
            disabled={isBusy}
          >
            Volver
          </Button>
          <Button
            size="touch"
            onClick={() => onConfirm(counted, note.trim())}
            disabled={!canClose}
            loading={isBusy}
            loadingText="Cerrando…"
          >
            Cerrar turno
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor="counted"
            className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
          >
            ¿Cuánto contaste?
          </label>
          <input
            id="counted"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={countedText}
            onChange={(e) => setCountedText(e.target.value)}
            placeholder="0.00"
            className="cifra h-16 w-full rounded-campo border border-borde bg-superficie px-4 text-right text-3xl font-bold text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
          />
        </div>

        {hasCount ? (
          <>
            <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
              <SummaryRow label="Esperado" value={expected} />
              <SummaryRow label="Contado" value={counted} />
              <div
                className={`flex items-baseline justify-between gap-3 px-3.5 py-3 ${
                  balances
                    ? "bg-exito-suave"
                    : difference < 0
                      ? "bg-error-suave"
                      : "bg-aviso-suave"
                }`}
              >
                <span
                  className={`text-sm font-semibold ${
                    balances
                      ? "text-exito-texto"
                      : difference < 0
                        ? "text-error-texto"
                        : "text-aviso-texto"
                  }`}
                >
                  {balances
                    ? "Cuadró"
                    : difference < 0
                      ? "Faltante"
                      : "Sobrante"}
                </span>
                <b
                  className={`cifra text-2xl font-bold tracking-tight ${
                    balances
                      ? "text-exito-texto"
                      : difference < 0
                        ? "text-error-texto"
                        : "text-aviso-texto"
                  }`}
                >
                  {difference > 0 ? "+ " : difference < 0 ? "− " : ""}
                  <Money amount={Math.abs(difference)} />
                </b>
              </div>
            </div>

            {!balances ? (
              <div>
                <label
                  htmlFor="closing-note"
                  className="mb-2 block text-[11px] font-bold tracking-[0.07em] text-tenue uppercase"
                >
                  Qué pasó
                </label>
                <textarea
                  id="closing-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={240}
                  placeholder="Explicá la diferencia: un vuelto mal dado, un pago sin registrar…"
                  className="min-h-[88px] w-full resize-y rounded-campo border border-borde bg-superficie px-3.5 py-3 text-[15px] text-texto placeholder:text-tenue shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
                />
                <p className="mt-2 rounded-campo bg-aviso-suave px-3.5 py-2.5 text-[13px] font-medium text-aviso-texto">
                  La caja no cuadró. Se puede cerrar igual, pero la diferencia
                  va con su explicación: bloquear el cierre deja al cajero
                  atrapado a las diez de la noche, y no anotar nada vuelve
                  invisibles los faltantes.
                </p>
              </div>
            ) : null}
          </>
        ) : null}

        {error ? <Warning>{error}</Warning> : null}
      </div>
    </Modal>
  );
};
