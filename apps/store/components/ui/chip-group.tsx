import { ChevronDown, type LucideIcon } from "lucide-react";

export interface ChipItem {
  id: string;
  label: string;
  /** Conteo en mono junto al nombre. */
  count?: number;
  /** Ícono (lucide) antes del nombre. */
  icon?: LucideIcon;
  /** Tooltip nativo con la explicación de la opción. */
  title?: string;
}

interface ChipProps {
  label: string;
  count?: number;
  /** Ícono (lucide) antes del nombre. */
  icon?: LucideIcon;
  isActive: boolean;
  onClick: () => void;
  /** Tooltip nativo (por ejemplo, la explicación de un filtro). */
  title?: string;
  disabled?: boolean;
  /**
   * Para un chip que abre/cierra un panel (p. ej. «Más filtros»): usa
   * `aria-expanded` en vez de `aria-pressed` y añade un chevron (se oculta
   * si hay `count`).
   */
  isExpanded?: boolean;
}

/**
 * Un chip de filtro (`.chip`): 36 px, 44 en táctil/móvil. Activo = borde y
 * fondo suave de marca. Es un botón de estado (`aria-pressed`), sirve también
 * suelto para filtros que se encienden y apagan.
 */
export const Chip = ({
  label,
  count,
  icon: Icon,
  isActive,
  onClick,
  title,
  disabled,
  isExpanded,
}: ChipProps) => {
  return (
    <button
      type="button"
      aria-pressed={isExpanded === undefined ? isActive : undefined}
      aria-expanded={isExpanded}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 shrink-0 touch-manipulation items-center gap-1.5 rounded-campo border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors max-sm:min-h-11 pointer-coarse:min-h-11 disabled:cursor-not-allowed disabled:opacity-60 ${
        isActive
          ? "border-violeta bg-violeta-suave text-violeta-texto"
          : "border-borde bg-superficie text-texto-2 hover:border-borde-3 hover:bg-superficie-2"
      }`}
    >
      {Icon ? <Icon size={14} strokeWidth={1.75} aria-hidden="true" /> : null}
      {label}
      {count !== undefined ? (
        <span className="cifra text-[11.5px] font-bold opacity-80">{count}</span>
      ) : isExpanded !== undefined ? (
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={isExpanded ? "rotate-180" : ""}
        />
      ) : null}
    </button>
  );
};

interface ChipGroupProps {
  items: ChipItem[];
  /** Id del chip activo (selección única). */
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  /**
   * `scroll` (por defecto): una sola fila que scrollea en estrecho, con
   * desvanecido en los bordes. `wrap`: envuelve en varias filas.
   */
  layout?: "scroll" | "wrap";
  className?: string;
}

/**
 * Filtro segmentado de selección única hecho de `Chip`s.
 */
const ChipGroup = ({
  items,
  value,
  onChange,
  ariaLabel,
  layout = "scroll",
  className = "",
}: ChipGroupProps) => {
  const layoutClass =
    layout === "wrap"
      ? "flex-wrap"
      : "scroll-shadow-x flex-nowrap overflow-x-auto overscroll-x-contain [--scroll-cap:var(--fondo)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

  return (
    <div role="group" aria-label={ariaLabel} className={`flex gap-1.5 ${layoutClass} ${className}`}>
      {items.map((item) => (
        <Chip
          key={item.id}
          label={item.label}
          count={item.count}
          icon={item.icon}
          title={item.title}
          isActive={item.id === value}
          onClick={(): void => onChange(item.id)}
        />
      ))}
    </div>
  );
};

export default ChipGroup;
