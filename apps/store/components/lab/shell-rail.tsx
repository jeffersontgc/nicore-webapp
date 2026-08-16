"use client";

import React from "react";
import { Bell, ChevronDown, Search } from "lucide-react";

import Logo from "@/components/layout/logo";
import { NAV_GROUPS, type NavItem } from "@/components/lab/nav-model";

const ACTIVE = "/dashboard";

/** Subsecciones reales de los módulos que las tienen. */
const SUBSECTIONS: Record<string, string[]> = {
  "/dashboard": ["Resumen del día", "Cierre de turno"],
  "/caja": ["Movimientos", "Cierre", "Historial"],
  "/inventario": ["Existencias", "Movimientos", "Ajustes", "Traslados"],
  "/catalogo": ["Productos", "Categorías", "Precios"],
  "/config": ["Sucursales", "Cajas", "Usuarios", "Impuestos"],
};

/**
 * Riel: los grupos se aplanan porque un riel no admite encabezados.
 * El orden sigue siendo el mismo, y las separaciones lo insinúan.
 */
const RAIL_ITEMS: Array<NavItem & { isGroupStart: boolean }> = NAV_GROUPS.flatMap(
  (group) =>
    group.items.map((item, index) => ({ ...item, isGroupStart: index === 0 })),
);

/**
 * Propuesta C — Riel con panel.
 *
 * Un punto medio entre las otras dos. A la izquierda, un riel permanente de
 * 76 px con icono **y etiqueta** —icono solo perjudica la localización, dice
 * Material— y, cuando el módulo tiene subsecciones, se abre a su lado un panel
 * de 224 px con ellas.
 *
 * **Por qué encaja en este producto:** los módulos de Nicore no son planos.
 * Inventario tiene existencias, movimientos, ajustes y traslados; Configuración
 * tiene sucursales, cajas, usuarios e impuestos. En una barra lateral clásica
 * esas subsecciones o se anidan —y la lista crece hasta necesitar scroll— o se
 * esconden dentro de la página. Aquí tienen sitio propio sin robarle espacio al
 * nivel de arriba.
 *
 * **Lo que cuesta:** son dos columnas de navegación, que es más armazón que
 * cualquiera de las otras dos, y el riel obliga a etiquetas de una palabra.
 */
const ShellRail = ({ children }: { children: React.ReactNode }) => {
  const [openModule, setOpenModule] = React.useState<string>(ACTIVE);

  const subsections = SUBSECTIONS[openModule];

  return (
    <div className="flex min-h-dvh bg-fondo">
      {/* ── Riel ──────────────────────────────────────────────────────────── */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-21 flex-col items-center bg-indigo py-3 md:flex">
        <div className="mb-3 flex h-10 w-10 items-center justify-center">
          <Logo tone="dark" size={26} variant="mark" />
        </div>

        <nav
          aria-label="Módulos"
          className="flex w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto px-2"
        >
          {RAIL_ITEMS.map((item) => {
            const { href, label, shortLabel, icon: Icon, badge, isGroupStart } = item;
            const isActive = href === openModule;

            return (
              <React.Fragment key={href}>
                {isGroupStart && href !== RAIL_ITEMS[0].href ? (
                  <span
                    className="my-1 h-px w-8 bg-white/10"
                    aria-hidden="true"
                  />
                ) : null}

                <button
                  type="button"
                  onClick={() => setOpenModule(href)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative flex w-full flex-col items-center gap-1 rounded-campo py-2 text-[10px] leading-tight font-medium transition-colors ${
                    isActive
                      ? "bg-white/12 text-white"
                      : "text-white/55 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  {/* Marca del activo: barra a la izquierda, no solo color. */}
                  {isActive ? (
                    <span
                      className="absolute top-1/2 -left-2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-violeta"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="relative">
                    <Icon size={20} strokeWidth={isActive ? 2.3 : 2} />
                    {badge ? (
                      <span className="cifra absolute -top-1.5 -right-2 rounded-full bg-aviso px-1 text-[9px] font-bold text-indigo">
                        {badge}
                      </span>
                    ) : null}
                  </span>
                  {/* Envuelve en dos líneas en vez de truncarse: "Proveedores"
                      cortado a "Proveedo…" no se lee, y el riel existe
                      justamente para que la etiqueta esté. */}
                  <span className="line-clamp-2 w-full px-0.5 text-center">
                    {shortLabel ?? label}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        <button
          type="button"
          aria-label="Tu cuenta"
          className="mt-2 flex h-9 w-9 items-center justify-center rounded-full bg-violeta text-xs font-bold text-sobre-violeta"
        >
          DC
        </button>
      </aside>

      {/* ── Panel contextual ──────────────────────────────────────────────── */}
      {subsections ? (
        <div className="fixed inset-y-0 left-21 z-20 hidden w-56 flex-col border-r border-borde bg-superficie lg:flex">
          <div className="flex h-14 items-center border-b border-borde px-4">
            <h2 className="truncate text-sm font-bold tracking-tight text-texto">
              {RAIL_ITEMS.find((i) => i.href === openModule)?.label}
            </h2>
          </div>
          <nav aria-label="Secciones" className="flex-1 space-y-0.5 p-2">
            {subsections.map((section, index) => (
              <a
                key={section}
                href="#"
                onClick={(e) => e.preventDefault()}
                aria-current={index === 0 ? "page" : undefined}
                className={`flex h-10 items-center rounded-campo px-3 text-sm font-medium transition-colors ${
                  index === 0
                    ? "bg-violeta-suave text-violeta-texto"
                    : "text-tenue hover:bg-superficie-2 hover:text-texto"
                }`}
              >
                {section}
              </a>
            ))}
          </nav>
        </div>
      ) : null}

      {/* ── Contenido ─────────────────────────────────────────────────────── */}
      <div
        className={`flex-1 md:pl-21 ${subsections ? "lg:pl-[calc(5.25rem+14rem)]" : ""}`}
      >
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-borde bg-superficie/85 px-4 backdrop-blur">
          <button
            type="button"
            className="flex h-10 min-w-0 items-center gap-2 rounded-campo border border-borde px-3 text-sm font-semibold text-texto hover:bg-superficie-2"
          >
            <span className="truncate">Sucursal Centro</span>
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
        </header>

        <main className="mx-auto max-w-[1540px] px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default ShellRail;
