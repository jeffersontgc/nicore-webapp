export type ChipTone = "exito" | "aviso" | "error" | "info" | "neutro";

interface Props {
  tone: ChipTone;
  label: string;
}

/**
 * Pill de estado (`.pill` del prototipo).
 *
 * El color sale de la paleta **de estado**, nunca de la de marca: verde
 * significa "está al día", ámbar "revisá esto" y rojo "esto está mal". Usar el
 * violeta aquí rompería esa lectura, que es justo lo que hace útil el chip
 * (docs/brand.md, sección 3).
 *
 * Fondo `-suave` con texto `-texto`: el color de relleno solo no da contraste
 * como texto en los dos temas.
 *
 * Nunca se recorta: `whitespace-nowrap`, `shrink-0` y una altura de línea que
 * deja respirar los descendentes. En una fila apretada, el padre debe envolver
 * (`flex-wrap`) antes que cortar la pill.
 */
const TONE: Record<ChipTone, string> = {
  exito: "bg-exito-suave text-exito-texto",
  aviso: "bg-aviso-suave text-aviso-texto",
  error: "bg-error-suave text-error-texto",
  info: "bg-info-suave text-info-texto",
  neutro: "bg-superficie-3 text-texto-2",
};

const StatusChip = ({ tone, label }: Props) => {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-[5px] rounded-full px-2 py-0.5 text-[11px] leading-4 font-bold tracking-[0.03em] whitespace-nowrap ${TONE[tone]}`}
    >
      {label}
    </span>
  );
};

export default StatusChip;
