import Card from "@/components/ui/card";

interface Props {
  title: string;
  description?: string;
  /** A la derecha del encabezado: un total, un chip, un selector pequeño. */
  aside?: React.ReactNode;
  children: React.ReactNode;
  /** Quita el relleno del cuerpo, para las secciones que llevan tabla. */
  flush?: boolean;
}

/**
 * Bloque con encabezado (`.blk` + `.blk-h`). Agrupa lo que se lee junto.
 *
 * El encabezado envuelve: en pantallas estrechas el `aside` baja a su propia
 * línea en vez de aplastar el título.
 */
const Section = ({ title, description, aside, children, flush = false }: Props) => {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-borde-2 px-[15px] py-[11px]">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-[13.5px] leading-snug font-[640] tracking-[-0.014em] text-texto">
            {title}
          </h3>
          {description ? (
            <p className="text-[11.8px] text-tenue">{description}</p>
          ) : null}
        </div>
        {aside ? <div className="max-w-full shrink-0">{aside}</div> : null}
      </div>

      <div className={flush ? "" : "px-[15px] py-3.5"}>{children}</div>
    </Card>
  );
};

export default Section;
