import type {
  AccountType,
  BankMovementType,
  EntryStatus,
  FinancialAccountType,
  NormalBalance,
  PeriodStatus,
  ReconciliationStatus,
} from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

/**
 * En qué estado está un asiento.
 *
 * `REVERSED` no aparece nunca como estado de un asiento del libro: revertir no
 * cambia el estado del original —se queda contabilizado, porque ocurrió— sino
 * que añade el asiento contrario. Se nombra igual porque el enum lo tiene, y
 * una fila sin etiqueta es peor que una etiqueta que no se usa.
 */
export const ENTRY_STATUS: Record<
  EntryStatus,
  { label: string; tone: ChipTone; hint: string }
> = {
  DRAFT: {
    label: "Borrador",
    tone: "aviso",
    hint: "Todavía no está en el balance. Revisalo y contabilizalo.",
  },
  POSTED: {
    label: "Contabilizado",
    tone: "exito",
    hint: "Ya está en el balance.",
  },
  VOIDED: {
    label: "Anulado",
    tone: "neutro",
    hint: "Se descartó antes de entrar al balance.",
  },
  REVERSED: {
    label: "Revertido",
    tone: "info",
    hint: "Tiene un asiento contrario que lo deja en cero.",
  },
};

/** Los cinco grupos del plan de cuentas. */
export const ACCOUNT_TYPE: Record<
  AccountType,
  { label: string; short: string; tone: ChipTone }
> = {
  ASSET: { label: "Activo", short: "Activo", tone: "info" },
  LIABILITY: { label: "Pasivo", short: "Pasivo", tone: "aviso" },
  EQUITY: { label: "Patrimonio", short: "Capital", tone: "neutro" },
  REVENUE: { label: "Ingreso", short: "Ingreso", tone: "exito" },
  EXPENSE: { label: "Gasto", short: "Gasto", tone: "error" },
};

/** De qué lado suma una cuenta. */
export const NORMAL_BALANCE: Record<NormalBalance, string> = {
  DEBIT: "Deudora",
  CREDIT: "Acreedora",
};

/** Los diarios que siembra la activación. */
export const JOURNALS: Array<{ code: string; label: string }> = [
  { code: "VEN", label: "Ventas" },
  { code: "COM", label: "Compras" },
  { code: "GAS", label: "Gastos" },
  { code: "CAJ", label: "Caja y bancos" },
  { code: "INV", label: "Inventario" },
  { code: "NOM", label: "Nómina" },
  { code: "MAN", label: "Manuales" },
  { code: "CIE", label: "Cierre" },
];

/** De qué documento salió un asiento. */
export const SOURCE_TYPE: Record<string, string> = {
  SALE: "Venta",
  SALE_RETURN: "Devolución",
  PURCHASE_RETURN: "Devolución a proveedor",
  SALE_CANCEL: "Anulación de venta",
  PURCHASE: "Compra",
  PURCHASE_PAYMENT: "Pago a proveedor",
  EXPENSE: "Gasto",
  EXPENSE_PAYMENT: "Pago de gasto",
  IR_WITHHOLDING: "Retenciones IR",
  IR_WITHHOLDING_VOID: "Retenciones IR anuladas",
  CREDIT_PAYMENT: "Abono de cliente",
  CASH_MOVEMENT: "Movimiento de gaveta",
  CASH_SESSION: "Arqueo",
  INVENTORY_ADJUSTMENT: "Ajuste de inventario",
  PERIOD_CLOSE: "Cierre de período",
};

/** Cómo va un período. */
export const PERIOD_STATUS: Record<
  PeriodStatus,
  { label: string; tone: ChipTone; hint: string }
> = {
  OPEN: {
    label: "Abierto",
    tone: "exito",
    hint: "Acepta asientos.",
  },
  CLOSED: {
    label: "Cerrado",
    tone: "info",
    hint: "El resultado ya pasó al patrimonio. Se puede reabrir.",
  },
  LOCKED: {
    label: "Bloqueado",
    tone: "neutro",
    hint: "Ya se declaró. No se vuelve a tocar.",
  },
};

export const FINANCIAL_ACCOUNT_TYPE: Record<FinancialAccountType, string> = {
  BANK: "Cuenta bancaria",
  CASH: "Caja fuerte",
  OTHER: "Otra",
};

/**
 * Los movimientos del estado de cuenta.
 *
 * `increases` dice de qué lado va cada uno, y **es la misma tabla que usa el
 * servidor**. Si la pantalla decidiera el signo por su cuenta, un día una
 * comisión sumaría en la pantalla y restaría en el saldo.
 */
export const BANK_MOVEMENT: Record<
  BankMovementType,
  { label: string; increases: boolean | null }
