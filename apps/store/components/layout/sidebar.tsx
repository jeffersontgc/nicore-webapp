"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, X } from "lucide-react";

import Logo from "@/components/layout/logo";
import Scroller from "@/components/ui/scroller";
import { useShell } from "@/components/layout/shell-provider";
import {
  isActivePath,
  NAV_GROUPS,
  type NavItem,
} from "@/components/layout/nav";

interface Props {
  /** Abierta como cajón en pantallas chicas. */
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

interface RowProps {
  item: NavItem;
  isCollapsed: boolean;
  isActive: boolean;
  onNavigate: () => void;
}

const Row = ({ item, isCollapsed, isActive, onNavigate }: RowProps) => {
  const { icon: Icon, label, href } = item;

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      title={isCollapsed ? label : undefined}
      className={`flex h-11 items-center gap-3 rounded-campo px-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta ${
        isCollapsed ? "justify-center px-0" : ""
      } ${
        isActive
          ? "bg-violeta text-sobre-violeta"
          : "text-white/70 hover:bg-white/10 hover:text-white"
      }`}
    >
      <Icon size={18} strokeWidth={2} className="shrink-0" />
      {isCollapsed ? null : <span className="flex-1 truncate">{label}</span>}
    </Link>
  );
};

/**
 * Barra lateral de la tienda.
 *
 * Mide **200 px**. Se bajó desde 248 porque sobraba aire: la etiqueta más larga
 * —"Configuración"— entra holgada. Las filas, en cambio, se quedan en **44 px
 * de alto**: eso no es aire, es el mínimo cómodo para un dedo, y esta
 * aplicación se maneja de pie en un mostrador.
 *
 * Por debajo de `lg` es un cajón sobre la pantalla, no una columna: en una
 * tableta en vertical, 200 px permanentes le quitan a Vender el espacio que
 * necesita.
 */
const Sidebar = ({ isOpen, onClose, isCollapsed, onToggleCollapse }: Props) => {
  const pathname = usePathname();
  const { context } = useShell();

  // Mientras no se sabe el rol se enseña lo de todos. Al revés —enseñarlo todo
  // y quitar después— haría parpadear módulos que el vendedor no puede abrir.
  const isOwner: boolean = context?.isOwner ?? false;

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-50 flex-col bg-indigo transition-transform duration-200 lg:translate-x-0 ${
          isCollapsed ? "lg:w-14" : "lg:w-50"
        } ${isOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div
          className={`flex h-14 shrink-0 items-center border-b border-white/10 px-3 ${
            isCollapsed ? "lg:justify-center lg:px-0" : ""
          }`}
        >
          <Logo tone="dark" size={24} variant={isCollapsed ? "mark" : "full"} />

          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={onClose}
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-campo text-white/60 transition-colors hover:bg-white/10 lg:hidden"
          >
            <X size={18} aria-hidden="true" />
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
                  {isCollapsed ? (
                    <div className="mx-2 mb-2 border-t border-white/10" />
                  ) : (
                    <p className="mb-1 px-2.5 text-[10px] font-semibold tracking-[0.08em] text-white/35 uppercase">
                      {group.title}
                    </p>
                  )}

                  <div className="space-y-0.5">
                    {items.map((item) => (
                      <Row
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

        {/* Plegar y desplegar.
            Va **por debajo de la línea de la cabecera**, arriba del todo de la
            zona de módulos: es esa columna la que se pliega, no la marca, y a
            la altura del logo parecía parte de él.
            Es solo el galón, sin círculo, y por eso queda **dentro** del borde
            y no montado sobre él: sin fondo propio, a caballo de la costura
            tendría media flecha sobre índigo y media sobre la superficie clara.
            Antes de todo esto ocupaba una fila entera al fondo de la barra
            —alto que le quitaba a los módulos— y en desarrollo quedaba debajo
            del distintivo de Next, que lo tapaba. Solo en `lg`. */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? "Desplegar el menú" : "Plegar el menú"}
          aria-expanded={!isCollapsed}
          className="absolute top-16 right-1.5 z-10 hidden h-7 w-7 items-center justify-center rounded-campo text-white/45 transition-colors after:absolute after:-inset-2 after:content-[''] hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta lg:flex"
        >
          <ChevronLeft
            size={19}
            strokeWidth={2.75}
            aria-hidden="true"
            className={`transition-transform duration-200 ${
              isCollapsed ? "rotate-180" : ""
            }`}
          />
        </button>
      </aside>

      {isOpen ? (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-indigo/50 backdrop-blur-sm lg:hidden"
        />
      ) : null}
    </>
  );
};

export default Sidebar;
