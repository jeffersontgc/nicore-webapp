"use client";

import React from "react";
import { Search, X } from "lucide-react";

interface SearchFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "type"> {
  /** Nombre accesible (no hay label visible). */
  label: string;
  /** Si viene, aparece el botón de limpiar cuando hay texto. */
  onClear?: () => void;
}

/**
 * Buscador (`.srch`): 36 px, lupa a la izquierda y limpiar opcional.
 * 44 px y 16 px de texto en móvil/táctil. Controlado por el consumidor.
 */
const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(
  ({ label, onClear, value, className = "", ...rest }, ref) => {
    const hasValue = typeof value === "string" && value.length > 0;

    return (
      <div className={`relative min-w-0 ${className}`}>
        <Search
          size={15}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue"
        />
        <input
          ref={ref}
          type="search"
          value={value}
          aria-label={label}
          autoComplete="off"
          className="h-9 w-full rounded-campo border border-borde bg-superficie pr-9 pl-9 text-[13px] text-texto transition-colors placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden max-sm:h-11 max-sm:text-base pointer-coarse:h-11 pointer-coarse:text-base [&::-webkit-search-cancel-button]:appearance-none"
          {...rest}
        />
        {onClear && hasValue ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Limpiar búsqueda"
            className="absolute inset-y-0 right-0 flex w-9 touch-manipulation items-center justify-center rounded-r-campo text-tenue transition-colors hover:text-texto max-sm:w-11 pointer-coarse:w-11"
          >
            <X size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    );
  },
);

SearchField.displayName = "SearchField";

export default SearchField;
