import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import BusinessTypesView from "@/components/plataforma/business-types-view";

const TiposDeNegocioPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <Link
          href="/catalogos"
          className="inline-flex items-center gap-1 text-xs font-semibold text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <ArrowLeft size={13} aria-hidden="true" />
          Catálogos
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Tipos de negocio
        </h1>
        <p className="text-sm text-tenue">
          Los seis giros y la plantilla que precarga cada uno.
        </p>
      </header>

      <BusinessTypesView />
    </div>
  );
};

export default TiposDeNegocioPage;
