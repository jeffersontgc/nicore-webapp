import type { CashShift } from "@nicore/data";
import { CalendarClock } from "lucide-react";

import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import {
  differenceLabel,
  formatDateTime,
  SHIFT_STATUS,
  userName,
} from "@/lib/cash-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  shifts: CashShift[];
}

/**
 * Los turnos anteriores.
 *
 * **No hay fila de totales.** Sumar la columna del fondo inicial inventaría
 * dinero que nunca existió —si Juan abrió con C$ 500 y María también, son los
 * mismos billetes, los que Juan dejó en la gaveta— y sumar los conteos daría el
 * mismo disparate. Lo único que sí se suma en un día son las diferencias, y eso
 * es un reporte, no esta tabla (docs/cash-register.md § 4).
 *
 * La diferencia es la columna que trae a alguien aquí, así que va con chip: un
 * faltante tiene que verse de un vistazo, sin leer el signo de la cifra.
 */
const ShiftHistory = ({ shifts }: Props) => {
  if (shifts.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="Todavía no hay turnos"
        description="Cuando se abra y se cierre una caja, cada turno queda acá con su arqueo."
      />
    );
  }

  const columns: Column<CashShift>[] = [
    {
      key: "apertura",
      header: "Abrió",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap text-texto">
            {formatDateTime(row.openedAt)}
          </p>
          <TruncatedText className="text-xs text-tenue">
            {userName(row.openedByUser)}
          </TruncatedText>
        </div>
      ),
    },
    {
      key: "cierre",
      header: "Cerró",
      hideBelow: "md",
      render: (row) =>
        row.closedAt ? (
          <div className="min-w-0">
            <p className="cifra whitespace-nowrap text-texto">
              {formatDateTime(row.closedAt)}
            </p>
            <TruncatedText className="text-xs text-tenue">
              {userName(row.closedByUser)}
            </TruncatedText>
          </div>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "caja",
      header: "Caja",
      hideBelow: "sm",
      render: (row) => (
        <div className="min-w-0">
          <TruncatedText className="text-texto">{row.cashRegister?.name ?? "—"}</TruncatedText>
          <TruncatedText className="text-xs text-tenue">
            {row.cashRegister?.storeBranch?.name ?? ""}
          </TruncatedText>
        </div>
      ),
    },
    {
      key: "fondo",
      header: "Fondo",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <span className="cifra text-tenue">
          <Money amount={Number(row.openingAmount)} />
        </span>
      ),
    },
    {
      key: "contado",
      header: "Contado",
      align: "right",
      hideBelow: "md",
      render: (row) =>
        row.countedAmount === null ? (
          <span className="text-tenue">—</span>
        ) : (
          <span className="cifra text-texto">
            <Money amount={Number(row.countedAmount)} />
          </span>
        ),
    },
    {
      key: "diferencia",
      header: "Diferencia",
      align: "right",
      render: (row) => {
        if (row.status === "OPEN") {
          return (
            <StatusChip
              tone={SHIFT_STATUS.OPEN.tone}
              label={SHIFT_STATUS.OPEN.label}
            />
          );
        }
        const difference = Number(row.differenceAmount ?? 0);
        const { label, tone } = differenceLabel(difference);
        return (
          <span className="inline-flex items-center justify-end gap-2">
            {difference !== 0 ? (
              <b
                className={`cifra font-semibold ${
                  difference < 0 ? "text-error-texto" : "text-aviso-texto"
                }`}
              >
                {difference < 0 ? "− " : "+ "}
                <Money amount={Math.abs(difference)} />
              </b>
            ) : null}
            <StatusChip tone={tone} label={label} />
          </span>
        );
      },
    },
    {
      key: "ver",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="lg" variant="ghost" href={`/cash/${row.uuid}`}>
          Ver
        </Button>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      rows={shifts}
      rowKey={(row) => row.uuid}
      caption="Historial de turnos de caja con su arqueo y su diferencia"
      minWidth="52rem"
    />
  );
};

export default ShiftHistory;
