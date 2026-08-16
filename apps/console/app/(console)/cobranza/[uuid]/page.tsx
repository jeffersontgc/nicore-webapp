import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ChargeDetail from "@/components/cobranza/charge-detail";

interface Props {
  params: Promise<{ uuid: string }>;
}

/** En Next 16 los `params` llegan como promesa y hay que esperarlos. */
const CargoDetallePage = async ({ params }: Props) => {
  const { uuid } = await params;

  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <Link
          href="/cobranza"
          className="inline-flex items-center gap-1 text-xs font-semibold text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <ArrowLeft size={13} aria-hidden="true" />
          Cargos y pagos
        </Link>

        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Detalle del cargo
        </h1>
        <p className="text-sm text-tenue">
          Período cubierto, pagos aplicados y saldo.
        </p>
      </header>

      <ChargeDetail uuid={uuid} />
    </div>
  );
};

export default CargoDetallePage;
