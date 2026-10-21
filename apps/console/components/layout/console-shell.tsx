"use client";

import React from "react";

import Header from "@/components/layout/header";
import Sidebar, { type NavCounts } from "@/components/layout/sidebar";

// Registra las bones generadas por `yarn bones`. Va aquí, una sola vez, porque
// es el componente de cliente que envuelve todo el grupo: los `<Skeleton>` de
// cualquier página lo resuelven por `name` sin importar nada.
//
// Cuando el registry pese —hoy son ~30 KB de JSON y viaja en todas las páginas
// del console— la salida es `initialBones` por componente, que deja que Next lo
// parta por ruta. Ver docs/skeletons.md.
import "@/bones/registry";

interface Props {
  children: React.ReactNode;
}

/**
 * Arma el marco del console: barra lateral a la izquierda, cabecera arriba y
 * el contenido debajo.
 *
 * Existe como componente de cliente porque el estado del cajón lo comparten la
 * cabecera —que lo abre— y la barra —que se muestra—. Meterlo en el layout
 * obligaría a convertirlo entero en cliente y a perder el render en servidor de
 * las páginas.
 */
const ConsoleShell = ({ children }: Props) => {
  const [isMenuOpen, setIsMenuOpen] = React.useState<boolean>(false);

  const closeMenu = React.useCallback((): void => setIsMenuOpen(false), []);
  const openMenu = React.useCallback((): void => setIsMenuOpen(true), []);

  // Contadores de la navegación. Van vacíos hasta que existan las consultas:
  // un número inventado en un panel de cobranza es peor que ninguno.
  // Lo primero que conviene enchufar es `/overdue`, que se mira a diario.
  const counts: NavCounts = {};

  return (
    <>
      <Sidebar isOpen={isMenuOpen} onClose={closeMenu} counts={counts} />

      {/* El margen compensa el ancho de la barra, que es fixed. */}
      <div className="flex min-h-screen flex-col lg:ml-64">
        <Header onOpenMenu={openMenu} />
        <main className="flex-1">{children}</main>
      </div>
    </>
  );
};

export default ConsoleShell;
