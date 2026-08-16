interface Props {
  /** Sobre fondo claro invierte los colores. */
  tone?: "light" | "dark";
}

/**
 * Marca del console. `dark` es para fondo oscuro (barra lateral); `light`
 * para superficies blancas (login).
 */
const Logo = ({ tone = "dark" }: Props) => {
  const stroke: string = tone === "dark" ? "#eceefa" : "var(--indigo)";
  const hole: string = tone === "dark" ? "var(--indigo)" : "var(--superficie)";

  return (
    <span className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 48 48" aria-hidden="true">
        <path
          d="M10 11h6v26h-6z M32 11h6v26h-6z M16 11h5l17 25v1h-6L16 15z"
          fill={stroke}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="24" r="7" fill={hole} />
        <circle cx="24" cy="24" r="4.5" fill="var(--violeta)" />
      </svg>
      <span
        className={`text-[15px] font-bold tracking-tight ${
          tone === "dark" ? "text-white" : "text-texto"
        }`}
      >
        Nicore
      </span>
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
          tone === "dark"
            ? "bg-white/10 text-white/60"
            : "bg-violeta-suave text-violeta-texto"
        }`}
      >
        Console
      </span>
    </span>
  );
};

export default Logo;
