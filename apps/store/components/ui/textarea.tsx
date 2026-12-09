"use client";

import React from "react";

type FieldSize = "md" | "touch";

/** Texto de cada tamaño; mismas reglas que `TextField` (16 px en móvil por el zoom de iOS). */
const FIELD_SIZE: Record<FieldSize, string> = {
  md: "text-[13px] max-sm:text-base pointer-coarse:text-base",
  touch: "text-base",
};

interface TextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "rows"> {
  label: string;
  fieldSize?: FieldSize;
  error?: string;
  helper?: string;
  rows?: number;
}

/**
 * Área de texto con la misma etiqueta, ayuda y error que `TextField`.
 */
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    { label, error, helper, fieldSize = "md", rows = 3, id, className = "", ...rest },
    ref,
  ) => {
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;
    const describedBy = error
      ? `${fieldId}-error`
      : helper
        ? `${fieldId}-helper`
        : undefined;

    return (
      <div className="space-y-1.5">
        <label htmlFor={fieldId} className="block text-xs font-semibold text-texto">
          {label}
        </label>

        <textarea
          ref={ref}
          id={fieldId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full resize-y rounded-campo border bg-superficie px-3 py-2.5 text-texto transition-colors placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden disabled:bg-superficie-2 disabled:text-tenue ${
            FIELD_SIZE[fieldSize]
          } ${error ? "border-error" : "border-borde"} ${className}`}
          {...rest}
        />

        {error ? (
          <p id={`${fieldId}-error`} className="text-xs font-medium text-error-texto">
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

Textarea.displayName = "Textarea";

export default Textarea;
