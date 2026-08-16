import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  page: number;
  lastPage: number | null;
  total: number;
  /** Cuántos se muestran por página, para el "1–20 de 48". */
  take: number;
  onChange: (page: number) => void;
}

/**
 * Paginación de listados.
 *
 * Muestra el rango y el total además de los botones porque "1–20 de 48" le
 * dice al usuario cuánto le falta por revisar; solo con flechas hay que
 * adivinarlo.
 */
const Pagination = ({ page, lastPage, total, take, onChange }: Props) => {
  if (total === 0) return null;

  const last = lastPage ?? 1;
  const from = (page - 1) * take + 1;
  const to = Math.min(page * take, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde px-5 py-3">
      <p className="cifra text-xs text-tenue">
        {from}–{to} de {total}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Página anterior"
          className="flex h-8 w-8 items-center justify-center rounded-campo border border-borde text-tenue transition-colors hover:bg-superficie-2 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>

        <span className="cifra px-2 text-xs font-semibold text-texto">
          {page} / {last}
        </span>

        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= last}
          aria-label="Página siguiente"
          className="flex h-8 w-8 items-center justify-center rounded-campo border border-borde text-tenue transition-colors hover:bg-superficie-2 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
