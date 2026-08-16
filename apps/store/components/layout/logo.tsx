interface Props {
  /** `dark` es para fondo oscuro; `light` para superficies claras. */
  tone?: "light" | "dark";
  /** Lado del isotipo en píxeles. El texto acompaña. */
  size?: number;
}

/**
 * Marca de la aplicación de tienda.
 *
 * El núcleo —el círculo violeta del cruce— se resuelve siempre con el color del
 * fondo detrás, nunca con blanco fijo: es lo que distingue la N de Nicore de
 * una N cualquiera, y sobre índigo un agujero blanco la parte en dos
 * (docs/brand.md, sección 2).
 */
const Logo = ({ tone = "dark", size = 26 }: Props) => {
  const trazo: string = tone === "dark" ? "#eceefa" : "var(--indigo)";
  const nucleo: string = tone === "dark" ? "var(--indigo)" : "var(--superficie)";

  return (
    <span className="flex items-center gap-2.5">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M10 11h6v26h-6z M32 11h6v26h-6z M16 11h5l17 25v1h-6L16 15z"
          fill={trazo}
          stroke={trazo}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="24" r="7" fill={nucleo} />
        <circle cx="24" cy="24" r="4.5" fill="var(--violeta)" />
      </svg>
      <span
        className={`font-bold tracking-tight ${
          tone === "dark" ? "text-white" : "text-texto"
        }`}
        style={{ fontSize: Math.round(size * 0.6) }}
      >
        Nicore
      </span>
    </span>
  );
};

export default Logo;
