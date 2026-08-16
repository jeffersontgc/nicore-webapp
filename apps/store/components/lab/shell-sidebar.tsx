"use client";

import React from "react";
import { Bell, ChevronDown, Menu, PanelLeftClose, Search, X } from "lucide-react";

import Logo from "@/components/layout/logo";
import { NAV_GROUPS, type NavItem } from "@/components/lab/nav-model";

const ACTIVE = "/dashboard";

interface RowProps {
  item: NavItem;
  isCollapsed: boolean;
}

const Row = ({ item, isCollapsed }: RowProps) => {
  const { icon: Icon, label, badge } = item;
  const isActive = item.href === ACTIVE;

  return (
    <a
      href="#"
      onClick={(e) => e.preventDefault()}
      aria-current={isActive ? "page" : undefined}
      title={isCollapsed ? label : undefined}
      className={`flex h-11 items-center gap-3 rounded-campo px-2.5 text-sm font-medium transition-colors ${
        isCollapsed ? "justify-center px-0" : ""
      } ${
        isActive
          ? "bg-violeta text-sobre-violeta"
          : "text-white/70 hover:bg-white/10 hover:text-white"
      }`}
    >
      <Icon size={18} strokeWidth={2} className="shrink-0" />
      {isCollapsed ? null : (
        <>
          <span className="flex-1 truncate">{label}</span>
          {badge ? (
            <span className="cifra rounded-full bg-aviso px-1.5 py-0.5 text-[11px] font-bold text-indigo">
              {badge}
            </span>
          ) : null}
        </>
      )}
    </a>
  );
};

/**
 * Propuesta A — Barra lateral.
 *
 * El armazón de administración de toda la vida: barra lateral fija a la
 * izquierda con los once módulos agrupados, y una barra superior con la
 * sucursal, el estado de caja y el usuario.
 *
 * **Por qué funciona aquí:** once destinos con etiqueta caben sin inventar
 * nada, los grupos dan orientación, y el estado activo se ve siempre. Es lo que
 * un dueño reconoce de cualquier otro sistema que haya usado.
 *
 * **Lo que cuesta:** 248 px de ancho permanentes. En una tableta de 10" en
 * vertical eso es un cuarto de la pantalla, y el punto de venta —que es donde
 * se pasa el día— se queda estrecho. Por eso se puede plegar a 64 px.
 */
const ShellSidebar = ({ children }: { children: React.ReactNode }) => {
  const [isCollapsed, setIsCollapsed] = React.useState<boolean>(false);
  const [isDrawerOpen, setIsDrawerOpen] = React.useState<boolean>(false);

  const width = isCollapsed ? "lg:w-14" : "lg:w-50";

  return (
    <div className="min-h-dvh bg-fondo">
      {/* ── Barra lateral ─────────────────────────────────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-50 flex-col bg-indigo transition-transform duration-200 lg:translate-x-0 ${width} ${
          isDrawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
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
            onClick={() => setIsDrawerOpen(false)}
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-campo text-white/60 hover:bg-white/10 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-3.5 overflow-y-auto px-2 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {isCollapsed ? (
                <div className="mx-2 mb-2 border-t border-white/10" />
              ) : (
                <p className="mb-1 px-2.5 text-[10px] font-semibold tracking-[0.08em] text-white/35 uppercase">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <Row key={item.href} item={item} isCollapsed={isCollapsed} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-2">
          <button
            type="button"
            onClick={() => setIsCollapsed((v) => !v)}
            className={`hidden h-10 w-full items-center gap-3 rounded-campo px-2.5 text-sm text-white/60 hover:bg-white/10 hover:text-white lg:flex ${
              isCollapsed ? "justify-center px-0" : ""
            }`}
          >
            <PanelLeftClose
              size={18}
              className={isCollapsed ? "rotate-180" : ""}
            />
            {isCollapsed ? null : "Plegar"}
          </button>
        </div>
      </aside>

      {isDrawerOpen ? (
        <div
          className="fixed inset-0 z-30 bg-indigo/50 backdrop-blur-sm lg:hidden"
          onClick={() => setIsDrawerOpen(false)}
        />
      ) : null}

      {/* ── Contenido ─────────────────────────────────────────────────────── */}
      <div className={isCollapsed ? "lg:pl-14" : "lg:pl-50"}>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-borde bg-superficie/85 px-4 backdrop-blur">
          <button
            type="button"
            aria-label="Abrir menú"
            onClick={() => setIsDrawerOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-campo text-tenue hover:bg-superficie-2 lg:hidden"
          >
            <Menu size={20} />
          </button>

          <button
            type="button"
            className="flex h-10 items-center gap-2 rounded-campo border border-borde px-3 text-sm font-semibold text-texto hover:bg-superficie-2"
          >
            <span className="truncate">Pulpería Doña Chepita</span>
            <ChevronDown size={15} className="shrink-0 text-tenue" />
          </button>

          <div className="relative ml-auto hidden md:block">
            <Search
              size={16}
              className="absolute top-1/2 left-3 -translate-y-1/2 text-tenue"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Buscar producto o cliente"
              className="h-10 w-64 rounded-campo border border-borde bg-superficie-2 pr-3 pl-9 text-sm text-texto placeholder:text-tenue focus:outline-2 focus:outline-violeta"
            />
          </div>

          <button
            type="button"
            aria-label="Avisos"
            className="ml-auto flex h-10 w-10 items-center justify-center rounded-campo text-tenue hover:bg-superficie-2 md:ml-0"
          >
            <Bell size={18} />
          </button>

          <button
            type="button"
            aria-label="Tu cuenta"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-violeta text-xs font-bold text-sobre-violeta"
          >
            DC
          </button>
        </header>

        <main className="mx-auto max-w-[1540px] px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default ShellSidebar;
