"use client";

import { Bell, Menu, Store } from "lucide-react";

import CommandPalette from "@/components/search/command-palette";
import UserMenu from "@/components/layout/user-menu";
import { useShell } from "@/components/layout/shell-provider";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  onOpenMenu: () => void;
}

/** Botón de ícono de la barra: 34 px con puntero fino, 44 px al tacto o en móvil. */
const ICON_BUTTON_CLASSES =
  "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-campo text-tenue transition-colors hover:bg-superficie-3 hover:text-texto focus-visible:bg-superficie-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta max-sm:h-11 max-sm:w-11 pointer-coarse:h-11 pointer-coarse:w-11";

/**
 * Barra superior.
 *
 * **Blanca, como en el prototipo**: superficie con una línea inferior, 56 px.
 * Solo la barra lateral lleva el color de la tienda; esta queda neutra para
 * que el contenido sea lo que se lee. No repite el título de la sección.
 *
 * **No lleva `backdrop-blur`.** `backdrop-filter` crea bloque contenedor para
 * los descendientes `fixed`, así que la capa de la paleta —que nace aquí—
 * resolvería su `inset-0` contra esta barra de 56 px en vez de contra la
 * ventana.
 *
 * En 360 px caben menú, tienda, búsqueda, avisos y cuenta porque la tienda es
 * la única pieza elástica: se trunca (`min-w-0`) en vez de empujar al resto.
 */
const Topbar = ({ onOpenMenu }: Props) => {
  const { context, isLoading } = useShell();

  const store = context?.stores[0];
  const branch =
    context?.branches.find((b) => b.isMain) ?? context?.branches[0];

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-borde-2 bg-superficie px-3 sm:gap-3 sm:px-6.5">
      <button
        type="button"
        aria-label="Abrir menú"
        onClick={onOpenMenu}
        className={`${ICON_BUTTON_CLASSES} lg:hidden`}
      >
        <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>

      {/* Tienda y sucursal. Pendiente: al haber más de una, esto pasa a ser el
          `StoreSwitcher`, que tiene que resetear la caché al cambiar. */}
      {isLoading ? (
        <div className="h-9 w-32 animate-pulse rounded-campo bg-superficie-3 sm:w-44" />
      ) : store ? (
        <div className="flex h-9 min-w-0 items-center gap-2 rounded-campo border border-borde px-3">
          <Store
            size={15}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-tenue"
          />
          <TruncatedText className="text-[13px] font-semibold text-texto">
            {store.name}
          </TruncatedText>
          {branch ? (
            <span className="hidden min-w-0 text-[13px] text-tenue md:block">
              <TruncatedText>{`· ${branch.name}`}</TruncatedText>
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
        <CommandPalette />

        <button type="button" aria-label="Avisos" className={ICON_BUTTON_CLASSES}>
          <Bell size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <UserMenu />
      </div>
    </header>
  );
};

export default Topbar;
