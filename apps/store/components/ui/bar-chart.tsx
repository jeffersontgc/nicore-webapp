export interface BarPoint {
  key: string;
  /** Lo que se lee debajo de la barra. Corto: caben pocas letras. */
  label: string;
  value: number;
  /** Texto completo para el tooltip y el lector de pantalla. */
  caption: string;
  /** Marca la barra como "hoy", "el mejor" o lo que la pantalla quiera. */
  isHighlighted?: boolean;
}

interface Props {
  points: BarPoint[];
  /** Qué mide el gráfico. Va en el resumen para lector de pantalla. */
  title: string;
  /** Alto de la zona de barras. */
  height?: string;
  /** Cada cuántas etiquetas se pinta una. Con muchos días no caben todas. */
  labelEvery?: number;
}

/**
 * Barras dibujadas con divs.
 *
 * Sin librería de gráficos: son treinta barras como mucho, y meter una
 * dependencia de gráficos costaría más kilobytes que toda la pantalla.
 *
 * **Los ceros se dibujan.** Los días y meses sin actividad llegan en cero desde
 * el backend y aquí se pintan como una línea mínima: si se filtraran, el
 * gráfico sugeriría una continuidad que no existió.
 *
 * El color no es el único canal: cada barra lleva su valor en el `title` y hay
 * un resumen `sr-only` con la lista completa, porque un gráfico a secas no es
 * accesible para un lector de pantalla.
 */
const BarChart = ({ points, title, height = "8rem", labelEvery = 1 }: Props) => {
  const peak: number = Math.max(1, ...points.map((point) => point.value));

  return (
    <div>
      {/* Las columnas se estiran a todo el alto —nada de `items-end` aquí— y es
          lo que hace que el `flex-1` de la barra tenga contra qué resolverse.
          Con las columnas ajustadas al contenido, el porcentaje se calcula
          sobre cero y no se dibuja ninguna barra. */}
      <div className="flex items-stretch gap-1" style={{ height }}>
        {points.map((point, index) => {
          const ratio: number = (point.value / peak) * 100;

          return (
            <div
              key={point.key}
              className="group flex min-w-0 flex-1 flex-col items-center gap-1.5"
            >
              <div className="flex w-full flex-1 items-end">
                <div
                  title={point.caption}
                  className={`w-full rounded-t-[3px] transition-colors ${
                    point.value <= 0
                      ? "bg-borde-2"
                      : point.isHighlighted
                        ? "bg-violeta-hondo"
                        : "bg-violeta group-hover:bg-violeta-hondo"
                  }`}
                  // Mínimo visible para que un período en cero se lea como un
                  // período que existió y no como un hueco en el gráfico.
                  style={{ height: `${Math.max(ratio, 2)}%` }}
                />
              </div>
              {/* Sin `truncate`: con veinticuatro columnas cada una mide unos
                  veinte píxeles y la etiqueta saldría cortada ("12_", "3a_").
                  Como solo una de cada `labelEvery` lleva texto, desbordar
                  hacia los lados no pisa nada. */}
              <span className="h-3 text-center font-mono text-[10px] leading-none whitespace-nowrap text-tenue">
                {index % labelEvery === 0 ? point.label : ""}
              </span>
            </div>
          );
        })}
      </div>

      <p className="sr-only">
        {title}. {points.map((point) => point.caption).join(". ")}.
      </p>
    </div>
  );
};

export default BarChart;
