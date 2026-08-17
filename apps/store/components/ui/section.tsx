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

/** Bloque con encabezado. Agrupa lo que se lee junto. */
const Section = ({ title, description, aside, children, flush = false }: Props) => {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borde px-4 py-3">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-[15px] font-semibold tracking-tight text-texto">
            {title}
          </h3>
          {description ? (
            <p className="text-xs text-tenue">{description}</p>
          ) : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>

      <div className={flush ? "" : "px-4 py-4"}>{children}</div>
    </Card>
  );
};

export default Section;
