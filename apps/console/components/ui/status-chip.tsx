export type ChipTone = "exito" | "aviso" | "error" | "info" | "neutro";

interface Props {
  tone: ChipTone;
  label: string;
}

/**
 * Píldora de estado.
 *
 * El color sale de la paleta **de estado**, nunca de la de marca: verde
 * significa "está al día", ámbar "revisá esto" y rojo "esto está mal". Usar el
 * violeta aquí rompería esa lectura, que es justo lo que hace útil el chip
 * (docs/brand.md, sección 3).
 */
const TONE: Record<ChipTone, string> = {
  exito: "bg-exito/12 text-exito",
  aviso: "bg-aviso/15 text-aviso",
  error: "bg-error/12 text-error",
  info: "bg-info/12 text-info",
  neutro: "bg-superficie-2 text-tenue",
};

const StatusChip = ({ tone, label }: Props) => {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[tone]}`}
    >
      {label}
    </span>
  );
};

export default StatusChip;
