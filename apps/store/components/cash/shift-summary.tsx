import type { CashSessionSummary } from "@nicore/data";

import Money from "@/components/ui/money";

interface RowProps {
  label: string;
  value: number;
  /** Se guarda positivo y resta: retiros y devoluciones. */
  subtract?: boolean;
  /** El renglón del esperado, que cierra la cuenta. */
  emphasis?: boolean;
}

/** Un renglón del arqueo. */
export const SummaryRow = ({
  label,
  value,
  subtract = false,
  emphasis = false,
}: RowProps) => (
  <div
    className={`flex items-baseline justify-between gap-3 px-3.5 py-2.5 text-sm ${
      emphasis ? "bg-superficie-2" : "bg-superficie"
    }`}
  >
    <span className={emphasis ? "font-semibold text-texto" : "text-tenue"}>
      {label}
    </span>
    <b
      className={`cifra whitespace-nowrap ${
        emphasis ? "text-lg font-bold text-texto" : "font-semibold"
      } ${subtract ? "text-error-texto" : "text-texto"}`}
    >
      {subtract ? "− " : ""}
      <Money amount={value} />
    </b>
  </div>
);

/**
 * El arqueo del turno, en dos mitades.
 *
 * **La partición es el punto.** Arriba lo que está en la gaveta; abajo lo que
 * se registró en el turno y no la tocó. Sumar las dos mitades es el error
 * clásico del cierre —la tarjeta no se cuenta, la venta fiada tampoco— y por
 * eso ni siquiera hay un total que las junte: no existe ningún número correcto
 * que las sume.
 *
 * Vive fuera del diálogo del punto de venta porque la misma cuenta se pinta en
 * tres sitios —el POS, la pantalla de caja y el detalle de un turno cerrado—, y
 * tres copias divergen a la primera.
 */
// Se usa angosto (POS, columna lateral) y a todo el ancho (pantalla de caja).
// Decide por el ancho de su contenedor y no de la pantalla: a lo ancho, el
// arqueo y lo que no está en la gaveta van lado a lado en vez de estirarse.
const ShiftSummary = ({ summary }: { summary: CashSessionSummary }) => (
  <div className="@container">
    <div className="grid gap-4 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @2xl:items-start">
      <div>
        <span className="mb-2 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
          Lo que debería haber en la gaveta
        </span>
        <div className="grid gap-px overflow-hidden rounded-campo border border-borde bg-borde">
          <SummaryRow label="Fondo inicial" value={summary.openingAmount} />
          <SummaryRow label="Ventas en efectivo" value={summary.cashSales} />
          <SummaryRow label="Abonos a fiado" value={summary.creditPayments} />
          <SummaryRow label="Ingresos de cambio" value={summary.deposits} />
          <SummaryRow label="Retiros" value={summary.withdrawals} subtract />
          <SummaryRow
            label="Devoluciones en efectivo"
            value={summary.refunds}
            subtract
          />
          <SummaryRow
            label="Esperado"
            value={summary.expectedAmount}
            emphasis
          />
        </div>
      </div>

      <div className="rounded-campo bg-superficie-2 px-3.5 py-3 text-[13px] text-tenue">
        Esto se registró pero{" "}
        <b className="font-semibold text-texto">no está en la gaveta</b> y no
        entra al arqueo:
        <ul className="mt-2 grid gap-1">
          {[
            ["Tarjeta", summary.cardSales],
            ["Transferencia", summary.transferSales],
            ["Fiado", summary.creditSales],
          ].map(([label, value]) => (
            <li key={label as string} className="flex justify-between gap-3">
              <span>{label}</span>
              <b className="cifra font-semibold text-texto">
                <Money amount={value as number} />
              </b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </div>
);

export default ShiftSummary;
