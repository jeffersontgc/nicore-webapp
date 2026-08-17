"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";

interface Props {
  message: string;
  onRetry?: () => void;
}

/**
 * "No se pudo cargar", con la salida puesta.
 *
 * Lleva icono además del rojo —el color solo deja fuera a quien no lo
 * distingue— y `role="alert"` para que el lector de pantalla lo anuncie. Un
 * mensaje que solo informa del fallo deja al usuario atascado: por eso el
 * botón de reintentar.
 */
const ErrorNote = ({ message, onRetry }: Props) => {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-start gap-2.5 rounded-tarjeta border border-error/30 bg-error/10 px-4 py-3 text-sm font-medium text-error"
    >
      <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0" />
      <p className="min-w-0 flex-1">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-campo px-1 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error"
        >
          <RotateCcw size={14} aria-hidden="true" />
          Reintentar
        </button>
      ) : null}
    </div>
  );
};

export default ErrorNote;
