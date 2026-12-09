import type { SelectOption } from "@/components/ui/select";

export interface TaxPeriod {
  year: number;
  /** 1-12. */
  month: number;
}

/** Primer año que ofrece el selector si la tienda no dice cuándo empezó. */
export const MIN_TAX_YEAR = 2019;

export const MONTH_NAMES: string[] = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const parseDateParts = (isoDate: string): TaxPeriod => ({
  year: Number(isoDate.slice(0, 4)),
  month: Number(isoDate.slice(5, 7)),
});

/**
 * El mes que se declara: el anterior al de hoy.
 * Recibe `YYYY-MM-DD` en la zona de la tienda (`todayIn`), nunca UTC.
 */
export const getPreviousMonth = (today: string): TaxPeriod => {
  const { year, month } = parseDateParts(today);
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
};

export const buildPeriodKey = (period: TaxPeriod): string =>
  `${period.year}-${String(period.month).padStart(2, "0")}`;

/** Años elegibles, del más reciente al más viejo. */
export const buildYearOptions = (
  today: string,
  operationsStartedOn: string | null,
): SelectOption[] => {
  const currentYear: number = parseDateParts(today).year;
  const firstYear: number = operationsStartedOn
    ? Math.max(MIN_TAX_YEAR, Number(operationsStartedOn.slice(0, 4)))
    : MIN_TAX_YEAR;

  const options: SelectOption[] = [];
  for (let year = currentYear; year >= Math.min(firstYear, currentYear); year -= 1) {
    options.push({ value: String(year), label: String(year) });
  }
  return options;
};

/** Meses elegibles: en el año en curso no se ofrecen los futuros. */
export const buildMonthOptions = (year: number, today: string): SelectOption[] => {
  const current: TaxPeriod = parseDateParts(today);
  const lastMonth: number = year === current.year ? current.month : 12;
  return MONTH_NAMES.slice(0, lastMonth).map((label, index) => ({
    value: String(index + 1),
    label,
  }));
};

/** Si cambia el año, el mes no puede quedar en el futuro. */
export const clampPeriod = (period: TaxPeriod, today: string): TaxPeriod => {
  const current: TaxPeriod = parseDateParts(today);
  return period.year === current.year && period.month > current.month
    ? { year: period.year, month: current.month }
    : period;
};

export const formatPeriodLabel = (period: TaxPeriod): string =>
  `${MONTH_NAMES[period.month - 1]} ${period.year}`;

/**
 * Un resultado solo vale si es del período elegido: tras un fallo al cargar el
 * mes nuevo, `useReport` conserva el resultado del anterior.
 */
export const matchesPeriod = <T extends TaxPeriod>(
  result: T | null,
  period: TaxPeriod,
): T | null =>
  result !== null && result.year === period.year && result.month === period.month
    ? result
    : null;
