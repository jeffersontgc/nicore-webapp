import type { CashMovement } from "@nicore/data";
import { BookOpen } from "lucide-react";

import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import {
  drawerEffect,
  formatDateTime,
  MOVEMENT,
  userName,
} from "@/lib/cash-labels";
import TruncatedText from "@/components/ui/truncated-text";

/** Un asiento con el saldo de la gaveta después de él. */
interface BookEntry extends CashMovement {
  running: number;
}

/**
 * El libro de la gaveta.
 *
 * Lleva **saldo corrido** y esa columna es la razón de que el libro exista: sin
 * ella hay una lista de importes sueltos y la pregunta que trae a alguien aquí
 * —"¿de dónde salieron los C$ 3.240 que dice el arqueo?"— sigue sin respuesta.
 * Con ella, cada renglón explica el siguiente y el último tiene que coincidir
 * con el esperado.
 *
 * El saldo se calcula con el mismo criterio de signo del servidor
 * (`lib/cash-labels.ts`). El cierre aparece en la lista pero no mueve el saldo:
 * es el asiento de la diferencia, no dinero que entró o salió.
 */
const MovementBook = ({ movements }: { movements: CashMovement[] }) => {
  if (movements.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="El turno todavía no tiene movimientos"
        description="Cada venta en efectivo, abono, retiro o ingreso de cambio va apareciendo acá."
      />
    );
  }

  // Con `reduce` y no con una variable que se va sumando dentro de un `map`:
  // reasignar en mitad del render es justo lo que rompe cuando React repite un
  // render, y el resultado sería un saldo distinto según cuántas veces se pinte.
  const entries: BookEntry[] = movements.reduce<BookEntry[]>(
    (rows, movement) => {
      const previous = rows.length > 0 ? rows[rows.length - 1].running : 0;
      const running =
        previous + drawerEffect(movement.movementType, Number(movement.amount));
      return [...rows, { ...movement, running: Number(running.toFixed(2)) }];
    },
    [],
  );

  const columns: Column<BookEntry>[] = [
    {
      key: "hora",
      header: "Hora",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: "tipo",
      header: "Movimiento",
      render: (row) => (
        <StatusChip
          tone={MOVEMENT[row.movementType].tone}
          label={MOVEMENT[row.movementType].label}
        />
      ),
    },
    {
      key: "detalle",
      header: "Detalle",
      hideBelow: "md",
      render: (row) => (
        <div className="min-w-0">
          <TruncatedText className="text-texto">{row.description ?? "—"}</TruncatedText>
          {row.reference ? (
            <p className="cifra truncate text-xs text-tenue">{row.reference}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "quien",
      header: "Quién",
      hideBelow: "lg",
      isNoWrap: true,
      render: (row) => (
        <span className="text-tenue">{userName(row.createdByUser)}</span>
      ),
    },
    {
      key: "monto",
      header: "Entra o sale",
      align: "right",
      render: (row) => {
        const effect = drawerEffect(row.movementType, Number(row.amount));
        if (effect === 0) {
          // El cierre se pinta con su importe en tenue: está en el libro para
          // poder leer la diferencia, pero no movió la gaveta.
          return (
            <span className="cifra text-tenue">
              <Money amount={Number(row.amount)} />
            </span>
          );
        }
        return (
          <b
            className={`cifra font-semibold whitespace-nowrap ${
              effect < 0 ? "text-error-texto" : "text-exito-texto"
            }`}
          >
            {effect < 0 ? "− " : "+ "}
            <Money amount={Math.abs(effect)} />
          </b>
        );
      },
    },
    {
      key: "saldo",
      header: "En gaveta",
      align: "right",
      render: (row) => (
        <span className="cifra font-semibold text-texto">
          <Money amount={row.running} />
        </span>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      rows={entries}
      rowKey={(row) => row.uuid}
      caption="Movimientos de la gaveta durante el turno, con el saldo después de cada uno"
      minWidth="46rem"
    />
  );
};

export default MovementBook;
