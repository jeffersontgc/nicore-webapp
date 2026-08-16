import React from "react";

interface Props extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helper?: string;
}

/**
 * Campo de texto con su etiqueta arriba y el error debajo.
 *
 * El error dice qué pasó **y cómo salir**: un mensaje que solo informa del
 * fallo deja al usuario atascado (docs/brand.md, sección 8).
 */
const TextField = React.forwardRef<HTMLInputElement, Props>(
  ({ label, error, helper, id, className = "", ...rest }, ref) => {
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;
    const describedBy = error
      ? `${fieldId}-error`
      : helper
        ? `${fieldId}-helper`
        : undefined;

    return (
      <div className="space-y-1.5">
        <label
          htmlFor={fieldId}
          className="block text-xs font-semibold text-texto"
        >
          {label}
        </label>

        <input
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-10 w-full rounded-campo border bg-superficie px-3 text-sm text-texto transition-colors placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta ${
            error ? "border-error" : "border-borde"
          } ${className}`}
          {...rest}
        />

        {error ? (
          <p id={`${fieldId}-error`} className="text-xs font-medium text-error">
            {error}
          </p>
        ) : helper ? (
          <p id={`${fieldId}-helper`} className="text-xs text-tenue">
            {helper}
          </p>
        ) : null}
      </div>
    );
  },
);

TextField.displayName = "TextField";

export default TextField;
