import React from "react";

interface Props
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label: string;
  /** Explica la consecuencia de encenderlo, no repite la etiqueta. */
  helper?: string;
  /** Oculta la etiqueta sin sacarla del árbol de accesibilidad. */
  hideLabel?: boolean;
}

/**
 * Interruptor de una sola decisión.
 *
 * Se usa donde el estado es **una cosa encendida o apagada** —cobra IVA, el
 * módulo se ofrece— y no donde se eligen varios de una lista: para eso están
 * los chips de `ChipToggle`. Un interruptor comunica "esto queda así"; una
 * casilla, "esto entra en la selección".
 *
 * Por dentro es un `<input type="checkbox">` con la pista dibujada encima. Se
 * hace así y no con un `<button role="switch">` para conservar gratis el
 * comportamiento nativo: entra en el formulario, se marca con la barra
 * espaciadora y el foco lo pinta el navegador.
 */
const Switch = ({
  label,
  helper,
  hideLabel = false,
  id,
  className = "",
  disabled,
  ...rest
}: Props) => {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;

  return (
    <div className={`flex gap-3 ${className}`}>
      <label
        htmlFor={fieldId}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center ${
          disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
        }`}
      >
        <input
          id={fieldId}
          type="checkbox"
          role="switch"
          disabled={disabled}
          aria-describedby={helper ? `${fieldId}-helper` : undefined}
          className="peer sr-only"
          {...rest}
        />

        {/* La pista. `peer-checked` la tiñe cuando el input está marcado. */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-borde transition-colors peer-checked:bg-violeta peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violeta"
        />

        {/* El botón. Se desplaza el ancho de la pista menos su propio tamaño. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 h-4 w-4 rounded-full bg-superficie shadow-sm transition-transform peer-checked:translate-x-4"
        />
      </label>

      <div className={hideLabel ? "sr-only" : "space-y-0.5"}>
        <label
          htmlFor={fieldId}
          className={`block text-sm font-medium text-texto ${
            disabled ? "cursor-not-allowed" : "cursor-pointer"
          }`}
        >
          {label}
        </label>
        {helper ? (
          <p id={`${fieldId}-helper`} className="text-xs text-tenue">
            {helper}
          </p>
        ) : null}
      </div>
    </div>
  );
};

export default Switch;
