import Link from "next/link";
import { Boxes, Store } from "lucide-react";

import Card from "@/components/ui/card";

const OPCIONES = [
  {
    href: "/catalogos/modulos",
    icon: Boxes,
    title: "Módulos del sistema",
    description:
      "Qué módulos existen, cuáles son base y cuántas tiendas los usan.",
  },
  {
    href: "/catalogos/tipos-de-negocio",
    icon: Store,
    title: "Tipos de negocio",
    description:
      "Los giros y la plantilla de módulos que precarga cada uno al dar de alta.",
  },
];

const CatalogosPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Catálogos
        </h1>
        <p className="text-sm text-tenue">
          Estructura del producto. Se toca casi nunca: lo que se mueve al
          negociar está en Planes.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {OPCIONES.map((o) => (
          <Link
            key={o.href}
            href={o.href}
            className="rounded-tarjeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <Card className="h-full px-5 py-4 transition-colors hover:border-violeta/40">
              <o.icon size={20} aria-hidden="true" className="text-tenue" />
              <h2 className="mt-3 text-sm font-semibold tracking-tight text-texto">
                {o.title}
              </h2>
              <p className="mt-1 text-xs text-tenue">{o.description}</p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default CatalogosPage;
