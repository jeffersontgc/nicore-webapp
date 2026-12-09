import Link from "next/link";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dangerGhost";
/**
 * `sm` 31 px · `md` 36 px (el de por defecto) · `lg` 40 px — la escala del
 * prototipo. `touch` son 48 px para el mostrador (ver abajo).
 */
type Size = "sm" | "md" | "lg" | "touch";

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Ocupa todo el ancho disponible. */
  fullWidth?: boolean;
  /** Botón cuadrado con solo un ícono. Pasa `aria-label`: sin texto no tiene nombre. */
  iconOnly?: boolean;
  /** Bloquea el botón y muestra el texto de espera con su indicador. */
  loading?: boolean;
  loadingText?: string;
  /** Si viene, se pinta como enlace en vez de botón. */
  href?: string;
}

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-button text-on-button hover:bg-button-hondo active:bg-button-hondo disabled:bg-button/50",
  secondary:
    "border border-borde bg-superficie text-texto shadow-sm hover:border-borde-3 hover:bg-superficie-2 active:bg-superficie-2",
  ghost: "text-texto-2 hover:bg-superficie-3 hover:text-texto",
  danger: "bg-error-solido text-white hover:brightness-110 active:brightness-90",
  dangerGhost: "text-error-texto hover:bg-error-suave",
};

/**
 * En pantallas táctiles todo botón sube a 44 px como mínimo (`pointer-coarse`
 * y, bajo `sm`, por ancho): el prototipo es de escritorio y esta aplicación se
 * maneja de pie, con el dedo.
 *
 * `touch` es el tamaño del mostrador (POS): 48 px siempre. Los 44 pt de Apple
 * y los 48 dp de Material son el suelo, no el techo, cuando el dedo va con
 * prisa.
 */
const SIZE: Record<Size, string> = {
  sm: "h-[31px] px-[11px] text-[12.3px] max-sm:min-h-11 pointer-coarse:min-h-11",
  md: "h-9 px-3.5 text-[13px] max-sm:min-h-11 pointer-coarse:min-h-11",
  lg: "h-10 px-[18px] text-[13.5px] max-sm:min-h-11 pointer-coarse:min-h-11",
  touch: "h-12 px-5 text-[15px] [&_svg]:size-[18px]",
};

/** Ancho del botón cuadrado de ícono, igual al alto de cada tamaño. */
const ICON_ONLY_SIZE: Record<Size, string> = {
  sm: "w-[31px] px-0 max-sm:min-w-11 pointer-coarse:min-w-11",
  md: "w-9 px-0 max-sm:min-w-11 pointer-coarse:min-w-11",
  lg: "w-10 px-0 max-sm:min-w-11 pointer-coarse:min-w-11",
  touch: "w-12 px-0",
};

const BASE =
  "inline-flex items-center justify-center gap-[7px] rounded-campo font-semibold whitespace-nowrap transition-[background-color,border-color,box-shadow,filter] duration-150 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-[15px] [&_svg]:shrink-0";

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
  size = "md",
  fullWidth = false,
  iconOnly = false,
  loading = false,
  loadingText,
  href,
  children,
  className = "",
  disabled,
  ...rest
}: Props) => {
  const classes = `${BASE} ${SIZE[size]} ${iconOnly ? ICON_ONLY_SIZE[size] : ""} ${
    VARIANT[variant]
  } ${fullWidth ? "w-full" : "shrink-0"} ${className}`;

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
            size={15}
            aria-hidden="true"
            className="motion-safe:animate-spin"
          />
          {iconOnly ? null : (loadingText ?? "Guardando…")}
        </>
      ) : (
        children
      )}
    </button>
  );
};

export default Button;
