import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import StoreDetail from "@/components/tiendas/store-detail";

interface Props {
  params: Promise<{ uuid: string }>;
}

/**
 * En Next 16 los `params` de un segmento dinámico llegan como promesa y hay
 * que esperarlos: leerlos como objeto plano falla en tiempo de ejecución.
 */
const TiendaDetallePage = async ({ params }: Props) => {
  const { uuid } = await params;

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
          Detalle de la tienda
        </h1>
        <p className="text-sm text-tenue">
          Datos, plan, módulos, límites y estado de cuenta.
        </p>
      </header>

      <StoreDetail uuid={uuid} />
    </div>
  );
};

export default TiendaDetallePage;
