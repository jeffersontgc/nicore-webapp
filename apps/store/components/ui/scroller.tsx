"use client";

import { OverlayScrollbarsComponent } from "overlayscrollbars-react";

import "overlayscrollbars/overlayscrollbars.css";

interface Props {
  children: React.ReactNode;
  /**
   * Sobre superficies oscuras la barra va clara, y al revés.
   *
   * No se deduce sola: OverlayScrollbars no sabe qué hay detrás, y una barra
   * oscura sobre el índigo de la barra lateral desaparece.
   */
  tone?: "light" | "dark";
  className?: string;
}

/**
 * Región con scroll propio.
 *
 * Existe porque la barra nativa de Windows es una franja gris de 17 px que se
 * queda ahí ocupando sitio, y sobre el índigo de la barra lateral se ve como un
 * error de maquetación más que como un control. OverlayScrollbars la dibuja
 * **encima del contenido** y solo cuando hace falta, así que ni ocupa ancho ni
 * cambia el tamaño de lo que hay dentro al aparecer.
 *
 * `defer` retrasa la inicialización a que el navegador esté ocioso: son
 * regiones que casi nunca necesitan desplazarse, y no vale la pena pagarlas en
 * el primer pintado.
 */
const Scroller = ({ children, tone = "dark", className = "" }: Props) => {
  return (
    <OverlayScrollbarsComponent
      defer
      className={className}
      options={{
        scrollbars: {
          // `os-theme-light` pinta el asa clara, que es lo que se ve sobre un
          // fondo oscuro. El nombre va al revés de lo que parece.
          theme: tone === "dark" ? "os-theme-light" : "os-theme-dark",
          // Se esconde sola cuando no se usa, pero nunca mientras el puntero
          // esté encima: si no, desaparece justo cuando se va a agarrar.
          autoHide: "leave",
          autoHideDelay: 500,
          // Un clic en la pista salta al sitio en vez de avanzar una página.
          // Es lo que espera quien la usa con el dedo en una tableta.
          clickScroll: true,
        },
      }}
    >
      {children}
    </OverlayScrollbarsComponent>
  );
};

export default Scroller;
