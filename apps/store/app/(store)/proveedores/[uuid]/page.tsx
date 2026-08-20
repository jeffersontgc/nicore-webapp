import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import SupplierDetailView from "@/components/proveedores/supplier-detail-view";

export const metadata: Metadata = { title: "Proveedor · Nicore" };

interface Props {
  params: Promise<{ uuid: string }>;
}

/** En Next 16 los `params` llegan como promesa y hay que esperarlos. */
const ProveedorDetallePage = async ({ params }: Props) => {
  const { uuid } = await params;

  return (
    <div className="space-y-5">
      <Link
        href="/proveedores"
        className="inline-flex items-center gap-1 text-xs font-semibold text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        Proveedores
      </Link>

      <SupplierDetailView uuid={uuid} />
    </div>
  );
};

export default ProveedorDetallePage;
