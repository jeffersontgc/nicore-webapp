import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  IBM_Plex_Sans,
  Inter,
  Nunito_Sans,
  Rubik,
  Source_Sans_3,
} from "next/font/google";

import "./globals.css";

/**
 * Las tipografías que una tienda puede elegir.
 *
 * `next/font/google` **las descarga en tiempo de compilación y las sirve desde
 * el propio dominio**: no hay petición a un CDN externo, no hay salto de
 * maquetación y el subconjunto latino se hace solo. Por eso no hacen falta
 * archivos en `public/fonts`. Ver `lib/branding.ts`.
 *
 * Solo la de Nicore lleva `preload`. Las otras cinco se declaran para que su
 * `@font-face` exista, pero **no se precargan**: si se precargaran las seis,
 * toda tienda pagaría la descarga de cinco fuentes que no usa en cada carga. El
 * navegador baja la que de verdad se pinta, cuando la pinta.
 */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  preload: false,
  display: "swap",
});

const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  // No es variable: hay que declarar los pesos que la interfaz usa.
  weight: ["400", "500", "600", "700"],
  preload: false,
  display: "swap",
});

const source = Source_Sans_3({
  variable: "--font-source",
  subsets: ["latin"],
  preload: false,
  display: "swap",
});

const nunito = Nunito_Sans({
  variable: "--font-nunito",
  subsets: ["latin"],
  preload: false,
  display: "swap",
});

const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["latin"],
  preload: false,
  display: "swap",
});

const FUENTES = [
  geistSans,
  geistMono,
  inter,
  plex,
  source,
  nunito,
  rubik,
]
  .map((f) => f.variable)
  .join(" ");

export const metadata: Metadata = {
  title: "Nicore",
  description: "El núcleo de tu negocio.",
};

interface Props {
  children: React.ReactNode;
}

/**
 * Pone el tema guardado **antes del primer píxel**.
 *
 * Va como script en línea y no en un efecto porque un efecto corre después de
 * pintar: una tienda con el fondo oscuro vería un fogonazo blanco en cada
 * carga. Lee solo del propio navegador y no bloquea nada más.
 */
const TEMA_PREVIO = `try{var t=localStorage.getItem("nicore_tema");if(t)document.documentElement.dataset.tema=t}catch(e){}`;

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
