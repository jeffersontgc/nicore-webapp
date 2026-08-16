import React from "react";

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  /** Explica la consecuencia de encenderlo, no repite la etiqueta. */
  helper?: string;
}

/**
 * Casilla de una sola decisión.
 *
 * La etiqueta y el texto de ayuda están en el idioma del dueño, no en el del
 * sistema: no se pregunta "¿precio inclusivo?" sino qué pasa en su mostrador
 * (docs/brand.md, sección 8).
 */
const Checkbox = ({ label, helper, id, className = "", ...rest }: Props) => {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;

  return (
    <div className="flex gap-2.5">
      <input
        id={fieldId}
        type="checkbox"
        aria-describedby={helper ? `${fieldId}-helper` : undefined}
        className={`mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded-[4px] border-borde text-violeta accent-violeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${className}`}
        {...rest}
      />

      <div className="space-y-0.5">
        <label
          htmlFor={fieldId}
          className="block cursor-pointer text-sm font-medium text-texto"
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

export default Checkbox;
