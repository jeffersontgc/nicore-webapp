import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ProductForm from "@/components/catalogo/product-form";

export const metadata: Metadata = { title: "Nuevo producto · Nicore" };

const NuevoProductoPage = () => {
  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <Link
          href="/catalogo"
          className="inline-flex items-center gap-1 text-xs font-semibold text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <ArrowLeft size={13} aria-hidden="true" />
          Catálogo
        </Link>

        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Nuevo producto
        </h1>
        <p className="text-sm text-tenue">
          Con el precio y la existencia queda listo para venderse en el punto de
          venta.
        </p>
      </header>

      <ProductForm />
    </div>
  );
};

export default NuevoProductoPage;
