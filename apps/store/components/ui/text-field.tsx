"use client";

import React from "react";
import { Eye, EyeOff } from "lucide-react";

interface Props extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helper?: string;
  /** Añade el interruptor de ver/ocultar y fija el `type`. */
  isPassword?: boolean;
}

/**
 * Campo de texto con su etiqueta arriba y el error debajo.
 *
 * Tres decisiones que vienen del sitio donde se usa —un mostrador, de pie, con
 * el cliente esperando— y no del gusto:
 *
 * - **48 px de alto.** Es el mínimo cómodo para un dedo; los 40 px del console,
 *   que se maneja con ratón desde un escritorio, aquí se fallan.
 * - **Texto de 16 px.** Por debajo de eso Safari en iOS hace zoom solo al
 *   enfocar el campo, y el formulario salta de sitio en mitad de la escritura.
 * - **La etiqueta siempre visible**, nunca solo el marcador de posición: en
 *   cuanto se escribe la primera letra, un marcador desaparece y con él la
 *   única pista de qué va en ese campo.
 *
 * El error dice qué pasó **y cómo salir**: un mensaje que solo informa del
 * fallo deja al usuario atascado (docs/brand.md, sección 8).
 */
const TextField = React.forwardRef<HTMLInputElement, Props>(
  (
    { label, error, helper, isPassword = false, id, className = "", ...rest },
    ref,
  ) => {
    const [visible, setVisible] = React.useState<boolean>(false);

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
          className="block text-sm font-semibold text-texto"
        >
          {label}
        </label>

        <div className="relative">
          <input
            ref={ref}
            id={fieldId}
            type={isPassword ? (visible ? "text" : "password") : rest.type}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`h-12 w-full rounded-campo border bg-superficie px-3.5 text-base text-texto transition-colors placeholder:text-tenue/70 focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta ${
              isPassword ? "pr-14" : ""
            } ${error ? "border-error" : "border-borde"} ${className}`}
            {...rest}
          />

          {isPassword ? (
            <button
              type="button"
              onClick={(): void => setVisible((v: boolean): boolean => !v)}
              aria-label={
                visible ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              aria-pressed={visible}
              // 48 px de ancho para que el área tocable llegue al mínimo,
              // aunque el icono mida 18.
              className="absolute inset-y-0 right-0 flex w-12 touch-manipulation items-center justify-center rounded-r-campo text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta"
            >
              {visible ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>

        {error ? (
          <p id={`${fieldId}-error`} className="text-sm font-medium text-error">
            {error}
          </p>
        ) : helper ? (
          <p id={`${fieldId}-helper`} className="text-sm text-tenue">
            {helper}
          </p>
        ) : null}
      </div>
    );
  },
);

TextField.displayName = "TextField";

export default TextField;
