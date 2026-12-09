"use client";

import React from "react";

import { Select as BaseSelect } from "@base-ui-components/react/select";
import { Check, ChevronDown } from "lucide-react";
import TruncatedText from "./truncated-text";

export interface SelectOption {
  value: string;
  label: string;
}

type SelectSize = "sm" | "md" | "touch";

/** Alto del disparador y de cada fila de la lista, por tamaño. */
const TRIGGER_SIZE: Record<SelectSize, string> = {
  sm: "h-9 text-[13px] max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base",
  md: "h-[38px] text-[13px] max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base",
  touch: "h-12 text-base",
};

const ITEM_SIZE: Record<SelectSize, string> = {
  sm: "h-9 max-sm:h-11 pointer-coarse:h-11",
  md: "h-9 max-sm:h-11 pointer-coarse:h-11",
  touch: "h-12",
};

interface Props {
  label: string;
  /**
   * `sm` (36 px, igual que SearchField/Chip en una barra de filtros), `md`
   * (38 px, el de un formulario) o `touch` (48 px, para el POS).
   */
  fieldSize?: SelectSize;
  /** Id del disparador, para un `htmlFor` externo. Por defecto uno generado. */
  id?: string;
  /** Clases del contenedor (ancho, márgenes). */
  className?: string;
  /**
   * El valor vacío significa algo por sí mismo (p. ej. «Efectivo» como método
   * por defecto): su texto se pinta como un valor elegido, no atenuado.
   */
  isEmptyValueMeaningful?: boolean;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** Qué se ve sin elegir nada. En un filtro es "Todas", no "Seleccioná". */
  placeholder?: string;
  hideLabel?: boolean;
  disabled?: boolean;
  /** Ofrece la opción vacía que quita el filtro. Falso cuando el valor es obligatorio. */
  hasEmptyOption?: boolean;
}

/**
 * Desplegable.
 *
 * Antes era el `<select>` nativo. Se cambió porque en Windows y Android el
 * nativo se pinta con el estilo del sistema —bordes cuadrados, tipografía y
 * altura ajenas— y en una barra de seis filtros eso rompe la línea entera.
 *
 * **Lo que se pierde y por qué se acepta:** el nativo abre el selector propio
 * del teléfono, que es cómodo con el pulgar. A cambio, esta lista tiene 44 px
 * por fila al tacto (36 con ratón), cierra al elegir, marca lo elegido con un icono además del color, y
 * se puede recorrer escribiendo. Sobre Base UI —headless— porque el aspecto lo
 * ponen los tokens de marca, no la librería.
 */
const Select = ({
  label,
  fieldSize = "md",
  id,
  className = "",
  isEmptyValueMeaningful = false,
  value,
  onChange,
  options,
  placeholder = "Todas",
  hideLabel = false,
  disabled = false,
  hasEmptyOption = true,
}: Props) => {
  const selected = options.find((option) => option.value === value);
  /*
   * La etiqueta se ata al disparador con `aria-labelledby` y no con `htmlFor`.
   *
   * El control no es un `select` nuestro: lo pinta Base UI dentro de su propio
   * botón. Sin la asociación, un lector de pantalla anuncia «botón, Todas» y no
   * dice de qué campo se trata, que en un formulario de ocho desplegables es no
   * decir nada.
   *
   * Se atan de las dos formas a propósito: `htmlFor` para que pulsar la
   * etiqueta lleve el foco al desplegable —que es lo que espera cualquiera— y
   * `aria-labelledby` porque el disparador es un botón, y un botón no toma su
   * nombre de una etiqueta asociada como lo haría un `input`.
   */
  const labelId = React.useId();
  const generatedId = React.useId();
  const triggerId = id ?? generatedId;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        id={labelId}
        htmlFor={triggerId}
        className={
          hideLabel ? "sr-only" : "block text-xs font-semibold text-texto"
        }
      >
        {label}
      </label>

      <BaseSelect.Root
        value={value}
        onValueChange={(next) => onChange((next as string) ?? "")}
        disabled={disabled}
      >
        <BaseSelect.Trigger
          id={triggerId}
          aria-labelledby={labelId}
          aria-label={hideLabel ? label : undefined}
          className={`flex w-full items-center gap-2 rounded-campo border border-borde bg-superficie px-3 text-texto transition-colors hover:border-borde-3 focus-visible:border-violeta focus-visible:ring-3 focus-visible:ring-violeta-suave focus-visible:outline-hidden disabled:opacity-50 ${TRIGGER_SIZE[fieldSize]}`}
        >
          <BaseSelect.Value
            className={`min-w-0 flex-1 text-left ${
              selected || isEmptyValueMeaningful ? "" : "text-tenue"
            }`}
          >
            <TruncatedText isFocusable={false}>{selected?.label ?? placeholder}</TruncatedText>
          </BaseSelect.Value>
          <BaseSelect.Icon className="shrink-0 text-tenue">
            <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>

        <BaseSelect.Portal>
          <BaseSelect.Positioner sideOffset={6} className="z-50">
            <BaseSelect.Popup className="max-h-72 min-w-[var(--anchor-width)] overflow-y-auto rounded-r3 border border-borde bg-superficie p-1 shadow-lg outline-none">
              {/* La opción vacía es la que quita el filtro. Va primero y con el
                  mismo peso que las demás: esconderla obligaría a recargar la
                  página para dejar de filtrar. */}
              {hasEmptyOption ? (
                <BaseSelect.Item
                  value=""
                  className={`flex cursor-pointer items-center gap-2 rounded-campo px-3 text-[13px] text-tenue outline-none select-none data-[highlighted]:bg-superficie-2 data-[highlighted]:text-texto ${ITEM_SIZE[fieldSize]}`}
                >
                  <BaseSelect.ItemIndicator className="shrink-0">
                    <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                  </BaseSelect.ItemIndicator>
                  <BaseSelect.ItemText className="flex-1 truncate">
                    {placeholder}
                  </BaseSelect.ItemText>
                </BaseSelect.Item>
              ) : null}

              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-campo px-3 text-[13px] text-texto outline-none select-none data-[highlighted]:bg-violeta-suave data-[highlighted]:text-violeta-texto data-[selected]:font-semibold ${ITEM_SIZE[fieldSize]}`}
                >
                  {/* Lo elegido lleva marca **y** peso, no solo color. */}
                  <BaseSelect.ItemIndicator className="shrink-0 text-violeta-texto">
                    <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                  </BaseSelect.ItemIndicator>
                  <BaseSelect.ItemText className="flex-1 truncate">
                    {option.label}
                  </BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
  );
};

export default Select;
