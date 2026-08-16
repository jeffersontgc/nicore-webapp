import { TriangleAlert } from "lucide-react";

interface Props {
  message: string;
  onRetry?: () => void;
}

/**
 * Fallo de carga.
 *
 * Dice qué pasó y ofrece la salida. Un mensaje que solo informa del error deja
 * al usuario sin nada que hacer. Ver docs/brand.md.
 */
const ErrorNote = ({ message, onRetry }: Props) => {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
    >
      <TriangleAlert
        size={16}
        strokeWidth={2}
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      />
      <p className="flex-1 min-w-0">{message}</p>

      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-campo px-2 py-0.5 text-xs font-bold underline underline-offset-2 hover:bg-error/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error"
        >
          Reintentar
        </button>
      ) : null}
    </div>
  );
};

export default ErrorNote;
