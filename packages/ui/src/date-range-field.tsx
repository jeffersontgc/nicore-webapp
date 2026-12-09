"use client";

import React from "react";
import { Popover } from "@base-ui-components/react/popover";
import { DayPicker, type DateRange } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { CalendarDays, X } from "lucide-react";

import "react-day-picker/style.css";

interface Props {
  /**
   * El nombre del campo. Con `hideLabel` no se dibuja, pero sigue siendo el
   * nombre accesible: en una barra de filtros sin rótulos, quitarlo dejaría un
   * botón que un lector de pantalla anuncia como "botón".
   */
  label: string;
  /** `YYYY-MM-DD`, o vacío. Es lo que entiende el backend. */
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  /**
   * `md` (48 px) es la medida del store; `sm` (40 px) la del console. Va como
   * prop y no como dos componentes porque lo único que cambia es el alto.
   * `toolbar` (36 px) y `form` (38 px) son las de una barra de filtros y de un
   * campo de formulario; ambas suben a 44 px en móvil y al tacto.
   */
  size?: DateRangeSize;
  /** En barras de filtros donde ningún campo lleva rótulo visible. */
  hideLabel?: boolean;
  /**
   * Si se puede dejar sin fechas.
   *
   * Apagarlo donde el período es **obligatorio**: contabilidad, comisiones y
   * personal arrancan con el mes en curso y su consulta exige las dos fechas,
   * así que vaciarlo no filtra "cualquier fecha" —manda una petición sin
   * período que el servidor rechaza—. Un campo nativo también se podía borrar,
   * pero costaba; un botón de quitar lo vuelve un clic.
   */
  clearable?: boolean;
  /**
   * Deja elegir días por venir.
   *
   * Apagado por defecto: casi todos los rangos de la aplicación miran hacia
   * atrás —lo que se vendió, lo que se auditó, lo que se devolvió— y ofrecer
   * mañana invita a filtrar por un período que todavía no existe. Lo enciende
   * quien filtra por fecha **prometida**, como el reparto, donde el rango
   * normal es de hoy en adelante.
   */
  allowFuture?: boolean;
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

const shiftDays = (days: number): Date => {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return day;
};

/**
 * Atajos.
 *
 * En un mostrador la pregunta casi siempre es "¿qué pasó hoy?" o "¿y ayer?".
 * Obligar a abrir un calendario y tocar dos días para eso es cobrar seis
 * gestos por la consulta más frecuente.
 */
const PAST_SHORTCUTS: Shortcut[] = [
  {
    label: "Hoy",
    build: () => ({ from: new Date(), to: new Date() }),
  },
  {
    label: "Ayer",
    build: () => ({ from: shiftDays(-1), to: shiftDays(-1) }),
  },
  {
    label: "Últimos 7 días",
    build: () => ({ from: shiftDays(-6), to: new Date() }),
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
 * Los mismos gestos, mirando hacia adelante.
 *
 * "Ayer" y "los últimos 7 días" no son preguntas que alguien le haga a una
 * lista de entregas prometidas: ahí lo que se quiere saber es qué hay que
 * repartir hoy, mañana y esta semana.
 */
const FUTURE_SHORTCUTS: Shortcut[] = [
  {
    label: "Hoy",
    build: () => ({ from: new Date(), to: new Date() }),
  },
  {
    label: "Mañana",
    build: () => ({ from: shiftDays(1), to: shiftDays(1) }),
  },
  {
    label: "Próximos 7 días",
    build: () => ({ from: new Date(), to: shiftDays(6) }),
  },
  {
    label: "Este mes",
    build: () => {
      const now = new Date();
      return {
        from: new Date(now.getFullYear(), now.getMonth(), 1),
        to: new Date(now.getFullYear(), now.getMonth() + 1, 0),
      };
    },
  },
];

type DateRangeSize = "sm" | "md" | "toolbar" | "form";

const TRIGGER_SIZE: Record<DateRangeSize, string> = {
  sm: "h-10 text-sm",
  md: "h-12 text-base",
  toolbar:
    "h-9 text-[13px] max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base",
  form: "h-[38px] text-[13px] max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base",
};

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
 *
 * **No sirve para una fecha suelta.** Un rango de un día no es lo mismo que una
 * fecha: la fecha de vencimiento de una factura, el día de un asiento o la
 * fecha de nacimiento de un empleado son un valor, y forzarlas a este
 * componente obligaría a leer `from` e ignorar `to`, que es una API que se
 * rompe sola. Esas siguen con su campo de fecha.
 */
export const DateRangeField = ({
  label,
  from,
  to,
  onChange,
  size = "md",
  hideLabel = false,
  clearable = true,
  allowFuture = false,
}: Props) => {
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const labelId = React.useId();
  const valueId = React.useId();

  const selected: DateRange | undefined = from
    ? { from: fromISODate(from), to: fromISODate(to) || fromISODate(from) }
    : undefined;

  const apply = (range: DateRange | undefined): void => {
    if (!range?.from) {
      // Con período obligatorio se ignora: `react-day-picker` manda `undefined`
      // cuando se vuelve a tocar el día ya elegido, y eso dejaría la pantalla
      // pidiendo datos sin fechas.
      if (clearable) onChange({ from: "", to: "" });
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

  const shortcuts = allowFuture ? FUTURE_SHORTCUTS : PAST_SHORTCUTS;

  return (
    <div className={hideLabel ? undefined : "space-y-1.5"}>
      {/* El rótulo se dibuja o no, pero **siempre está**: con `hideLabel` pasa a
          `sr-only` en vez de desaparecer. Si desapareciera, el nombre accesible
          del botón sería su contenido —"Cualquier fecha"— y en una barra con
          cuatro filtros nadie sabría de cuál se trata. */}
      <span
        id={labelId}
        className={
          hideLabel
            ? "sr-only"
            : "block text-sm font-semibold text-texto"
        }
      >
        {label}
      </span>

      <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
        {/* El nombre es el rótulo **y** el valor, en ese orden: "Cuándo, del 1
            al 20 de agosto". Con `aria-label` a secas se perdería el valor, que
            es justo lo que hay que oír antes de decidir si se cambia. */}
        <Popover.Trigger
          aria-labelledby={`${labelId} ${valueId}`}
          className={`flex w-full items-center gap-2 rounded-campo border border-borde bg-superficie px-3.5 transition-colors hover:border-violeta/40 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-violeta ${TRIGGER_SIZE[size]}`}
        >
          <CalendarDays
            size={16}
            aria-hidden="true"
            className="shrink-0 text-tenue"
          />
          <span
            id={valueId}
            className={`min-w-0 flex-1 truncate text-left ${
              from ? "text-texto" : "text-tenue"
            }`}
          >
            {summary}
          </span>
          {from && clearable ? (
            <span
              role="button"
              tabIndex={0}
              aria-label={`Quitar ${label.toLowerCase()}`}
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
          {/* `fixed` y no el `absolute` que trae Base UI por defecto.

              Con `absolute` el calendario **cuenta para la altura del
              documento**, aunque viva en un portal: al abrirse cerca del final
              de la página la estiraba unos cuatrocientos píxeles y al cerrarse
              la soltaba de golpe. Se veía como un tirón hacia abajo al abrir y
              otro hacia arriba al cerrar, porque el navegador recorta el scroll
              cuando la página encoge por debajo de donde estabas.

              Se medía así: con la página abajo del todo, la altura se quedaba
              clavada mientras el panel estaba abierto —no bajaba ni cuando la
              lista se quedaba sin filas— y caía 101 px en el instante de
              cerrar, arrastrando el scroll con ella. */}
          <Popover.Positioner
            positionMethod="fixed"
            sideOffset={6}
            className="z-50"
          >
            <Popover.Popup className="rounded-tarjeta border border-borde bg-superficie p-3 shadow-lg outline-none">
              <div className="mb-3 flex flex-wrap gap-1.5 border-b border-borde pb-3">
                {shortcuts.map((shortcut) => (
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
                disabled={allowFuture ? undefined : { after: new Date() }}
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
