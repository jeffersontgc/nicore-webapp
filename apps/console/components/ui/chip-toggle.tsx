import React from "react";
import { Check } from "lucide-react";

interface Props {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Ocupa todo el ancho de su celda. Útil dentro de una rejilla. */
  fullWidth?: boolean;
}

/**
 * Chip seleccionable: una opción dentro de una selección múltiple.
 *
 * Es lo que sustituye a la casilla cuando hay **muchas opciones juntas**. Con
 * trece módulos en rejilla, trece casillas producen una columna de cuadritos
 * que hay que leer uno por uno para saber qué está marcado; con chips, lo
 * elegido se ve de un vistazo porque cambia la pieza entera y no un cuadro de
 * cuatro píxeles.
 *
 * No es un `Switch`: un interruptor dice "esto queda así" y se aplica solo,
 * mientras que esto es "esto entra en la selección" y se guarda después.
 *
 * Por dentro es un `<button>` con `aria-pressed` y no un checkbox oculto:
 * semánticamente es un botón de dos estados, y así el lector de pantalla lo
 * anuncia como "presionado" en vez de como una casilla suelta sin grupo.
 */
const ChipToggle = ({
  label,
  checked,
  onChange,
  disabled = false,
  fullWidth = false,
}: Props) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 rounded-campo border px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
        fullWidth ? "w-full" : ""
      } ${
        checked
          ? "border-violeta/40 bg-violeta-suave font-medium text-violeta-texto"
          : "border-borde bg-superficie text-tenue hover:border-borde hover:bg-superficie-2 hover:text-texto"
      } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
          checked
            ? "border-violeta bg-violeta text-sobre-violeta"
            : "border-borde bg-superficie"
        }`}
      >
        {checked ? <Check size={11} strokeWidth={3} /> : null}
      </span>

      <span className="min-w-0 truncate text-left">{label}</span>
    </button>
  );
};

export default ChipToggle;
