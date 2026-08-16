import Link from "next/link";
import { ArrowRight } from "lucide-react";

import Card from "@/components/ui/card";

interface Props {
  title: string;
  description?: string;
  /** Enlace al detalle de esta sección. */
  href?: string;
  hrefLabel?: string;
  /** Ver la nota de `prefetch` en `StatCard`: solo lo apagan los fixtures. */
  prefetch?: boolean;
  children: React.ReactNode;
}

/** Bloque con encabezado y enlace opcional a su sub-página. */
const Section = ({
  title,
  description,
  href,
  hrefLabel,
  prefetch,
  children,
}: Props) => {
  return (
    <Card>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-borde px-5 py-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            {title}
          </h2>
          {description ? (
            <p className="text-xs text-tenue">{description}</p>
          ) : null}
        </div>

        {href ? (
          <Link
            href={href}
            prefetch={prefetch}
            className="flex items-center gap-1 rounded-campo px-2 py-1 text-xs font-semibold text-violeta-texto transition-colors hover:bg-violeta-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {hrefLabel ?? "Ver detalle"}
            <ArrowRight size={13} strokeWidth={2.5} aria-hidden="true" />
          </Link>
        ) : null}
      </header>

      <div className="px-5 py-4">{children}</div>
    </Card>
  );
};

export default Section;
