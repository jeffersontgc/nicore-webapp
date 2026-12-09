"use client";

import React from "react";
import { Eye, EyeOff } from "lucide-react";

type FieldSize = "sm" | "md" | "touch";

/** Alto y texto de cada tamaño. `touch` es el del mostrador: 48 px y 16 px. */
const FIELD_SIZE: Record<FieldSize, string> = {
  sm: "h-9 text-[13px] max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base",
  md: "h-[38px] text-[13px] max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base",
  touch: "h-12 text-base",
};

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: string;
  /** `sm` (36 px, barras de filtros), `md` (38 px, formularios) o `touch` (48 px, POS). */
  fieldSize?: FieldSize;
  error?: string;
  helper?: string;
  /** Añade el interruptor de ver/ocultar y fija el `type`. */
  isPassword?: boolean;
}

/**
 * Campo de texto con su etiqueta arriba y el error debajo.
 *
 * Decisiones que vienen del sitio donde se usa —un mostrador, con el cliente
 * esperando— y no del gusto:
 *
 * - **38 px de alto en escritorio, 44 al tacto** (`pointer-coarse` o pantalla
 *   estrecha), y 48 con `fieldSize="touch"` en el POS.
 * - **16 px de texto en móvil.** Por debajo, Safari en iOS hace zoom solo al
 *   enfocar el campo y el formulario salta de sitio en mitad de la escritura.
 * - **La etiqueta siempre visible**, nunca solo el marcador de posición: en
 *   cuanto se escribe la primera letra, un marcador desaparece y con él la
 *   única pista de qué va en ese campo.
 *
 * El error dice qué pasó **y cómo salir**: un mensaje que solo informa del
 * fallo deja al usuario atascado (docs/brand.md, sección 8).
 */
const TextField = React.forwardRef<HTMLInputElement, Props>(
  (
    {
      label,
      error,
      helper,
      isPassword = false,
      fieldSize = "md",
      id,
      className = "",
      ...rest
    },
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
          className="block text-xs font-semibold text-texto"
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
            className={`w-full rounded-campo border bg-superficie px-3 text-texto transition-colors placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden disabled:bg-superficie-2 disabled:text-tenue ${
              FIELD_SIZE[fieldSize]
            } ${isPassword ? "pr-12" : ""} ${error ? "border-error" : "border-borde"} ${className}`}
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
              // 44 px de ancho para que el área tocable llegue al mínimo,
              // aunque el icono mida 16.
              className="absolute inset-y-0 right-0 flex w-11 touch-manipulation items-center justify-center rounded-r-campo text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta"
            >
              {visible ? (
                <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>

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

TextField.displayName = "TextField";

export default TextField;
