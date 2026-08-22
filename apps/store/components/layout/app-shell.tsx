"use client";

import React from "react";
import { usePathname } from "next/navigation";

import BrandingProvider from "@/components/layout/branding-provider";
import ShellProvider from "@/components/layout/shell-provider";
import Sidebar from "@/components/layout/sidebar";
import Topbar from "@/components/layout/topbar";

/** Rutas que se sirven sin armazón porque piden la pantalla entera. */
const FULL_SCREEN: string[] = ["/pos"];

const Inner = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();

  const [isDrawerOpen, setIsDrawerOpen] = React.useState<boolean>(false);
  const [isCollapsed, setIsCollapsed] = React.useState<boolean>(false);

  /**
   * El punto de venta va sin armazón.
   *
   * No es una excepción caprichosa: es la pantalla donde se pasa el turno, con
   * el cliente esperando, y cada píxel de cromo es un píxel menos de lista de
   * productos. La salida la pone la propia pantalla, no la barra.
   */
  const isFullScreen: boolean = FULL_SCREEN.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (isFullScreen) return <>{children}</>;

  return (
    <div className="min-h-dvh bg-fondo">
      <Sidebar
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((collapsed) => !collapsed)}
      />

      <div
        className={`transition-[padding] duration-200 ${
          isCollapsed ? "lg:pl-14" : "lg:pl-50"
        }`}
      >
        <Topbar onOpenMenu={() => setIsDrawerOpen(true)} />

        {/* El contenedor de ancho va aquí y no en cada página: es el armazón
            quien sabe cuánto espacio queda. Una pantalla que necesite salirse
            —un tablero muy ancho— puede anular el `max-w` desde dentro. */}
        <main className="mx-auto max-w-[1540px] px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
};

/**
 * Envoltura de las pantallas con sesión.
 *
 * Los proveedores están por fuera del armazón para que el punto de venta —que
 * se pinta sin barra ni cabecera— siga teniendo a mano el usuario, la tienda y
 * la marca. `BrandingProvider` va dentro de `ShellProvider` porque necesita
 * saber de qué tienda son los colores.
 */
const AppShell = ({ children }: { children: React.ReactNode }) => {
  return (
    <ShellProvider>
      <BrandingProvider>
        <Inner>{children}</Inner>
      </BrandingProvider>
    </ShellProvider>
  );
};

export default AppShell;
