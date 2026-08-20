import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ProductDetailView from "@/components/catalogo/product-detail-view";

export const metadata: Metadata = { title: "Producto · Nicore" };

interface Props {
  params: Promise<{ uuid: string }>;
}

/** En Next 16 los `params` llegan como promesa y hay que esperarlos. */
const ProductoDetallePage = async ({ params }: Props) => {
  const { uuid } = await params;

  return (
    <div className="space-y-5">
      <Link
        href="/catalogo"
        className="inline-flex items-center gap-1 text-xs font-semibold text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        Catálogo
      </Link>

      <ProductDetailView uuid={uuid} />
    </div>
  );
};

export default ProductoDetallePage;
