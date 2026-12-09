"use client";

import React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

import { type NavItem } from "@/components/layout/nav";

interface NavRowProps {
  item: NavItem;
  isCollapsed: boolean;
  isActive: boolean;
  onNavigate: () => void;
}

interface TooltipPosition {
  top: number;
  left: number;
}

const TOOLTIP_GAP_PX = 10;
const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * Fila de módulo de la barra lateral.
 *
 * Activo como en el prototipo: sin relleno, texto blanco más pesado y una barra
 * blanca de 3 px en el borde izquierdo. Sigue midiendo 44 px de alto: el
 * prototipo usa 37, pero esta aplicación se maneja de pie en un mostrador.
 *
 * El tooltip del nombre solo existe con el menú plegado y va en un portal con
 * posición fija: el `Scroller` de la barra recortaría cualquier cosa que
 * sobresalga de ella.
 */
const NavRow = ({ item, isCollapsed, isActive, onNavigate }: NavRowProps) => {
  const { icon: Icon, label, href } = item;
  const [tooltipPosition, setTooltipPosition] =
    React.useState<TooltipPosition | null>(null);

  const showTooltip = (event: React.SyntheticEvent<HTMLAnchorElement>): void => {
    // Bajo `lg` la barra es un cajón y siempre va completa: no hay tooltip
    // aunque el plegado esté guardado.
    if (!isCollapsed || !window.matchMedia(DESKTOP_QUERY).matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setTooltipPosition({
      top: bounds.top + bounds.height / 2,
      left: bounds.right + TOOLTIP_GAP_PX,
    });
  };

  const hideTooltip = (): void => setTooltipPosition(null);

  const handleClick = (): void => {
    hideTooltip();
    onNavigate();
  };

  const isTooltipVisible = tooltipPosition !== null;

  React.useEffect((): (() => void) | undefined => {
    if (!isTooltipVisible) return undefined;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setTooltipPosition(null);
    };
    const handleScroll = (): void => setTooltipPosition(null);

    document.addEventListener("keydown", handleKeyDown);
    // En captura: el scroll no burbujea y el del sidebar es de un contenedor.
    document.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("scroll", handleScroll, true);
    };
  }, [isTooltipVisible]);

  return (
    <>
      <Link
        href={href}
        onClick={handleClick}
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
        aria-label={label}
        aria-current={isActive ? "page" : undefined}
        className={`relative flex h-11 items-center gap-3 rounded-campo px-3.5 text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/80 ${
          isActive
            ? "font-[640] text-white before:absolute before:inset-y-2 before:-left-2 before:w-[3px] before:rounded-r-sm before:bg-white"
            : "font-[560] text-white/82 hover:bg-black/18 hover:text-white"
        }`}
      >
        <Icon
          size={18}
          strokeWidth={1.75}
          className={`shrink-0 ${isActive ? "opacity-100" : "opacity-90"}`}
        />
        <span className="menu-hide min-w-0 flex-1 truncate">{label}</span>
      </Link>

      {isCollapsed && tooltipPosition && typeof document !== "undefined"
        ? createPortal(
            <span
              role="tooltip"
              style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
              className="pointer-events-none fixed max-lg:hidden z-[300] -translate-y-1/2 rounded-r1 bg-texto px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-fondo shadow-lg"
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </>
  );
};

export default NavRow;
