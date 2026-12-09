import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  page: number;
  lastPage: number | null;
  total: number;
  /** Cuántos se muestran por página, para el "1–20 de 48". */
  take: number;
  onChange: (page: number) => void;
}

/** Botón de página: 32 px con ratón, 44 px al tacto o en móvil. */
const PAGE_BUTTON_CLASSES =
  "flex h-8 w-8 items-center justify-center rounded-campo border border-borde bg-superficie text-tenue shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-40 max-sm:h-11 max-sm:w-11 pointer-coarse:h-11 pointer-coarse:w-11";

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
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-borde-2 px-[15px] py-2.5">
      <p className="cifra text-xs whitespace-nowrap text-tenue">
        {from}–{to} de {total}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Página anterior"
          className={PAGE_BUTTON_CLASSES}
        >
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <span className="cifra px-2 text-xs font-bold whitespace-nowrap text-texto">
          {page} / {last}
        </span>

        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= last}
          aria-label="Página siguiente"
          className={PAGE_BUTTON_CLASSES}
        >
          <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
