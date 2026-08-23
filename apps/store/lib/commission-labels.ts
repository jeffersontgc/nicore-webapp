import type {
  CommissionRuleType,
  CommissionStatus,
  SettlementStatus,
} from "@nicore/data";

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
import { formatDate, formatDateTime, formatShortDate } from "@/lib/fechas";

export { formatDate, formatDateTime, formatShortDate };

/**
 * Las cuatro etapas de una comisión.
 *
 * Los nombres dicen **qué se puede hacer**, no en qué estado está el registro:
 * "por revisar" es una tarea, "PENDING" no. La descripción es lo que un vendedor
 * necesita oír cuando pregunta por qué no ha cobrado.
 */
export const COMMISSION_STATUS: Record<
  CommissionStatus,
  { label: string; tone: ChipTone; hint: string }
> = {
  PENDING: {
    label: "Por revisar",
    tone: "aviso",
    hint: "Ya la ganó, pero nadie la ha autorizado todavía.",
  },
  APPROVED: {
    label: "Autorizada",
    tone: "info",
    hint: "El negocio la debe. Falta armar la liquidación y pagarla.",
  },
  PAID: {
    label: "Pagada",
    tone: "exito",
    hint: "Salió en una liquidación.",
  },
  CANCELLED: {
    label: "Cancelada",
    tone: "neutro",
    hint: "Se descartó con un motivo escrito.",
  },
  REVERSED: {
    label: "Revertida",
    tone: "neutro",
    hint: "Tiene un ajuste que la deja en cero.",
  },
};

/**
 * Los seis tipos de regla, explicados como se le explican a un vendedor.
 *
 * `stacks` dice si la regla **se suma** a las demás o **compite** por la misma
 * base. Es la distinción que hace que "5 % en todo y 8 % en ferretería" pague
 * 8 % en la ferretería y no 13 %, y la pantalla tiene que decirlo porque es
 * exactamente lo que alguien se pregunta al armar el plan.
 */
export const RULE_TYPE: Record<
  CommissionRuleType,
  { label: string; short: string; hint: string; stacks: boolean }
> = {
  SALE_PERCENTAGE: {
    label: "Porcentaje de la venta",
    short: "% venta",
    hint: "Un porcentaje de todo lo que venda, sin impuesto y con el descuento ya restado.",
    stacks: false,
  },
  PRODUCT_PERCENTAGE: {
    label: "Porcentaje de un producto",
    short: "% producto",
    hint: "Reemplaza al porcentaje general en las líneas de ese producto.",
    stacks: false,
  },
  CATEGORY_PERCENTAGE: {
    label: "Porcentaje de una categoría",
    short: "% categoría",
    hint: "Reemplaza al porcentaje general en las líneas de esa categoría.",
    stacks: false,
  },
  FIXED_PER_SALE: {
    label: "Monto fijo por venta",
    short: "fijo/venta",
    hint: "Se suma a lo demás. En una venta a medias, se reparte.",
    stacks: true,
  },
  FIXED_PER_ITEM: {
    label: "Monto fijo por artículo",
    short: "fijo/artículo",
    hint: "Se suma a lo demás, multiplicado por las unidades vendidas.",
    stacks: true,
  },
  TARGET_BONUS: {
    label: "Bono por meta",
    short: "bono",
    hint: "Se paga una vez al mes si lo cobrado llega a la meta.",
    stacks: true,
  },
};

/**
 * Una regla en una línea, como la diría una persona.
 *
 * No es "SALE_PERCENTAGE 5.00": es "5 % de todo lo que venda". La forma corta
 * importa porque un plan se revisa de un vistazo —"¿por qué le salió tan alto?"—
 * y para eso hay que poder leer las cuatro reglas seguidas sin descifrar nada.
 */
export const ruleSummary = (rule: {
  ruleType: CommissionRuleType;
  percentage: number | null;
  fixedAmount: number | null;
  minimumAmount: number | null;
  targetAmount: number | null;
  productName: string | null;
  categoryName: string | null;
}): string => {
  const percent = rule.percentage === null ? "" : `${rule.percentage} %`;
  const fixed =
    rule.fixedAmount === null ? "" : `C$ ${formatMoney(rule.fixedAmount)}`;
  const floor =
    rule.minimumAmount && rule.minimumAmount > 0
      ? ` desde C$ ${formatMoney(rule.minimumAmount)} de venta`
      : "";

  switch (rule.ruleType) {
    case "SALE_PERCENTAGE":
      return `${percent} de todo lo que venda${floor}`;
    case "PRODUCT_PERCENTAGE":
      return `${percent} en ${rule.productName ?? "un producto"}${floor}`;
    case "CATEGORY_PERCENTAGE":
      return `${percent} en ${rule.categoryName ?? "una categoría"}${floor}`;
    case "FIXED_PER_SALE":
      return `${fixed} por cada venta${floor}`;
    case "FIXED_PER_ITEM":
      return `${fixed} por artículo vendido`;
    case "TARGET_BONUS":
      return `${fixed} de bono si cobra C$ ${formatMoney(rule.targetAmount ?? 0)} en el mes`;
  }
};

export const SETTLEMENT_STATUS: Record<
  SettlementStatus,
  { label: string; tone: ChipTone }
> = {
  DRAFT: { label: "Sin pagar", tone: "aviso" },
  PAID: { label: "Pagada", tone: "exito" },
  CANCELLED: { label: "Cancelada", tone: "neutro" },
};

/**
 * El aviso de que falta calcular.
 *
 * Mientras haya ventas cobradas sin comisión calculada, **el vendedor no ve
 * plata que ya ganó**. Es el aviso más importante de la pantalla: lo demás son
 * cifras, esto es alguien esperando su dinero.
 */
export const accrualState = (
  count: number,
): { label: string; tone: ChipTone } =>
  count === 0
    ? { label: "Todo calculado", tone: "exito" }
    : {
        label: `${count} ${count === 1 ? "venta" : "ventas"} cobradas sin calcular`,
        tone: "aviso",
      };

/**
 * Cómo se lee una tasa efectiva.
 *
 * Es la comisión sobre lo cobrado, y sirve para una sola cosa: darse cuenta de
 * que un plan se fue de las manos. Por encima del quince por ciento de lo
 * cobrado casi siempre hay una regla aplicándose dos veces.
 */
export const rateState = (
  rate: number | null,
): { label: string; tone: ChipTone } | null => {
  if (rate === null) return null;
  if (rate > 15) {
    return { label: `${rate.toFixed(1)} % · revisá el plan`, tone: "error" };
  }
  if (rate > 10)
    return { label: `${rate.toFixed(1)} % de lo cobrado`, tone: "aviso" };
  return { label: `${rate.toFixed(1)} % de lo cobrado`, tone: "neutro" };
};

/** Lo que se puede hacer con una comisión o una liquidación. */
export const COMMISSION_ACTION: Record<string, string> = {
  CANCEL: "Cancelar",
  PAY: "Pagar",
};

export const formatMoney = (value: number): string =>
  value.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Un importe con su signo, para que un ajuste se lea como lo que es. */
export const formatSigned = (value: number): string =>
  `${value < 0 ? "−" : "+"}${formatMoney(Math.abs(value))}`;

export const formatPercent = (value: number | null): string =>
  value === null ? "—" : `${value.toFixed(1)} %`;

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/** Hoy en `YYYY-MM-DD`, en hora local. */
export const today = (): string => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

export const monthStart = (): string => `${today().slice(0, 7)}-01`;
