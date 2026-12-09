import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import "./globals.css";

/**
 * Fuente única: Inter para la interfaz y JetBrains Mono para las cifras
 * (`.cifra`, totales). `next/font/google` las descarga en compilación y las
 * sirve desde el propio dominio, sin CDN externo ni salto de maquetación.
 */
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const FUENTES = [jetbrainsMono, inter].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: "Nicore",
  description: "El núcleo de tu negocio.",
};

interface Props {
  children: React.ReactNode;
}

/**
 * Pone el tema guardado y el plegado del menú **antes del primer píxel**.
 *
 * Va como script en línea y no en un efecto porque un efecto corre después de
 * pintar: una tienda con el fondo oscuro vería un fogonazo blanco en cada
 * carga. Lee solo del propio navegador y no bloquea nada más.
 */
const TEMA_PREVIO = `try{var t=localStorage.getItem("nicore_tema");if(t)document.documentElement.dataset.tema=t;if(localStorage.getItem("nicore_menu")==="collapsed")document.documentElement.dataset.menu="collapsed"}catch(e){}`;

const RootLayout = ({ children }: Props) => {
  return (
    /* `suppressHydrationWarning` es por el script de arriba y solo por eso:
       pone `data-tema` en este mismo nodo antes de que React hidrate, así que
       el servidor manda un `<html>` sin el atributo y el cliente encuentra uno
       con él. Es la diferencia que se busca —el tema tiene que estar puesto
       antes de pintar— y suprimirla solo afecta a este elemento, no a sus
       hijos. */
    <html
      lang="es"
      suppressHydrationWarning
      className={`${FUENTES} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_PREVIO }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
};

export default RootLayout;
