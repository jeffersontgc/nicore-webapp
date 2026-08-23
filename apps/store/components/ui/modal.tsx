"use client";

import React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type Size = "sm" | "md" | "lg";

interface Props {
  title: React.ReactNode;
  /** Va bajo el título, en tenue. Para el contexto de lo que se está viendo. */
  subtitle?: React.ReactNode;
  /** Chip o icono a la izquierda del título. */
  badge?: React.ReactNode;
  size?: Size;
  onClose: () => void;
  children: React.ReactNode;
  /** Acciones del pie. Sin ellas, el pie no se pinta. */
  footer?: React.ReactNode;
}

const WIDTH: Record<Size, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

/**
 * Diálogo modal.
 *
 * Gemelo del que hay en el console. **Todavía no se promueve a `@nicore/ui`**:
 * la regla del repositorio es extraer cuando la segunda app lo pide, y este es
 * justo ese momento — pero conviene que se asiente aquí un par de pantallas
 * antes de congelar su API. Ver docs/components.md.
 *
 * Lo que resuelve:
 *
 * - **`Escape` en el documento**, no en el nodo: funciona sin importar dónde
 *   esté el foco.
 * - **Clic en el fondo** cierra. El fondo lleva desenfoque, que es lo que
 *   comunica que lo de atrás está inactivo.
 * - **El foco entra al abrir** y no se escapa con el tabulador mientras está
 *   abierto; al cerrar vuelve a donde estaba.
 * - **El cuerpo tiene su propio scroll** con el encabezado y el pie fijos, y el
 *   fondo no se desplaza detrás.
 * - **Entra con una animación corta** que se anula con `prefers-reduced-motion`.
 */
const Modal = ({
  title,
  subtitle,
  badge,
  size = "md",
  onClose,
  children,
  footer,
}: Props) => {
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const closeRef = React.useRef<HTMLButtonElement | null>(null);

  // `onClose` llega como flecha nueva en cada render de quien nos usa. Si el
  // efecto dependiera de ella se desmontaría y volvería a montar con cada
  // pulsación de tecla, y el foco saltaría al botón de cerrar en mitad de lo
  // que el usuario está escribiendo. Por eso el efecto corre una sola vez y lee
  // la versión de turno desde la referencia.
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  });

  React.useEffect((): (() => void) => {
    // Quien tenía el foco antes de abrir, para devolvérselo al cerrar: si no,
    // el teclado vuelve al principio de la página y hay que rehacer el camino.
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key !== "Tab" || !panelRef.current) return;

      // Trampa de foco: el tabulador circula dentro del diálogo. Sin esto se
      // sale a la página de atrás, que está inerte, y el foco desaparece.
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);

    // El fondo no se desplaza mientras el diálogo está abierto.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  /**
   * Se monta en `document.body`, no donde está escrito.
   *
   * Un `position: fixed` se resuelve contra la ventana **salvo** que algún
   * ancestro tenga `transform`, `filter`, `backdrop-filter` o `will-change`:
   * cualquiera de esos crea bloque contenedor y entonces `inset-0` pasa a
   * medirse contra ese ancestro. El síntoma es cruel: el diálogo se ve casi
   * bien, pero el fondo oscurecido cubre solo un trozo de la pantalla y pulsar
   * fuera no cierra. Se descubrió así en la barra superior de la tienda, que
   * lleva `backdrop-blur`.
   *
   * Aquí no falla hoy porque estos diálogos se abren a nivel de página, pero
   * eso es suerte, no diseño: basta con abrir uno desde dentro de una tarjeta
   * animada para reproducirlo. El portal lo quita de la ecuación.
   */
  /*
   * Sin `document` no hay portal.
   *
   * Hoy ningún modal llega al render del servidor —todos se abren con un
   * clic—, así que esto nunca se ejecuta allá. Pero basta con que alguien abra
   * uno desde un parámetro de la URL para que `document.body` reviente el
   * render en servidor, y el fallo aparecería lejos de la causa.
   */
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-indigo/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        // `mousedown` y no `click`: al seleccionar texto dentro y soltar fuera,
        // un `click` cerraría el diálogo en mitad de la selección.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-modal border border-borde bg-superficie shadow-xl motion-safe:animate-[auth-in_180ms_ease-out] sm:max-h-[85vh] sm:rounded-modal ${WIDTH[size]}`}
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-borde px-5 py-4">
          {badge ? <span className="mt-0.5 shrink-0">{badge}</span> : null}

          <div className="min-w-0 flex-1">
            <h2
              id="modal-titulo"
              className="text-sm font-semibold tracking-tight text-texto"
            >
              {title}
            </h2>
            {subtitle ? (
              <div className="mt-0.5 text-xs text-tenue">{subtitle}</div>
            ) : null}
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-campo text-tenue transition-colors hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-borde px-5 py-4">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
};

export default Modal;
