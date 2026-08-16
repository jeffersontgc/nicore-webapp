import Link from "next/link";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg";

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Ocupa todo el ancho disponible. */
  fullWidth?: boolean;
  /** Bloquea el botón y muestra el texto de espera con su indicador. */
  loading?: boolean;
  loadingText?: string;
  /** Si viene, se pinta como enlace en vez de botón. */
  href?: string;
}

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-violeta text-sobre-violeta hover:bg-violeta-hondo active:bg-violeta-hondo disabled:bg-violeta/50",
  secondary:
    "border border-borde bg-superficie text-texto hover:bg-superficie-2 active:bg-superficie-2",
  ghost: "text-tenue hover:bg-superficie-2 hover:text-texto",
  danger: "bg-error text-white hover:brightness-90 active:brightness-90",
};

/**
 * `lg` son 48 px y es el tamaño por defecto de esta aplicación.
 *
 * No es una preferencia estética: el POS se usa de pie, en un mostrador, con
 * una tableta o un teléfono y muchas veces con el cliente esperando. Los 44 pt
 * mínimos de Apple y los 48 dp de Material son el suelo, no el techo, cuando el
 * dedo va con prisa.
 */
const SIZE: Record<Size, string> = {
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-[15px]",
};

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-campo font-semibold transition-[background-color,box-shadow,filter] duration-150 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Botón de la interfaz.
 *
 * El texto dice lo que va a pasar —"Entrar", no "Aceptar"— y por eso no hay
 * variante que lo decida por su cuenta (docs/brand.md, sección 8).
 *
 * `loading` bloquea **y** enseña un indicador girando. Solo desactivar el botón
 * se lee como que la aplicación se colgó; el giro dice que algo está pasando.
 */
const Button = ({
  variant = "primary",
  size = "lg",
  fullWidth = false,
  loading = false,
  loadingText,
  href,
  children,
  className = "",
  disabled,
  ...rest
}: Props) => {
  const classes = `${BASE} ${SIZE[size]} ${VARIANT[variant]} ${
    fullWidth ? "w-full" : ""
  } ${className}`;

  if (href && !disabled && !loading) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} disabled={disabled || loading} {...rest}>
      {loading ? (
        <>
          <Loader2
            size={17}
            aria-hidden="true"
            className="motion-safe:animate-spin"
          />
          {loadingText ?? "Guardando…"}
        </>
      ) : (
        children
      )}
    </button>
  );
};

export default Button;
