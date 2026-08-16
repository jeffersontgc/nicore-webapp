import Link from "next/link";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Ocupa todo el ancho disponible. */
  fullWidth?: boolean;
  /** Bloquea el botón y muestra el texto de espera. */
  loading?: boolean;
  loadingText?: string;
  /** Si viene, se pinta como enlace en vez de botón. */
  href?: string;
}

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-violeta text-sobre-violeta hover:bg-violeta-hondo disabled:bg-violeta/50",
  secondary:
    "border border-borde bg-superficie text-texto hover:bg-superficie-2",
  ghost: "text-tenue hover:bg-superficie-2 hover:text-texto",
  danger: "bg-error text-white hover:brightness-90",
};

const BASE =
  "inline-flex h-10 items-center justify-center gap-2 rounded-campo px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Botón de la interfaz.
 *
 * El texto dice lo que va a pasar —"Crear tienda", no "Aceptar"— y por eso no
 * hay variante que lo decida por su cuenta. Ver docs/brand.md, sección 8.
 */
const Button = ({
  variant = "primary",
  fullWidth = false,
  loading = false,
  loadingText,
  href,
  children,
  className = "",
  disabled,
  ...rest
}: Props) => {
  const classes = `${BASE} ${VARIANT[variant]} ${fullWidth ? "w-full" : ""} ${className}`;

  if (href && !disabled && !loading) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} disabled={disabled || loading} {...rest}>
      {loading ? (loadingText ?? "Guardando…") : children}
    </button>
  );
};

export default Button;
