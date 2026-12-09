"use client";

import React from "react";
import type { LucideIcon } from "lucide-react";

export interface TabItem {
  id: string;
  label: string;
  /** Conteo en pill mono junto al nombre. */
  count?: number;
  /** Ícono (lucide) antes del nombre. */
  icon?: LucideIcon;
}

interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** Nombre accesible de la lista de pestañas. */
  ariaLabel: string;
  /** Id del panel que controlan (si es uno solo): se pone en `aria-controls`. */
  panelId?: string;
  /**
   * Prefijo para dar a cada pestaña `id` y `aria-controls` propios
   * (`getTabId` / `getPanelId`). El consumidor pone el `id` de cada panel
   * con `getPanelId` y `aria-labelledby` con `getTabId`.
   */
  idPrefix?: string;
  className?: string;
}

export const getTabId = (idPrefix: string, itemId: string): string =>
  `${idPrefix}-tab-${itemId}`;

export const getPanelId = (idPrefix: string, itemId: string): string =>
  `${idPrefix}-panel-${itemId}`;

const NAVIGATION_KEYS = ["ArrowLeft", "ArrowRight", "Home", "End"];

const getNextIndex = (key: string, current: number, total: number): number => {
  if (key === "Home") return 0;
  if (key === "End") return total - 1;
  return key === "ArrowRight"
    ? (current + 1) % total
    : (current - 1 + total) % total;
};

/**
 * Pestañas (`.tabs` del prototipo): subrayado de marca de 2.5 px, conteo en
 * pill mono. Nunca parten en dos filas: en estrecho scrollean en horizontal
 * con desvanecido en los bordes. Flechas, Inicio y Fin mueven y activan.
 */
const Tabs = ({
  items,
  value,
  onChange,
  ariaLabel,
  panelId,
  idPrefix,
  className = "",
}: TabsProps) => {
  const tablistRef = React.useRef<HTMLDivElement | null>(null);
  const hasMountedRef = React.useRef<boolean>(false);
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = items.findIndex((item) => item.id === value);
  const focusableIndex = selectedIndex === -1 ? 0 : selectedIndex;

  // La pestaña activa queda a la vista si cambia desde fuera. Se desplaza solo
  // la tira (nunca la página) y no en el primer montaje.
  React.useEffect((): void => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const tablist = tablistRef.current;
    const tab = tabRefs.current[selectedIndex];
    if (!tablist || !tab) return;
    const tabStart = tab.offsetLeft;
    const tabEnd = tabStart + tab.offsetWidth;
    if (tabStart < tablist.scrollLeft || tabEnd > tablist.scrollLeft + tablist.clientWidth) {
      tablist.scrollLeft = tabStart - (tablist.clientWidth - tab.offsetWidth) / 2;
    }
  }, [selectedIndex]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (!NAVIGATION_KEYS.includes(event.key) || items.length === 0) return;
    event.preventDefault();
    const nextIndex = getNextIndex(event.key, focusableIndex, items.length);
    onChange(items[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      ref={tablistRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={`scroll-shadow-x flex flex-nowrap gap-1 overflow-x-auto overscroll-x-contain shadow-[inset_0_-1px_0_var(--borde-2)] [--scroll-cap:var(--fondo)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      {items.map((item, index) => {
        const isSelected = index === selectedIndex;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            ref={(node): void => {
              tabRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            id={idPrefix ? getTabId(idPrefix, item.id) : undefined}
            aria-controls={idPrefix ? getPanelId(idPrefix, item.id) : panelId}
            tabIndex={index === focusableIndex ? 0 : -1}
            onClick={(): void => onChange(item.id)}
            className={`inline-flex h-[38px] shrink-0 touch-manipulation items-center gap-2 border-b-[2.5px] px-3.5 text-[13.5px] font-semibold whitespace-nowrap transition-colors max-sm:h-11 pointer-coarse:h-11 ${
              isSelected
                ? "border-violeta text-texto"
                : "border-transparent text-tenue hover:text-texto"
            }`}
          >
            {Icon ? <Icon size={15} strokeWidth={1.75} aria-hidden="true" /> : null}
            {item.label}
            {item.count !== undefined ? (
              <span
                className={`cifra rounded-full px-1.5 text-[11px] leading-[18px] font-bold ${
                  isSelected
                    ? "bg-violeta-suave text-violeta-texto"
                    : "bg-superficie-3 text-tenue"
                }`}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;