> = {
  DEPOSIT: { label: "Depósito", increases: true },
  INTEREST: { label: "Intereses", increases: true },
  TRANSFER_IN: { label: "Transferencia recibida", increases: true },
  WITHDRAWAL: { label: "Retiro", increases: false },
  FEE: { label: "Comisión del banco", increases: false },
  TRANSFER_OUT: { label: "Transferencia enviada", increases: false },
  ADJUSTMENT: { label: "Ajuste", increases: null },
  OTHER: { label: "Otro", increases: null },
};

export const RECONCILIATION_STATUS: Record<
  ReconciliationStatus,
  { label: string; tone: ChipTone }
> = {
  DRAFT: { label: "Sin empezar", tone: "neutro" },
  IN_PROGRESS: { label: "En curso", tone: "aviso" },
  COMPLETED: { label: "Cuadrada", tone: "exito" },
  CANCELLED: { label: "Cancelada", tone: "neutro" },
};

/**
 * Qué significa que el libro no cuadre.
 *
 * Es la única cifra de toda la pantalla donde el rojo no es una advertencia
 * sino un fallo: un balance descuadrado no es un dato que mirar, es algo roto.
 */
export const balanceState = (
  difference: number,
): { label: string; tone: ChipTone } =>
  Math.abs(difference) < 0.005
    ? { label: "Cuadra", tone: "exito" }
    : {
        label: `Descuadrado en ${formatMoney(Math.abs(difference))}`,
        tone: "error",
      };

/**
 * El aviso de lo que falta contabilizar.
 *
 * Mientras haya pendientes, **ningún estado financiero está completo**, y ese
 * es el punto: presentar una utilidad con doscientas ventas fuera del libro y
 * no decirlo es peor que no presentar nada.
 */
export const pendingState = (
  count: number,
): { label: string; tone: ChipTone } =>
  count === 0
    ? { label: "El libro está al día", tone: "exito" }
    : {
        label: `${count} ${count === 1 ? "operación" : "operaciones"} sin contabilizar`,
        tone: "aviso",
      };

/** El nombre de la acción que se puede hacer con un asiento. */
export const ENTRY_ACTION: Record<string, string> = {
  EDIT: "Corregir",
  POST: "Contabilizar",
  VOID: "Anular",
  REVERSE: "Revertir",
};

/** Córdobas con dos decimales y separador de millar. */
export const formatMoney = (value: number): string =>
  value.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/**
 * Un importe de una columna del debe o del haber.
 *
 * Un cero se enseña como una raya y no como "0.00": en una tabla de cuarenta
 * filas donde cada asiento llena una columna y deja la otra vacía, cuarenta
 * ceros son ruido que tapa las cifras.
 */
export const formatColumn = (value: number): string =>
  value === 0 ? "—" : formatMoney(value);

/** El porcentaje, con su signo cuando es una variación. */
export const formatPercent = (
  value: number | null,
  withSign = false,
): string => {
  if (value === null) return "—";
  const sign = withSign && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)} %`;
};

/**
 * Una fecha de calendario se formatea **en UTC**, no en la zona del navegador.
 *
 * La API manda `entry_date` y los extremos del rango como medianoche UTC —son
 * fechas, no instantes—. Formatearlas en la zona local las corre hacia atrás
 * en cualquier huso al oeste de Greenwich: en Nicaragua (UTC−6) el asiento del
 * 1 de agosto salía «31 jul», y el rango «1 ago – 22 ago» se presentaba como
 * «del 31 jul al 21 ago» en la misma pantalla. Un libro contable con las
 * fechas corridas un día es un libro que no sirve.
 *
 * Los **instantes** —cuándo se creó un registro— sí van en la zona de la
 * tienda: eso es `formatDateTime`, que va aparte y abajo.
 */
const fechaEnUtc = (opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-NI", { ...opciones, timeZone: "UTC" });

export const formatDate = (iso: string): string =>
  fechaEnUtc({ day: "numeric", month: "short", year: "numeric" }).format(
    new Date(iso),
  );

export const formatShortDate = (iso: string): string =>
  fechaEnUtc({ day: "numeric", month: "short" }).format(new Date(iso));

/**
 * Un instante: cuándo pasó algo, con su hora.
 *
 * Este **sí** va en la zona del navegador, que es la de quien mira: «creado a
 * las 3:22» tiene que decir las tres y veintidós de aquí.
 */
export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.-]/g, "")) || 0;

/** Hoy en `YYYY-MM-DD`, en hora local. */
export const today = (): string => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

/** El primer día del mes en curso. */
export const monthStart = (): string => `${today().slice(0, 7)}-01`;

/**
 * La sangría de una cuenta en el plan.
 *
 * En píxeles y no con caracteres: un plan con cuatro niveles y guiones delante
 * se lee como una lista de guiones. La jerarquía se ve mejor con espacio.
 */
export const indentFor = (depth: number): string =>
  `${Math.min(depth, 4) * 14}px`;
