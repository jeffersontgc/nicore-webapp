"use client";

import React from "react";
import type { RatePoint } from "@nicore/data";

import { formatRate, formatShortDate } from "@/lib/rate-labels";

interface Props {
  points: RatePoint[];
  /** Qué mide la línea. Va en el resumen para lector de pantalla. */
  title: string;
}

/**
 * La serie de la tasa, como línea.
 *
 * **Por qué no reusa `BarChart`.** Las barras del resto del sistema arrancan en
 * cero porque miden cantidades: cero ventas es cero. Una tasa no tiene cero —
 * entre 36,50 y 36,70 hay dos meses de deslizamiento, y en una escala que
 * empieza en cero esa diferencia es medio píxel. Aquí el eje se ajusta al rango
 * de la serie, con un margen del diez por ciento arriba y abajo para que la
 * línea no toque los bordes.
 *
 * **El eje recortado se dice.** Un gráfico con el cero escondido exagera el
 * movimiento, y eso es engañoso si no se avisa: por eso el piso y el techo
 * llevan su cifra a la vista, no solo la forma de la línea.
 *
 * **Se recorre con el teclado.** Las flechas mueven el punto activo y la cifra
 * se lee en la etiqueta, porque un dato que solo aparece al pasar el ratón no
 * existe para quien no usa ratón.
 */
const RateChart = ({ points, title }: Props) => {
  const [active, setActive] = React.useState<number | null>(null);

  // El SVG se dibuja en un sistema de 100 × 100 y se estira con `viewBox`, así
  // que no hace falta medir el contenedor ni volver a pintar al cambiar de
  // tamaño. `preserveAspectRatio="none"` es lo que permite el estirado.
  const values = points.map((point) => point.rate);
  const floor = Math.min(...values);
  const ceiling = Math.max(...values);
  // Cuando toda la serie vale lo mismo el rango es cero y la división
  // reventaría: en ese caso la línea va por el medio.
  const span = ceiling - floor;
  const padding = span > 0 ? span * 0.1 : Math.max(ceiling * 0.001, 0.01);
  const low = floor - padding;
  const high = ceiling + padding;

  const x = (index: number): number =>
    points.length === 1 ? 50 : (index / (points.length - 1)) * 100;
  const y = (rate: number): number => 100 - ((rate - low) / (high - low)) * 100;

  const line = points
    .map((point, index) => `${x(index)},${y(point.rate)}`)
    .join(" ");

  const shown = active === null ? points.length - 1 : active;
  const point = points[shown];

  const move = (step: number): void =>
    setActive((current) => {
      const next = (current === null ? points.length - 1 : current) + step;
      return Math.min(points.length - 1, Math.max(0, next));
    });

  return (
    <div>
      {/* La cifra del punto activo va **encima** del gráfico y no flotando
          sobre la línea: un globo que sigue al cursor tapa justo el trozo de
          serie que se está mirando, y con el teclado no tendría dónde ponerse. */}
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm">
          <b className="cifra text-lg font-bold text-texto">
            {formatRate(point.rate)}
          </b>{" "}
          <span className="text-tenue">
            el {formatShortDate(point.date)}
            {active === null ? " · la última" : ""}
          </span>
        </p>
        <p className="text-xs text-tenue">
          Piso{" "}
          <b className="cifra font-semibold text-texto">{formatRate(floor)}</b> ·
          techo{" "}
          <b className="cifra font-semibold text-texto">{formatRate(ceiling)}</b>
        </p>
      </div>

      <div
        role="group"
        aria-label={`${title}. Usá las flechas para recorrer la serie.`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          } else if (event.key === "Home") {
            event.preventDefault();
            setActive(0);
          } else if (event.key === "End") {
            event.preventDefault();
            setActive(points.length - 1);
          }
        }}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
        className="relative rounded-campo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="img"
          aria-hidden="true"
          className="h-40 w-full"
        >
          {/* Tres líneas de guía flojas: dan referencia sin competir con el
              dato. Ver la regla `gridline-subtle`. */}
          {[0, 50, 100].map((position) => (
            <line
              key={position}
              x1="0"
              x2="100"
              y1={position}
              y2={position}
              stroke="currentColor"
              strokeWidth="0.3"
              vectorEffect="non-scaling-stroke"
              className="text-borde"
            />
          ))}

          {/* El relleno bajo la línea ayuda a leer la dirección de un vistazo.
              Va muy tenue: es contexto, no el dato. */}
          <polygon
            points={`0,100 ${line} 100,100`}
            className="fill-violeta/10"
          />
          <polyline
            points={line}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="text-violeta"
          />

          <line
            x1={x(shown)}
            x2={x(shown)}
            y1="0"
            y2="100"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
            className="text-violeta/50"
          />
        </svg>

        {/* El punto activo va en un div aparte y no dentro del SVG: con
            `preserveAspectRatio="none"` un círculo se estiraría a óvalo. */}
        <span
          aria-hidden="true"
          style={{ left: `${x(shown)}%`, top: `${y(point.rate)}%` }}
          className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-superficie bg-violeta-hondo"
        />

        {/* Las zonas sensibles al ratón. Son divs y no elementos del SVG para
            que cada una llegue al alto completo del gráfico: apuntar a una
            línea de dos píxeles con el dedo es imposible. */}
        <div className="absolute inset-0 flex">
          {points.map((item, index) => (
            <span
              key={`${item.date}-${index}`}
              onMouseEnter={() => setActive(index)}
              title={`${formatShortDate(item.date)}: ${formatRate(item.rate)}`}
              className="h-full flex-1"
            />
          ))}
        </div>
      </div>

      {/* El eje de fechas: solo tres, porque con treinta días no caben más sin
          quedar amontonadas. */}
      <div className="mt-1.5 flex justify-between text-[11px] text-tenue">
        <span>{formatShortDate(points[0].date)}</span>
        {points.length > 2 ? (
          <span>
            {formatShortDate(points[Math.floor(points.length / 2)].date)}
          </span>
        ) : null}
        <span>{formatShortDate(points[points.length - 1].date)}</span>
      </div>

      <p className="sr-only">
        {title}.{" "}
        {points
          .map(
            (item) => `${formatShortDate(item.date)}: ${formatRate(item.rate)}`,
          )
          .join(". ")}
        .
      </p>
    </div>
  );
};

export default RateChart;
