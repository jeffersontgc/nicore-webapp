"use client";

import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

import Logo from "@/components/layout/logo";
import NavRow from "@/components/layout/nav-row";
import Scroller from "@/components/ui/scroller";
import { useShell } from "@/components/layout/shell-provider";
import { isActivePath, NAV_GROUPS } from "@/components/layout/nav";

interface Props {
  /** Abierta como cajón en pantallas chicas. */
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

/**
 * Barra lateral de la tienda.
 *
 * Mide **236 px** desplegada y **64 px** plegada, y el ancho se anima junto con
 * el relleno del contenido (`--sidebar-w`, ver `globals.css`). Las filas se
 * quedan en **44 px de alto**: no es aire, es el mínimo cómodo para un dedo.
 *
 * Plegar es un botón en la cabecera, junto a la marca; plegada, el botón queda
 * centrado bajo ella. Las piezas que cambian con el plegado (`menu-hide`,
 * `menu-show`, `menu-head`) se deciden en CSS desde `<html data-menu>` para que
 * el estado recordado no parpadee al cargar.
 *
 * Por debajo de `lg` es un cajón sobre la pantalla, no una columna.
 */
const Sidebar = ({ isOpen, onClose, isCollapsed, onToggleCollapse }: Props) => {
  const pathname = usePathname();
  const { context } = useShell();

  // Mientras no se sabe el rol se enseña lo de todos. Al revés —enseñarlo todo
  // y quitar después— haría parpadear módulos que el vendedor no puede abrir.
  const isOwner: boolean = context?.isOwner ?? false;

  const toggleLabel = isCollapsed ? "Desplegar el menú" : "Plegar el menú";

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(236px,86vw)] flex-col bg-indigo motion-safe:transition-[width,transform] motion-safe:duration-200 lg:w-(--sidebar-w) lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="menu-head flex min-h-14 shrink-0 items-center border-b border-white/10 px-[22px]">
          <span className="menu-hide">
            <Logo tone="dark" size={24} variant="full" />
          </span>
          <span className="menu-show">
            <Logo tone="dark" size={24} variant="mark" />
          </span>

          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={onClose}
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-campo text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:outline-2 focus-visible:outline-white/80 lg:hidden"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={toggleLabel}
            aria-expanded={!isCollapsed}
            title={`${toggleLabel} (Ctrl+B)`}
            className="menu-toggle ml-auto hidden h-8 w-8 shrink-0 items-center justify-center rounded-campo text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:text-white focus-visible:outline-2 focus-visible:outline-white/80 lg:flex"
          >
            <PanelLeftClose
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="menu-hide"
            />
            <PanelLeftOpen
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="menu-show"
            />
          </button>
        </div>

        <Scroller className="min-h-0 flex-1" tone="dark">
          <nav aria-label="Módulos" className="space-y-3.5 px-2 py-3">
            {NAV_GROUPS.map((group) => {
              const items = group.items.filter(
                (item) => !item.ownerOnly || isOwner,
              );
              if (items.length === 0) return null;

              return (
                <div key={group.title}>
                  <p className="menu-hide mb-1 px-3.5 text-[10px] font-bold tracking-[0.07em] text-white/60 uppercase">
                    {group.title}
                  </p>
                  <div className="menu-show mx-2 mb-2 border-t border-white/10" />

                  <div className="space-y-px">
                    {items.map((item) => (
                      <NavRow
                        key={item.href}
                        item={item}
                        isCollapsed={isCollapsed}
                        isActive={isActivePath(pathname, item.href)}
                        onNavigate={onClose}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>
        </Scroller>
      </aside>

      {isOpen ? (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-velo lg:hidden"
        />
      ) : null}
    </>
  );
};

export default Sidebar;
