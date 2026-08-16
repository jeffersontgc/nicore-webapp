import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import StoreForm from "@/components/tiendas/store-form";

const NuevaTiendaPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <Link
          href="/tiendas"
          className="inline-flex items-center gap-1 text-xs font-semibold text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <ArrowLeft size={13} aria-hidden="true" />
          Tiendas
        </Link>

        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Alta de tienda
        </h1>
        <p className="text-sm text-tenue">
          Dueño, tipo de negocio, plan y precio pactado.
        </p>
      </header>

      <div className="max-w-3xl">
        <StoreForm />
      </div>
    </div>
  );
};

export default NuevaTiendaPage;
