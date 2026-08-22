"use client";

import React from "react";
import { fetchStoreBranding, type StoreBranding } from "@nicore/data";

import { useShell } from "@/components/layout/shell-provider";
import { fontById, inkOn } from "@/lib/branding";

interface State {
  /** Lo que se está pintando ahora: la previsualización si la hay. */
  branding: StoreBranding | null;
  /**
   * Lo que de verdad está guardado.
   *
   * Va aparte de `branding` y no es un detalle: la pantalla de personalización
   * necesita comparar el borrador contra **lo guardado** para saber si hay algo
   * que guardar. Si solo expusiera el valor activo —que durante la
   * previsualización es el borrador mismo—, la comparación siempre daría
   * «iguales» y el botón de guardar no se habilitaría nunca.
   */
  saved: StoreBranding | null;
  /**
   * Pinta unos colores sin guardarlos.
   *
   * Es lo que hace la pantalla de personalización mientras se elige: se ve el
   * resultado en la aplicación entera —barra, botones, tipografía— y no en una
   * maqueta que después no se parece. `null` vuelve a lo guardado.
   */
  preview: (branding: StoreBranding | null) => void;
  /**
   * Da por guardado lo que se acaba de guardar.
   *
   * Recibe el valor **y no vuelve a pedirlo**: si se limpiara la
   * previsualización y se esperara a la respuesta, entre una cosa y otra la
   * aplicación entera se pintaría con el color viejo y saltaría al nuevo al
   * llegar. Es un parpadeo de color en cada guardado, y se veía.
   */
  commit: (branding: StoreBranding) => void;
}

const BrandingContext = React.createContext<State>({
  branding: null,
  saved: null,
  preview: () => undefined,
  commit: () => undefined,
});

export const useBranding = (): State => React.useContext(BrandingContext);

/**
 * Pinta la tienda con los colores y la tipografía que eligió su dueño.
 *
 * Escribe cuatro variables CSS y una de fuente en `<html>`, y con eso cambia la
 * aplicación entera sin tocar una sola clase: en `globals.css` la familia
 * `violeta` —los 660 usos que ya tenía la aplicación— **deriva** de
 * `--primary`, y los botones de `--button`. De ahí que baste con estas cuatro:
 * la barra lateral, los acentos, los focos y el logo cambian solos.
 *
 * Los tonos derivados (hondo, suave, texto) se calculan allá en CSS y no acá,
 * porque el modo oscuro los quiere distintos y `color-mix` ya sabe en qué tema
 * está.
 *
 * **Va en `<html>` y no en un contenedor** porque el punto de venta se pinta a
 * pantalla completa, fuera del armazón: colgar las variables de un `div` del
 * armazón dejaría el mostrador —la pantalla que más se ve— sin la marca.
 *
 * **Los valores por defecto ya están en el CSS**, así que el primer fotograma
 * sale con los de Nicore y no en blanco. Cuando llega la respuesta, cambia el
 * color; no hay parpadeo de contenido, solo de tinte, y solo en tiendas que
 * personalizaron.
 */
const BrandingProvider = ({ children }: { children: React.ReactNode }) => {
  const { context } = useShell();
  const storeUuid = context?.stores[0]?.uuid ?? "";

  const [saved, setSaved] = React.useState<StoreBranding | null>(null);
  const [previewed, setPreviewed] = React.useState<StoreBranding | null>(null);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchStoreBranding(storeUuid)
      .then((data) => {
        if (alive) setSaved(data);
      })
      .catch(() => {
        // En silencio: sin respuesta quedan los colores de Nicore, que es un
        // resultado correcto. Un aviso de error acá solo asustaría al cajero
        // por algo que no le impide vender.
      });

    return () => {
      alive = false;
    };
  }, [storeUuid]);

  const activo = previewed ?? saved;

  React.useEffect((): void => {
    if (!activo) return;

    const raiz = document.documentElement.style;
    raiz.setProperty("--primary", activo.primaryColor);
    raiz.setProperty("--on-primary", inkOn(activo.primaryColor));
    raiz.setProperty("--button", activo.buttonColor);
    raiz.setProperty("--on-button", inkOn(activo.buttonColor));
    raiz.setProperty(
      "--font-sans",
      `var(${fontById(activo.fontFamily).variable})`,
    );

    // El fondo va por atributo y no por variable: cada opción es un juego
    // entero de neutros —fondo, superficie, borde, texto—, no un color suelto.
    document.documentElement.dataset.tema = activo.background || "white";
  }, [activo]);

  /**
   * Se recuerda el fondo en el navegador para que no haya destello.
   *
   * La apariencia se pide al servidor, así que hasta que llega la respuesta la
   * aplicación se pinta con lo que trae el CSS. Para los colores eso es un
   * cambio de tinte y se perdona; para el fondo sería un fogonazo blanco antes
   * de cada pantalla oscura. Con esto, de la segunda carga en adelante el tema
   * correcto ya está puesto antes del primer píxel (ver `app/layout.tsx`).
   */
  React.useEffect((): void => {
    if (!saved) return;
    try {
      window.localStorage.setItem("nicore_tema", saved.background || "white");
    } catch {
      // Modo privado o almacenamiento bloqueado: se pierde el atajo, no la
      // función. La respuesta del servidor sigue mandando.
    }
  }, [saved]);

  const value = React.useMemo(
    (): State => ({
      branding: activo,
      saved,
      preview: setPreviewed,
      commit: (next: StoreBranding) => {
        setSaved(next);
        setPreviewed(null);
      },
    }),
    [activo, saved],
  );

  return (
    <BrandingContext.Provider value={value}>
      {children}
    </BrandingContext.Provider>
  );
};

export default BrandingProvider;
