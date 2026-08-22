"use client";

import { Bell, Menu, Store } from "lucide-react";

import CommandPalette from "@/components/search/command-palette";
import UserMenu from "@/components/layout/user-menu";
import { useShell } from "@/components/layout/shell-provider";

interface Props {
  onOpenMenu: () => void;
}

/**
 * Barra superior.
 *
 * **Va del color del armazón, igual que la barra lateral.** Antes era una
 * superficie clara, y con la personalización eso se veía como un trabajo a
 * medias: la barra lateral tomaba el color de la tienda y la cabecera de al
 * lado seguía blanca. Son la misma pieza y se pintan igual.
 *
 * **No lleva `backdrop-blur`.** Lo llevaba, y costó caro: `backdrop-filter`
 * crea bloque contenedor para los descendientes `fixed`, así que la capa de la
 * paleta —que nace aquí— resolvía su `inset-0` contra esta barra de 56 px en
 * vez de contra la ventana. La paleta ya se monta con un portal y no dependería
 * de esto, pero el desenfoque tampoco aportaba nada sobre un fondo opaco.
 */
const Topbar = ({ onOpenMenu }: Props) => {
  const { context, isLoading } = useShell();

  const store = context?.stores[0];
  const branch =
    context?.branches.find((b) => b.isMain) ?? context?.branches[0];

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-borde-armazon bg-indigo px-3 sm:gap-3 sm:px-4">
      <button
        type="button"
        aria-label="Abrir menú"
        onClick={onOpenMenu}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-campo text-armazon-tenue transition-colors hover:bg-armazon-2 hover:text-sobre-armazon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sobre-armazon lg:hidden"
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      {/* Tienda y sucursal. Pendiente: al haber más de una, esto pasa a ser el
          `StoreSwitcher`, que tiene que resetear la caché al cambiar. */}
      {isLoading ? (
        <div className="h-10 w-44 animate-pulse rounded-campo bg-armazon-2" />
      ) : store ? (
        <div className="flex h-10 min-w-0 items-center gap-2 rounded-campo border border-borde-armazon px-3">
          <Store size={15} aria-hidden="true" className="shrink-0 text-armazon-tenue" />
          <span className="truncate text-sm font-semibold text-sobre-armazon">
            {store.name}
          </span>
          {branch ? (
            <span className="hidden truncate text-sm text-armazon-tenue sm:inline">
              · {branch.name}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <CommandPalette />

        <button
          type="button"
          aria-label="Avisos"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-campo text-armazon-tenue transition-colors hover:bg-armazon-2 hover:text-sobre-armazon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sobre-armazon"
        >
          <Bell size={18} aria-hidden="true" />
        </button>

        <UserMenu />
      </div>
    </header>
  );
};

export default Topbar;
