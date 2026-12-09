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

/**
 * ¿Hay una lista flotante abierta (Select, Popover, menú de Base UI)?
 * Su disparador lleva `aria-expanded="true"` y la lista `role="listbox"`/`menu`.
 *
 * La lista cuenta solo si se ve: Base UI la deja montada y oculta después de
 * cerrarla, y contarla igual dejaba el diálogo sin poder cerrarse con Escape.
 */
const OVERLAY_SELECTOR =
  '[aria-haspopup][aria-expanded="true"], [aria-expanded="true"][data-popup-open], [role="listbox"], [role="menu"]';

const hasOpenOverlay = (): boolean =>
  Array.from(document.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR)).some(
    (element) => element.checkVisibility(),
  );

const WIDTH: Record<Size, string> = {
  sm: "max-w-md lg:max-w-xl",
  md: "max-w-lg lg:max-w-[42rem]",
  lg: "max-w-2xl lg:max-w-[55rem]",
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
 * - **Clic en el fondo** cierra. El velo oscuro comunica que lo de atrás
 *   está inactivo. En móvil es una hoja casi a pantalla completa con el pie
 *   siempre visible.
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
  const isOverlayOpenRef = React.useRef<boolean>(false);
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  });

  React.useEffect((): (() => void) => {
    // Quien tenía el foco antes de abrir, para devolvérselo al cerrar: si no,
    // el teclado vuelve al principio de la página y hay que rehacer el camino.
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    // Base UI (Select, Popover) cierra su lista con Escape en el documento, en
    // fase de captura, y puede haberla cerrado ya cuando llega nuestro
    // listener de burbuja. Por eso se mide en captura —antes que ninguno— si
    // había una lista abierta, y ese Escape solo cierra la lista.
    const onKeyCapture = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        isOverlayOpenRef.current = hasOpenOverlay();
      }
    };

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        if (e.defaultPrevented || isOverlayOpenRef.current) return;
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

    document.addEventListener("keydown", onKeyCapture, true);
    document.addEventListener("keydown", onKey);

    // El fondo no se desplaza mientras el diálogo está abierto.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyCapture, true);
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-velo p-0 sm:items-center sm:p-4"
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
        className={`flex max-h-[calc(100dvh-0.75rem)] w-full flex-col overflow-hidden rounded-t-modal border border-borde bg-superficie shadow-xl motion-safe:animate-[auth-in_180ms_ease-out] sm:max-h-[min(85vh,620px)] lg:max-h-[min(88vh,760px)] sm:rounded-modal ${WIDTH[size]}`}
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-borde-2 px-[18px] py-4 sm:px-5">
          {badge ? <span className="mt-0.5 shrink-0">{badge}</span> : null}

          <div className="min-w-0 flex-1">
            <h2
              id="modal-titulo"
              className="break-words text-[15.5px] leading-snug font-[660] tracking-[-0.02em] text-texto"
            >
              {title}
            </h2>
            {subtitle ? (
              <div className="mt-0.5 text-[12.5px] leading-snug text-tenue">{subtitle}</div>
            ) : null}
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mt-1 -mr-1.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-campo text-tenue transition-colors hover:bg-superficie-3 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta max-sm:-mt-2 max-sm:h-11 max-sm:w-11 pointer-coarse:h-11 pointer-coarse:w-11"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-[18px] sm:px-5">{children}</div>

        {footer ? (
          <footer className="flex shrink-0 flex-wrap justify-end gap-2.5 border-t border-borde-2 bg-superficie-2 px-[18px] pt-[13px] pb-[max(0.8rem,env(safe-area-inset-bottom))] sm:px-5 max-sm:[&>a]:flex-1 max-sm:[&>button]:flex-1">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
};

export default Modal;
