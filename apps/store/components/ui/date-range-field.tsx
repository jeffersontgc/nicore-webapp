"use client";

import React from "react";
import { Popover } from "@base-ui-components/react/popover";
import { DayPicker, type DateRange } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { CalendarDays, X } from "lucide-react";

import "react-day-picker/style.css";

interface Props {
  label: string;
  /** `YYYY-MM-DD`, o vacío. Es lo que entiende el backend. */
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}

/** `Date` → `YYYY-MM-DD` **en hora local**. */
const toISODate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/**
 * `YYYY-MM-DD` → `Date` al mediodía local.
 *
 * Al mediodía y no a medianoche: `new Date("2026-08-16")` es medianoche UTC,
 * que en Nicaragua es el día anterior a las seis de la tarde, y el calendario
 * marcaría el día equivocado. El mediodía deja margen en las dos direcciones.
 */
const fromISODate = (value: string): Date | undefined =>
  value ? new Date(`${value}T12:00:00`) : undefined;

const format = (value: string): string => {
  const date = fromISODate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
  }).format(date);
};

interface Shortcut {
  label: string;
  build: () => { from: Date; to: Date };
}

/**
 * Atajos.
 *
 * En un mostrador la pregunta casi siempre es "¿qué pasó hoy?" o "¿y ayer?".
 * Obligar a abrir un calendario y tocar dos días para eso es cobrar seis
 * gestos por la consulta más frecuente.
 */
const SHORTCUTS: Shortcut[] = [
  {
    label: "Hoy",
    build: () => ({ from: new Date(), to: new Date() }),
  },
  {
    label: "Ayer",
    build: () => {
      const day = new Date();
      day.setDate(day.getDate() - 1);
      return { from: day, to: day };
    },
  },
  {
    label: "Últimos 7 días",
    build: () => {
      const start = new Date();
      start.setDate(start.getDate() - 6);
      return { from: start, to: new Date() };
    },
  },
  {
    label: "Este mes",
    build: () => {
      const now = new Date();
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
    },
  },
];

/**
 * Rango de fechas.
 *
 * Sustituye a dos `<input type="date">`. El nativo se pinta con el calendario
 * del sistema —distinto en cada navegador, y en Windows con su propio icono
 * gris— y sobre todo **no sabe que las dos fechas son un rango**: dejaba elegir
 * un "hasta" anterior al "desde" sin decir nada.
 *
 * Va sobre `react-day-picker` en modo rango, con el mes en español, y dentro de
 * un `Popover` de Base UI para que se cierre solo y devuelva el foco.
 */
const DateRangeField = ({ label, from, to, onChange }: Props) => {
  const [isOpen, setIsOpen] = React.useState<boolean>(false);

  const selected: DateRange | undefined = from
    ? { from: fromISODate(from), to: fromISODate(to) || fromISODate(from) }
    : undefined;

  const apply = (range: DateRange | undefined): void => {
    if (!range?.from) {
      onChange({ from: "", to: "" });
      return;
    }
    onChange({
      from: toISODate(range.from),
      // Mientras solo hay un extremo elegido, el rango es ese día suelto.
      to: toISODate(range.to ?? range.from),
    });
  };

  const summary: string = from
    ? to && to !== from
      ? `${format(from)} – ${format(to)}`
      : format(from)
    : "Cualquier fecha";

  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-semibold text-texto">{label}</span>

      <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
        <Popover.Trigger className="flex h-12 w-full items-center gap-2 rounded-campo border border-borde bg-superficie px-3.5 text-base transition-colors hover:border-violeta/40 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-violeta">
          <CalendarDays size={16} aria-hidden="true" className="shrink-0 text-tenue" />
          <span
            className={`min-w-0 flex-1 truncate text-left ${
              from ? "text-texto" : "text-tenue"
            }`}
          >
            {summary}
          </span>
          {from ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Quitar el rango de fechas"
              onClick={(event) => {
                event.stopPropagation();
                onChange({ from: "", to: "" });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onChange({ from: "", to: "" });
                }
              }}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-tenue transition-colors hover:bg-superficie-2 hover:text-texto"
            >
              <X size={14} aria-hidden="true" />
            </span>
          ) : null}
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Positioner sideOffset={6} className="z-50">
            <Popover.Popup className="rounded-tarjeta border border-borde bg-superficie p-3 shadow-lg outline-none">
              <div className="mb-3 flex flex-wrap gap-1.5 border-b border-borde pb-3">
                {SHORTCUTS.map((shortcut) => (
                  <button
                    key={shortcut.label}
                    type="button"
                    onClick={() => {
                      const range = shortcut.build();
                      onChange({
                        from: toISODate(range.from),
                        to: toISODate(range.to),
                      });
                      setIsOpen(false);
                    }}
                    className="h-9 rounded-campo border border-borde px-3 text-sm font-medium text-tenue transition-colors hover:border-violeta/40 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                  >
                    {shortcut.label}
                  </button>
                ))}
              </div>

              <DayPicker
                mode="range"
                locale={es}
                selected={selected}
                onSelect={apply}
                // No se puede auditar el futuro.
                disabled={{ after: new Date() }}
                showOutsideDays
                classNames={{
                  root: "rdp-root text-sm",
                  months: "flex",
                  month_caption:
                    "flex items-center justify-center h-9 font-semibold text-texto capitalize",
                  nav: "absolute right-0 top-0 flex gap-1",
                  button_previous:
                    "h-8 w-8 rounded-campo text-tenue hover:bg-superficie-2 hover:text-texto",
                  button_next:
                    "h-8 w-8 rounded-campo text-tenue hover:bg-superficie-2 hover:text-texto",
                  weekday: "text-xs font-semibold text-tenue pb-1",
                  day: "p-0",
                  day_button:
                    "h-9 w-9 rounded-campo text-texto hover:bg-superficie-2 transition-colors",
                  today: "font-bold text-violeta-texto",
                  selected: "text-sobre-violeta",
                  range_start:
                    "[&_button]:bg-violeta [&_button]:text-sobre-violeta [&_button]:rounded-l-campo",
                  range_end:
                    "[&_button]:bg-violeta [&_button]:text-sobre-violeta [&_button]:rounded-r-campo",
                  range_middle:
                    "[&_button]:bg-violeta-suave [&_button]:text-violeta-texto [&_button]:rounded-none",
                  outside: "text-tenue/40",
                  disabled: "text-tenue/30 line-through",
                }}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
};

export default DateRangeField;
