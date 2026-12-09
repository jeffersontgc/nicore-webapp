"use client";

import React from "react";
import { usePathname } from "next/navigation";

import BrandingProvider from "@/components/layout/branding-provider";
import ShellProvider from "@/components/layout/shell-provider";
import Sidebar from "@/components/layout/sidebar";
import Topbar from "@/components/layout/topbar";
import { useSidebarCollapse } from "@/hooks/use-sidebar-collapse";

/** Rutas que se sirven sin armazón porque piden la pantalla entera. */
const FULL_SCREEN: string[] = ["/pos"];

const Inner = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();

  const [isDrawerOpen, setIsDrawerOpen] = React.useState<boolean>(false);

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

  const { isCollapsed, toggle } = useSidebarCollapse(!isFullScreen);

  if (isFullScreen) return <>{children}</>;

  return (
    <div className="min-h-dvh bg-fondo">
      <Sidebar
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={toggle}
      />

      {/* El relleno sigue a `--sidebar-w`, la misma variable que da el ancho
          a la barra: las dos se animan a la vez y sin salto al hidratar. */}
      <div className="min-w-0 motion-safe:transition-[padding] motion-safe:duration-200 lg:pl-(--sidebar-w)">
        <Topbar onOpenMenu={() => setIsDrawerOpen(true)} />

        {/* Padding de página del prototipo: 26/22/40 (18/18/28 bajo 900 px).
            El contenedor de ancho va aquí y no en cada página: es el armazón
            quien sabe cuánto espacio queda. Una pantalla que necesite salirse
            —un tablero muy ancho— puede anular el `max-w` desde dentro. */}
        <main className="mx-auto max-w-[1540px] px-[18px] pt-[18px] pb-[max(1.75rem,env(safe-area-inset-bottom))] min-[900px]:px-[26px] min-[900px]:pt-[22px] min-[900px]:pb-[max(2.5rem,env(safe-area-inset-bottom))]">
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
