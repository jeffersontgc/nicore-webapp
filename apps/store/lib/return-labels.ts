import type { ChipTone } from "@/components/ui/status-chip";

/*
 * Las fechas salen de `lib/fechas.ts`, que distingue un **día** de un
 * **instante**.
 *
 * Estaban definidas acá con `new Date(iso)` formateado en la zona del
 * navegador, y eso corre un día hacia atrás cualquier fecha de calendario: la
 * API las manda como medianoche UTC y en Nicaragua (UTC−6) el 9 se leía como
 * el 8. Se reexportan para no tocar los sitios que ya las importan de este
 * archivo.
 */
import { formatDate, formatDateTime } from "@/lib/fechas";

export { formatDate, formatDateTime };

/**
 * A dónde fue la plata de una devolución.
 *
 * Es la única cosa que hay que poder leer de un vistazo en la lista, porque son
 * dos hechos distintos con la misma cifra: **una devolución que bajó deuda no
 * tocó la caja**, y quien cuadra la gaveta al final del turno necesita
 * distinguirlas. Presentarlas juntas como "devuelto" obliga a abrir cada una.
 */
export const refundShape = (row: {
  refundedInCash: number;
  refundedByOther: number;
  againstDebt: number;
}): { label: string; tone: ChipTone } => {
  const cash = row.refundedInCash > 0;
  const other = row.refundedByOther > 0;
  const debt = row.againstDebt > 0.005;

  if (cash && debt) return { label: "deuda y caja", tone: "aviso" };
  if (cash) return { label: "salió de la caja", tone: "aviso" };
  if (other && debt) return { label: "deuda y banco", tone: "info" };
  if (other) return { label: "por banco", tone: "info" };
  if (debt) return { label: "bajó la deuda", tone: "exito" };
  return { label: "sin devolver", tone: "neutro" };
};

/**
 * Qué va a pasar con el importe que se está devolviendo.
 *
 * Se calcula en la pantalla **antes** de confirmar, con la misma regla que aplica
 * el servidor: primero baja la deuda de esa venta, y lo que sobre sale en plata.
 * Anunciarlo antes es la diferencia entre una pantalla que informa y una que
 * sorprende — y evita que alguien prometa efectivo a un cliente que sigue
 * debiendo.
 */
export const splitRefund = (
  amount: number,
  owed: number,
): { againstDebt: number; inMoney: number } => {
  const againstDebt = Math.min(round(amount), round(owed));
  return { againstDebt, inMoney: round(amount - againstDebt) };
};

const round = (value: number): number => Math.round(value * 100) / 100;

/** Los estados de una devolución. Hoy solo se emiten completadas. */
export const RETURN_STATUS: Record<string, { label: string; tone: ChipTone }> =
  {
    COMPLETED: { label: "Hecha", tone: "exito" },
    DRAFT: { label: "Borrador", tone: "aviso" },
    CANCELLED: { label: "Cancelada", tone: "neutro" },
  };

export const formatMoney = (value: number): string =>
  value.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/**
 * Una cantidad sin decimales de relleno.
 *
 * Se venden 3 martillos y 1,5 libras de clavos: mostrar "3,000" en la primera
 * hace dudar de la cifra, y en la segunda hacen falta los decimales. Se enseñan
 * solo si dicen algo.
 */
export const formatQuantity = (value: number): string =>
  Number.isInteger(value)
    ? String(value)
    : value.toLocaleString("es-NI", { maximumFractionDigits: 3 });

/** Hoy en `YYYY-MM-DD`, en hora local. */
export const today = (): string => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

export const monthStart = (): string => `${today().slice(0, 7)}-01`;
