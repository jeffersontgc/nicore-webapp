"use client";

import React from "react";
import { ChevronDown, Grid3x3, ScanBarcode, X } from "lucide-react";

import Logo from "@/components/layout/logo";
import {
  ALL_ITEMS,
  BOTTOM_BAR_KEYS,
  NAV_GROUPS,
  type NavItem,
} from "@/components/lab/nav-model";

const ACTIVE = "/dashboard";

const BOTTOM_ITEMS: NavItem[] = BOTTOM_BAR_KEYS.map(
  (href) => ALL_ITEMS.find((item) => item.href === href) as NavItem,
);

/**
 * Propuesta B — Acción primero.
 *
 * Parte de un hecho del producto: **la pantalla que se usa el 90 % del turno es
 * Vender**, y todo lo demás se abre de vez en cuando. Así que la navegación no
 * ocupa espacio permanente: hay una barra superior delgada y un lanzador —una
 * rejilla con los once módulos— detrás de un botón.
 *
 * En táctil aparece además una **barra inferior de cinco**, el máximo que
 * admite Material, con lo que un vendedor toca en un turno; el quinto es la
 * puerta al resto. "Vender" va al centro y más grande porque es la acción, no
 * un destino más.
 *
 * **Lo que gana:** la pantalla entera para trabajar, y el pulgar llega a todo
 * sin estirarse.
 *
 * **Lo que cuesta:** un dueño haciendo administración pasa por el lanzador cada
 * vez, y los módulos que no están en la barra inferior se descubren peor. Es el
 * intercambio explícito de esta propuesta.
 */
const ShellLauncher = ({ children }: { children: React.ReactNode }) => {
  const [isLauncherOpen, setIsLauncherOpen] = React.useState<boolean>(false);

  return (
    <div className="min-h-dvh bg-fondo">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-borde bg-superficie px-4">
        <button
          type="button"
          onClick={() => setIsLauncherOpen(true)}
          aria-label="Abrir módulos"
          aria-expanded={isLauncherOpen}
          className="flex h-10 items-center gap-2 rounded-campo px-2.5 text-sm font-semibold text-texto hover:bg-superficie-2"
        >
          <Grid3x3 size={19} className="text-tenue" aria-hidden="true" />
          <span className="hidden sm:inline">Módulos</span>
        </button>

        <span className="h-6 w-px bg-borde" aria-hidden="true" />

        <button
          type="button"
          className="flex h-10 min-w-0 items-center gap-2 rounded-campo px-2.5 text-sm font-semibold text-texto hover:bg-superficie-2"
        >
          <span className="truncate">Doña Chepita · Centro</span>
          <ChevronDown size={15} className="shrink-0 text-tenue" />
        </button>

        {/* La acción principal vive en la barra, siempre a un toque. */}
        <button
          type="button"
          className="ml-auto flex h-10 items-center gap-2 rounded-campo bg-violeta px-4 text-sm font-semibold text-sobre-violeta hover:bg-violeta-hondo"
        >
          <ScanBarcode size={17} aria-hidden="true" />
          <span className="hidden sm:inline">Vender</span>
        </button>

        <button
          type="button"
          aria-label="Tu cuenta"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-superficie-2 text-xs font-bold text-texto"
        >
          DC
        </button>
      </header>

      {/* `pb-20` en táctil deja sitio a la barra inferior fija. */}
      <main className="mx-auto max-w-[1540px] px-4 py-6 pb-24 sm:px-6 md:pb-6">
        {children}
      </main>

      {/* ── Barra inferior, solo en pantallas de mano ──────────────────────── */}
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto flex max-w-lg items-end justify-around px-2">
          {BOTTOM_ITEMS.slice(0, 2).map(({ href, label, icon: Icon }) => (
            <a
              key={href}
              href="#"
              onClick={(e) => e.preventDefault()}
              aria-current={href === ACTIVE ? "page" : undefined}
              className={`flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                href === ACTIVE ? "text-violeta-texto" : "text-tenue"
              }`}
            >
              <Icon size={21} strokeWidth={href === ACTIVE ? 2.4 : 2} />
              {label}
            </a>
          ))}

          {/* Vender, al centro y elevado: es la acción del turno. */}
          <a
            href="#"
            onClick={(e) => e.preventDefault()}
            className="flex w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-violeta-texto"
          >
            <span className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-violeta text-sobre-violeta shadow-lg shadow-violeta/25">
              <ScanBarcode size={24} aria-hidden="true" />
            </span>
            Vender
          </a>

          {BOTTOM_ITEMS.slice(3).map(({ href, label, icon: Icon, badge }) => (
            <a
              key={href}
              href="#"
              onClick={(e) => e.preventDefault()}
              className="relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-tenue"
            >
              <Icon size={21} strokeWidth={2} />
              {badge ? (
                <span className="cifra absolute top-2.5 right-[22%] rounded-full bg-aviso px-1.5 text-[10px] font-bold text-indigo">
                  {badge}
                </span>
              ) : null}
              {label}
            </a>
          ))}

          <button
            type="button"
            onClick={() => setIsLauncherOpen(true)}
            className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-tenue"
          >
            <Grid3x3 size={21} strokeWidth={2} />
            Más
          </button>
        </div>
      </nav>

      {/* ── Lanzador ──────────────────────────────────────────────────────── */}
      {isLauncherOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-start justify-center bg-indigo/50 p-4 backdrop-blur-sm sm:p-8"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsLauncherOpen(false);
          }}
        >
          <div className="w-full max-w-3xl overflow-hidden rounded-modal border border-borde bg-superficie shadow-xl motion-safe:animate-[auth-in_200ms_ease-out]">
            <header className="flex items-center justify-between border-b border-borde px-5 py-4">
              <Logo tone="light" size={22} />
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setIsLauncherOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-campo text-tenue hover:bg-superficie-2"
              >
                <X size={18} />
              </button>
            </header>

            <div className="max-h-[70vh] space-y-6 overflow-y-auto px-5 py-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {group.items.map(({ href, label, icon: Icon, badge }) => (
                      <a
                        key={href}
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setIsLauncherOpen(false);
                        }}
                        className={`relative flex h-24 flex-col items-center justify-center gap-2 rounded-tarjeta border text-sm font-medium transition-colors ${
                          href === ACTIVE
                            ? "border-violeta bg-violeta-suave text-violeta-texto"
                            : "border-borde text-texto hover:bg-superficie-2"
                        }`}
                      >
                        <Icon size={22} strokeWidth={2} />
                        {label}
                        {badge ? (
                          <span className="cifra absolute top-2 right-2 rounded-full bg-aviso px-1.5 text-[10px] font-bold text-indigo">
                            {badge}
                          </span>
                        ) : null}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ShellLauncher;
