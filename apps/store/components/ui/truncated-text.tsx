"use client";

import React from "react";
import { Tooltip } from "@base-ui-components/react/tooltip";

interface Props {
  /** Puede llevar elementos anidados: el tooltip muestra su texto plano. */
  children: React.ReactNode;
  /** Líneas visibles antes de recortar. Por defecto, una. */
  lines?: 1 | 2 | 3;
  /** Ancho máximo (CSS) del texto. Sin él, ocupa el que le deja su contenedor. */
  maxWidth?: string;
  className?: string;
  /**
   * Falso cuando va dentro de un enlace o botón que ya es enfocable: así no hay
   * dos paradas de tabulador para el mismo texto.
   */
  isFocusable?: boolean;
}

/** Cuánto tiempo queda abierto el tooltip tras un toque, en milisegundos. */
const TOUCH_OPEN_MS = 3500;
/** Tolerancia de subpíxeles al comparar el contenido con su caja. */
const OVERFLOW_TOLERANCE_PX = 1;

const isOverflowing = (element: HTMLElement, lines: number): boolean =>
  lines === 1
    ? element.scrollWidth - element.clientWidth > OVERFLOW_TOLERANCE_PX
    : element.scrollHeight - element.clientHeight > OVERFLOW_TOLERANCE_PX;

/**
 * Texto de usuario que nunca rompe el diseño: se recorta con puntos
 * suspensivos y, solo si de verdad quedó recortado, muestra el texto completo
 * en un tooltip (hover, foco de teclado o toque).
 *
 * El texto íntegro sigue en el DOM, así que los lectores de pantalla lo leen
 * completo. Solo se vuelve enfocable (`tabIndex=0`) cuando está recortado.
 * Úsalo para detalle, notas, nombres y direcciones; no para montos, fechas,
 * códigos ni textos fijos de la interfaz.
 */
const TruncatedText = ({
  children,
  lines = 1,
  maxWidth,
  className = "",
  isFocusable = true,
}: Props) => {
  const textRef = React.useRef<HTMLSpanElement | null>(null);
  const [isTruncated, setIsTruncated] = React.useState<boolean>(false);
  const [fullText, setFullText] = React.useState<string>("");
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  // Solo lo que abrió un toque se cierra solo: con mouse o teclado lo cierra
  // salir del texto o perder el foco.
  const [isOpenedByTouch, setIsOpenedByTouch] = React.useState<boolean>(false);

  // Se mide cuando cambia la caja o su contenido (observadores), no en cada render.
  React.useLayoutEffect((): (() => void) | void => {
    const element = textRef.current;
    if (!element) return;

    const measure = (): void => {
      setIsTruncated(isOverflowing(element, lines));
      setFullText(element.textContent ?? "");
    };
    measure();

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(element);
    const mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(element, { characterData: true, childList: true, subtree: true });

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [lines]);

  React.useEffect((): (() => void) | void => {
    if (!isOpen || !isOpenedByTouch) return;
    const timer = window.setTimeout(() => {
      setIsOpen(false);
      setIsOpenedByTouch(false);
    }, TOUCH_OPEN_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, isOpenedByTouch]);

  const handleOpenChange = (nextOpen: boolean): void => {
    setIsOpen(nextOpen && isTruncated);
    if (!nextOpen) setIsOpenedByTouch(false);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLSpanElement>): void => {
    // Con el dedo no hay hover: un toque abre el tooltip.
    if (e.pointerType !== "touch" || !isTruncated) return;
    setIsOpen(true);
    setIsOpenedByTouch(true);
  };

  // En una tabla de ancho automático la celda crece hasta el largo del texto y
  // nunca recorta: dentro de un <td> hay un tope por defecto. Un `maxWidth`
  // explícito (style inline) lo reemplaza.
  const clampClass = `${
    lines === 1 ? "truncate" : "overflow-hidden break-words"
  } [td_&]:max-w-[22rem]`;
  const clampStyle: React.CSSProperties =
    lines === 1
      ? { maxWidth }
      : {
          maxWidth,
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: lines,
        };

  return (
    <Tooltip.Root open={isOpen} onOpenChange={handleOpenChange} disabled={!isTruncated}>
      <Tooltip.Trigger
        render={
          <span
            ref={textRef}
            tabIndex={isTruncated && isFocusable ? 0 : undefined}
            onPointerUp={handlePointerUp}
            style={clampStyle}
            className={`block min-w-0 ${clampClass} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${className}`}
          />
        }
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-[80]">
          <Tooltip.Popup className="max-w-[360px] rounded-r3 border border-borde-2 bg-superficie px-2.5 py-1.5 text-[12.5px] leading-snug font-normal break-words whitespace-pre-line text-texto shadow-xl">
            {fullText}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
};

export default TruncatedText;
