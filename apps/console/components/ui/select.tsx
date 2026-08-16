import React from "react";

export interface SelectOption {
  value: string;
  label: string;
}

interface Props
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label: string;
  options: SelectOption[];
  /** Texto de la opción vacía. Sin él, el select no admite "sin filtro". */
  placeholder?: string;
  error?: string;
  /** Oculta la etiqueta sin quitarla del árbol de accesibilidad. */
  hideLabel?: boolean;
}

/**
 * Select nativo.
 *
 * Nativo y no un desplegable propio: en una barra de filtros el del sistema se
 * abre más rápido, funciona con teclado sin que haya que escribirlo, y en móvil
 * usa el selector del teléfono.
 */
const Select = ({
  label,
  options,
  placeholder,
  error,
  hideLabel = false,
  id,
  className = "",
  ...rest
}: Props) => {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className={
          hideLabel ? "sr-only" : "block text-xs font-semibold text-texto"
        }
      >
        {label}
      </label>

      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        className={`h-10 w-full rounded-campo border bg-superficie px-3 text-sm text-texto transition-colors focus:outline-2 focus:outline-offset-0 focus:outline-violeta ${
          error ? "border-error" : "border-borde"
        } ${className}`}
        {...rest}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((o: SelectOption) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      {error ? <p className="text-xs font-medium text-error">{error}</p> : null}
    </div>
  );
};

export default Select;
